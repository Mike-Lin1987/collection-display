import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { createItem, getItemById } from "@/lib/items";
import { createManagementSessionToken } from "@/lib/managementSession";
import { PATCH } from "./route";

describe("Duplicate Review Group decisions", () => {
  beforeEach(async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM item_tags"),
      env.DB.prepare("DELETE FROM tags"),
      env.DB.prepare("DELETE FROM item_images"),
      env.DB.prepare("DELETE FROM items"),
      env.DB.prepare("DELETE FROM categories"),
      env.DB.prepare("INSERT INTO categories (id, slug, name) VALUES (?, ?, ?)").bind(
        "category-1",
        "duplicates",
        "重複測試",
      ),
    ]);
  });

  it("keeps and links a legitimate duplicate holding", async () => {
    const existing = await createItem({
      categoryId: "category-1",
      name: "相同收藏",
      brand: "Example",
      modelNo: "ABC-1",
      imageHash: "1".repeat(64),
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      tags: [],
      images: [],
    });
    const uploaded = await createItem({
      categoryId: "category-1",
      name: "相同收藏",
      brand: "Example",
      modelNo: "ABC-1",
      imageHash: "1".repeat(64),
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      pendingDetails: true,
      recognitionStatus: "recognized",
      duplicateReviewStatus: "pending",
      tags: [],
      images: [],
    });
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );

    const response = await PATCH(
      new Request(`https://museum.test/api/duplicate-review/${uploaded.id}`, {
        method: "PATCH",
        headers: {
          cookie: `collection_management_session=${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ action: "link", existingItemId: existing.id }),
      }),
      { params: Promise.resolve({ itemId: uploaded.id }) },
    );

    expect(response.status).toBe(200);
    await expect(getItemById(uploaded.id)).resolves.toMatchObject({
      isDuplicate: true,
      duplicateOfItemId: existing.id,
      duplicateReviewStatus: "linked",
    });
    await expect(getItemById(existing.id)).resolves.not.toBeNull();
  });

  it("keeps both items separate when the owner rejects the possible match", async () => {
    const uploaded = await createItem({
      categoryId: "category-1",
      name: "相似但不同",
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      pendingDetails: true,
      duplicateReviewStatus: "pending",
      tags: [],
      images: [],
    });
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );

    const response = await PATCH(
      new Request(`https://museum.test/api/duplicate-review/${uploaded.id}`, {
        method: "PATCH",
        headers: {
          cookie: `collection_management_session=${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ action: "separate" }),
      }),
      { params: Promise.resolve({ itemId: uploaded.id }) },
    );

    expect(response.status).toBe(200);
    await expect(getItemById(uploaded.id)).resolves.toMatchObject({
      isDuplicate: false,
      duplicateOfItemId: null,
      duplicateReviewStatus: "separate",
    });
  });

  it("deletes only the accidental new upload and its unreferenced photo", async () => {
    const existing = await createItem({
      categoryId: "category-1",
      name: "保留的收藏",
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      tags: [],
      images: [],
    });
    await env.IMAGES.put("items/uploads/accidental.jpg", new Uint8Array([7, 7, 7]));
    const uploaded = await createItem({
      categoryId: "category-1",
      name: "誤傳的收藏",
      mainImageUrl: "/api/images/items/uploads/accidental.jpg",
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      pendingDetails: true,
      duplicateReviewStatus: "pending",
      tags: [],
      images: [],
    });
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );

    const response = await PATCH(
      new Request(`https://museum.test/api/duplicate-review/${uploaded.id}`, {
        method: "PATCH",
        headers: {
          cookie: `collection_management_session=${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ action: "remove" }),
      }),
      { params: Promise.resolve({ itemId: uploaded.id }) },
    );

    expect(response.status).toBe(200);
    await expect(getItemById(uploaded.id)).resolves.toBeNull();
    await expect(getItemById(existing.id)).resolves.not.toBeNull();
    await expect(env.IMAGES.head("items/uploads/accidental.jpg")).resolves.toBeNull();
  });
});
