import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createManagementSessionToken } from "@/lib/managementSession";
import { POST } from "./route";

describe("Ownership Check API", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM item_tags"),
      env.DB.prepare("DELETE FROM tags"),
      env.DB.prepare("DELETE FROM item_images"),
      env.DB.prepare("DELETE FROM items"),
      env.DB.prepare("DELETE FROM categories"),
      env.DB.prepare("INSERT INTO categories (id, slug, name) VALUES (?, ?, ?)").bind(
        "category-1",
        "pokemon",
        "寶可夢",
      ),
    ]);

    for (let index = 1; index <= 80; index += 1) {
      await env.DB.prepare(
        "INSERT INTO items (id, category_id, name, brand, model_no, image_hash, currency, status, quantity, is_duplicate, search_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
        .bind(
          `item-${index}`,
          "category-1",
          index === 1 ? "皮卡丘收藏" : `皮卡丘收藏 ${index}`,
          index === 1 ? "Pokemon Center" : "其他品牌",
          index === 1 ? "PK-001" : `OTHER-${index}`,
          index === 1 ? "1".repeat(64) : "0".repeat(64),
          "TWD",
          "展示中",
          1,
          0,
          index === 1
            ? "皮卡丘收藏 pokemon center pk-001"
            : `皮卡丘收藏 ${index} 其他品牌 other-${index}`,
        )
        .run();
    }

    await env.DB.batch([
      env.DB.prepare("INSERT INTO tags (id, name) VALUES (?, ?)").bind("tag-1", "寶可夢"),
      env.DB.prepare("INSERT INTO item_tags (item_id, tag_id) VALUES (?, ?)").bind(
        "item-1",
        "tag-1",
      ),
      env.DB.prepare(
        "INSERT INTO item_images (id, item_id, image_key, image_hash, sort_order) VALUES (?, ?, ?, ?, ?)",
      ).bind("image-1", "item-1", "items/item-1/detail.webp", "1".repeat(64), 0),
    ]);
  });

  it("rejects an unauthenticated check before making a paid AI request", async () => {
    const openAiFetch = vi.spyOn(globalThis, "fetch");
    const formData = new FormData();
    formData.set("file", new File([new Uint8Array([1, 2, 3])], "check.jpg", { type: "image/jpeg" }));
    formData.set("imageHash", "1".repeat(64));

    const response = await POST(
      new Request("https://museum.test/api/ownership-check", {
        method: "POST",
        body: formData,
      }),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "請先輸入管理密碼。" });
    expect(openAiFetch).not.toHaveBeenCalled();
    openAiFetch.mockRestore();
  });

  it("recognizes one photo within a bounded D1 query budget and preserves match details", async () => {
    const beforeItems = await env.DB.prepare("SELECT COUNT(*) AS count FROM items").first<{
      count: number;
    }>();
    const beforeObjects = await env.IMAGES.list();
    const openAiFetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  name: "皮卡丘收藏",
                  brand: "Pokemon Center",
                  series: null,
                  modelNo: "PK-001",
                  year: null,
                  description: "黃色皮卡丘收藏品。",
                  tags: ["皮卡丘", "寶可夢"],
                  uncertainFields: [],
                  confidence: 0.94,
                }),
              },
            ],
          },
        ],
      }),
    );
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );
    const formData = new FormData();
    formData.set("file", new File([new Uint8Array([1, 2, 3])], "check.jpg", { type: "image/jpeg" }));
    formData.set("imageHash", "1".repeat(64));
    formData.set("categoryId", "category-1");
    const prepareSpy = vi.spyOn(env.DB, "prepare");

    const response = await POST(
      new Request("https://museum.test/api/ownership-check", {
        method: "POST",
        headers: { cookie: `collection_management_session=${token}` },
        body: formData,
      }),
    );

    expect(response.status).toBe(200);
    const payload = await response.json<{
      conclusion: string;
      candidates: Array<{ item: { id: string }; reasons: string[]; score: number }>;
    }>();
    expect(payload.conclusion).toBe("可能已經擁有");
    expect(payload.candidates).toHaveLength(3);
    expect(payload.candidates[0]).toMatchObject({
      score: expect.any(Number),
      item: {
        id: "item-1",
        images: [{ id: "image-1" }],
        tags: ["寶可夢"],
      },
      reasons: expect.arrayContaining(["品牌相同", "型號 / 商品碼相同"]),
    });
    expect(prepareSpy.mock.calls.length).toBeLessThanOrEqual(10);

    expect(openAiFetch).toHaveBeenCalledTimes(1);
    const [, requestInit] = openAiFetch.mock.calls[0];
    const openAiBody = JSON.parse(String(requestInit?.body));
    expect(openAiBody).toMatchObject({
      model: "gpt-5.6-luna",
      store: false,
      input: [
        {
          content: expect.arrayContaining([
            expect.objectContaining({ type: "input_image", detail: "original" }),
          ]),
        },
      ],
      text: { format: { type: "json_schema", strict: true } },
    });

    await expect(env.DB.prepare("SELECT COUNT(*) AS count FROM items").first()).resolves.toEqual(
      beforeItems,
    );
    await expect(env.IMAGES.list()).resolves.toMatchObject({ objects: beforeObjects.objects });
  });
});
