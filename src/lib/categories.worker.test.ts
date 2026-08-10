import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategoryBySlug,
  updateCategory,
} from "./categories";

describe("Collection Category storage", () => {
  beforeEach(async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM item_images"),
      env.DB.prepare("DELETE FROM items"),
      env.DB.prepare("DELETE FROM categories"),
      env.DB.prepare(
        "INSERT INTO categories (id, slug, name, cover_image_key, sort_order) VALUES (?, ?, ?, ?, ?)",
      ).bind("category-2", "mario", "超級瑪利歐", null, 2),
      env.DB.prepare(
        "INSERT INTO categories (id, slug, name, cover_image_key, sort_order) VALUES (?, ?, ?, ?, ?)",
      ).bind("category-1", "pokemon", "寶可夢", "categories/pokemon.jpg", 1),
      env.DB.prepare(
        "INSERT INTO items (id, category_id, name, main_image_key, currency, status, quantity, is_duplicate, search_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(
        "item-1",
        "category-1",
        "皮卡丘",
        "items/item-1/main.jpg",
        "TWD",
        "展示中",
        1,
        0,
        "皮卡丘",
        "2026-08-09 10:00:00",
        "2026-08-09 10:00:00",
      ),
    ]);
  });

  it("lists Collection Categories in museum order with counts and latest item", async () => {
    const categories = await getCategories();

    expect(categories.map((category) => category.slug)).toEqual(["pokemon", "mario"]);
    expect(categories[0]).toMatchObject({
      coverImageUrl: "/api/images/categories/pokemon.jpg",
      _count: { items: 1 },
      items: [
        {
          id: "item-1",
          name: "皮卡丘",
          mainImageUrl: "/api/images/items/item-1/main.jpg",
        },
      ],
    });
  });

  it("finds a Collection Category by slug", async () => {
    await expect(getCategoryBySlug("pokemon")).resolves.toMatchObject({
      id: "category-1",
      name: "寶可夢",
      _count: { items: 1 },
    });
  });

  it("creates, updates, and safely deletes Collection Categories", async () => {
    const created = await createCategory({
      slug: "tomica",
      name: "多美小汽車",
      description: "合金車收藏",
      coverImageUrl: "/api/images/categories/tomica.jpg",
      sortOrder: 3,
    });
    expect(created).toMatchObject({
      slug: "tomica",
      coverImageUrl: "/api/images/categories/tomica.jpg",
    });

    const updated = await updateCategory(created.id, {
      ...created,
      name: "Tomica 多美小汽車",
      sortOrder: 4,
    });
    expect(updated.name).toBe("Tomica 多美小汽車");

    await expect(deleteCategory("category-1")).rejects.toThrow("仍有收藏品");
    await deleteCategory(created.id);
    await expect(getCategoryBySlug("tomica")).resolves.toBeNull();
  });
});
