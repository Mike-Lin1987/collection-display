import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "./route";

describe("Public Collection Item writes", () => {
  beforeEach(async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM item_tags"),
      env.DB.prepare("DELETE FROM tags"),
      env.DB.prepare("DELETE FROM item_images"),
      env.DB.prepare("DELETE FROM items"),
      env.DB.prepare("DELETE FROM categories"),
      env.DB.prepare(
        "INSERT INTO categories (id, slug, name, sort_order) VALUES (?, ?, ?, ?)",
      ).bind("category-public", "public", "公開分類", 0),
    ]);
  });

  it("allows an anonymous visitor to create a Collection Item", async () => {
    const response = await POST(
      new Request("https://museum.test/api/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          categoryId: "category-public",
          name: "公開新增收藏",
          currency: "TWD",
          status: "收藏中",
          quantity: 1,
        }),
      }),
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      item: { name: "公開新增收藏", categoryId: "category-public" },
    });
  });
});
