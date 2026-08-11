import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createItem,
  deleteItem,
  getItemById,
  getItemsByCategory,
  getPendingItems,
  searchItems,
  updateItem,
} from "./items";

describe("Collection Item storage", () => {
  beforeEach(async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM item_tags"),
      env.DB.prepare("DELETE FROM tags"),
      env.DB.prepare("DELETE FROM item_images"),
      env.DB.prepare("DELETE FROM items"),
      env.DB.prepare("DELETE FROM categories"),
      env.DB.prepare(
        "INSERT INTO categories (id, slug, name, description, cover_image_key, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind("category-1", "pokemon", "寶可夢", "寶可夢收藏", "categories/pokemon.jpg", 1),
      env.DB.prepare(
        "INSERT INTO items (id, category_id, name, brand, series, year, description, main_image_key, image_hash, currency, status, quantity, is_duplicate, search_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(
        "item-1",
        "category-1",
        "皮卡丘",
        "Pokemon Center",
        "寶可夢",
        2024,
        "微笑皮卡丘布偶",
        "items/item-1/main.jpg",
        "10101010",
        "TWD",
        "展示中",
        1,
        0,
        "皮卡丘 pokemon center 寶可夢",
      ),
      env.DB.prepare(
        "INSERT INTO item_images (id, item_id, image_key, sort_order) VALUES (?, ?, ?, ?)",
      ).bind("image-1", "item-1", "items/item-1/detail.jpg", 0),
      env.DB.prepare("INSERT INTO tags (id, name) VALUES (?, ?)").bind("tag-1", "皮卡丘"),
      env.DB.prepare("INSERT INTO item_tags (item_id, tag_id) VALUES (?, ?)").bind(
        "item-1",
        "tag-1",
      ),
      env.DB.prepare(
        "INSERT INTO items (id, category_id, name, brand, currency, status, quantity, is_duplicate, search_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(
        "item-2",
        "category-1",
        "伊布",
        "Pokemon Center",
        "TWD",
        "收納",
        1,
        0,
        "伊布 pokemon center",
        "2026-08-08 10:00:00",
        "2026-08-08 10:00:00",
      ),
    ]);
  });

  it("reads a complete Collection Item from D1", async () => {
    await expect(getItemById("item-1")).resolves.toMatchObject({
      id: "item-1",
      categorySlug: "pokemon",
      categoryName: "寶可夢",
      name: "皮卡丘",
      mainImageUrl: "/api/images/items/item-1/main.jpg",
      images: [
        {
          id: "image-1",
          imageUrl: "/api/images/items/item-1/detail.jpg",
          sortOrder: 0,
        },
      ],
      tags: ["皮卡丘"],
    });
  });

  it("lists a Collection Category newest first", async () => {
    const items = await getItemsByCategory("category-1");

    expect(items.map((item) => item.id)).toEqual(["item-1", "item-2"]);
  });

  it("searches normalized Collection Item text", async () => {
    const items = await searchItems("pokemon center 伊布");

    expect(items.map((item) => item.id)).toEqual(["item-2"]);
  });

  it("creates, updates, and deletes a Collection Item with its relations", async () => {
    const created = await createItem({
      categoryId: "category-1",
      name: "卡比獸",
      brand: "Pokemon Center",
      series: "寶可夢",
      year: 2025,
      description: "睡姿卡比獸",
      mainImageUrl: "/api/images/items/new/main.jpg",
      imageHash: "11110000",
      purchaseLocation: "東京",
      price: "1200",
      currency: "JPY",
      status: "展示中",
      quantity: 1,
      tags: ["卡比獸", "睡姿"],
      images: [
        {
          imageUrl: "/api/images/items/new/detail.jpg",
          imageHash: "11110001",
          sortOrder: 0,
        },
      ],
    });

    expect(created).toMatchObject({
      name: "卡比獸",
      mainImageUrl: "/api/images/items/new/main.jpg",
      price: "1200",
      tags: ["卡比獸", "睡姿"],
    });
    expect(created.images).toHaveLength(1);

    const updated = await updateItem(created.id, {
      ...created,
      name: "卡比獸 睡姿",
      tags: ["卡比獸"],
      images: [],
    });

    expect(updated.name).toBe("卡比獸 睡姿");
    expect(updated.tags).toEqual(["卡比獸"]);
    expect(updated.images).toEqual([]);

    await deleteItem(created.id);
    await expect(getItemById(created.id)).resolves.toBeNull();
  });

  it("removes unreferenced R2 images after an item is updated or deleted", async () => {
    await Promise.all([
      env.IMAGES.put("items/lifecycle/main-old.jpg", new Uint8Array([1])),
      env.IMAGES.put("items/lifecycle/detail-old.jpg", new Uint8Array([2])),
      env.IMAGES.put("items/lifecycle/main-new.jpg", new Uint8Array([3])),
    ]);

    const created = await createItem({
      categoryId: "category-1",
      name: "Lifecycle item",
      mainImageUrl: "/api/images/items/lifecycle/main-old.jpg",
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      tags: [],
      images: [
        {
          imageUrl: "/api/images/items/lifecycle/detail-old.jpg",
          sortOrder: 0,
        },
      ],
    });

    await updateItem(created.id, {
      ...created,
      mainImageUrl: "/api/images/items/lifecycle/main-new.jpg",
      images: [],
    });

    await expect(env.IMAGES.head("items/lifecycle/main-old.jpg")).resolves.toBeNull();
    await expect(env.IMAGES.head("items/lifecycle/detail-old.jpg")).resolves.toBeNull();
    await expect(env.IMAGES.head("items/lifecycle/main-new.jpg")).resolves.not.toBeNull();

    await deleteItem(created.id);
    await expect(env.IMAGES.head("items/lifecycle/main-new.jpg")).resolves.toBeNull();
  });

  it("keeps a batch-created Collection Item pending until details are completed", async () => {
    const created = await createItem({
      categoryId: "category-1",
      name: "待確認皮卡丘",
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      pendingDetails: true,
      recognitionStatus: "recognized",
      recognitionConfidence: 0.91,
      tags: [],
      images: [],
    });

    expect(created).toMatchObject({
      pendingDetails: true,
      recognitionStatus: "recognized",
      recognitionConfidence: 0.91,
    });

    const completed = await updateItem(created.id, {
      ...created,
      pendingDetails: false,
    });
    expect(completed.pendingDetails).toBe(false);
  });

  it("filters the Pending Details queue without including existing complete items", async () => {
    await createItem({
      categoryId: "category-1",
      name: "待補資料收藏",
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      pendingDetails: true,
      tags: [],
      images: [],
    });

    const pending = await getPendingItems();
    expect(pending.map((item) => item.name)).toEqual(["待補資料收藏"]);
  });
});
