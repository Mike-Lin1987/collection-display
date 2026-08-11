import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createItem } from "@/lib/items";
import { createManagementSessionToken } from "@/lib/managementSession";
import { POST } from "./route";

describe("Pending Details recognition retry", () => {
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
        "pending",
        "待確認分類",
      ),
    ]);
  });

  it("reuses the saved photo and updates the same item after recognition succeeds", async () => {
    await env.IMAGES.put("items/uploads/pending.jpg", new Uint8Array([1, 2, 3]), {
      httpMetadata: { contentType: "image/jpeg" },
    });
    const item = await createItem({
      categoryId: "category-1",
      name: "待辨識－20260811－01",
      mainImageUrl: "/api/images/items/uploads/pending.jpg",
      imageHash: "1".repeat(64),
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      pendingDetails: true,
      recognitionStatus: "failed",
      tags: [],
      images: [],
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  name: "重新辨識成功",
                  brand: "Example",
                  series: null,
                  modelNo: null,
                  year: null,
                  description: "重新辨識後的說明。",
                  tags: ["已辨識"],
                  uncertainFields: ["series", "modelNo", "year"],
                  confidence: 0.8,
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

    const response = await POST(
      new Request(`https://museum.test/api/items/${item.id}/recognize`, {
        method: "POST",
        headers: { cookie: `collection_management_session=${token}` },
      }),
      { params: Promise.resolve({ itemId: item.id }) },
    );

    expect(response.status).toBe(200);
    const payload = await response.json<{ item: { id: string; name: string; recognitionStatus: string } }>();
    expect(payload.item).toMatchObject({
      id: item.id,
      name: "重新辨識成功",
      recognitionStatus: "recognized",
    });
    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM items").first()).toEqual({ count: 1 });
    expect(await env.IMAGES.head("items/uploads/pending.jpg")).not.toBeNull();
  });
});
