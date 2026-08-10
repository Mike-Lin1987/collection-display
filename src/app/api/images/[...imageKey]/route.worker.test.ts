import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { GET } from "./route";

describe("Collection Item image response", () => {
  beforeEach(async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM item_images"),
      env.DB.prepare("DELETE FROM items"),
      env.DB.prepare("DELETE FROM categories"),
      env.DB.prepare(
        "INSERT INTO categories (id, slug, name, sort_order) VALUES (?, ?, ?, ?)",
      ).bind("category-1", "pokemon", "寶可夢", 1),
      env.DB.prepare(
        "INSERT INTO items (id, category_id, name, main_image_key, currency, status, quantity, is_duplicate, search_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
      ),
    ]);
    await env.IMAGES.put("items/item-1/main.jpg", new Uint8Array([1, 2, 3]), {
      httpMetadata: { contentType: "image/jpeg" },
    });
  });

  it("serves an R2 image through the same-origin route", async () => {
    const response = await GET(new Request("https://museum.test/api/images/items/item-1/main.jpg"), {
      params: Promise.resolve({ imageKey: ["items", "item-1", "main.jpg"] }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toContain("public");
    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual([1, 2, 3]);
  });

  it("rejects unsafe object paths", async () => {
    const response = await GET(new Request("https://museum.test/api/images/..%2Fsecret"), {
      params: Promise.resolve({ imageKey: ["..", "secret"] }),
    });

    expect(response.status).toBe(400);
  });
});
