import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { checkDuplicateItem, getDuplicateReviewGroups } from "./duplicate";

describe("Possible Match", () => {
  beforeEach(async () => {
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
      env.DB.prepare(
        "INSERT INTO items (id, category_id, name, brand, series, model_no, year, image_hash, currency, status, quantity, is_duplicate, search_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(
        "item-1",
        "category-1",
        "皮卡丘娃娃",
        "Pokemon Center",
        "Sitting Cuties",
        "PK-001",
        2024,
        "1".repeat(64),
        "TWD",
        "展示中",
        1,
        0,
        "皮卡丘娃娃 pokemon center sitting cuties pk-001 2024",
      ),
    ]);
  });

  it("ranks an exact owned Collection Item as a high Possible Match", async () => {
    const candidates = await checkDuplicateItem({
      inputName: "皮卡丘娃娃",
      categoryId: "category-1",
      brand: "Pokemon Center",
      series: "Sitting Cuties",
      modelNo: "PK-001",
      year: 2024,
      imageHash: "1".repeat(64),
      tags: [],
    });

    expect(candidates[0]).toMatchObject({
      score: 100,
      level: "高度可能已收藏",
      item: { id: "item-1" },
      reasons: expect.arrayContaining([
        "名稱相似",
        "分類相同",
        "品牌相同",
        "系列相同",
        "型號 / 商品碼相同",
        "年份相同",
      ]),
    });
  });

  it("groups each pending new upload beside its Possible Matches", async () => {
    await env.DB.prepare(
      "INSERT INTO items (id, category_id, name, brand, series, model_no, year, image_hash, currency, status, quantity, is_duplicate, pending_details, recognition_status, duplicate_review_status, search_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        "item-new",
        "category-1",
        "皮卡丘娃娃",
        "Pokemon Center",
        "Sitting Cuties",
        "PK-001",
        2024,
        "1".repeat(64),
        "TWD",
        "收藏中",
        1,
        0,
        1,
        "recognized",
        "pending",
        "皮卡丘娃娃 pokemon center sitting cuties pk-001 2024",
      )
      .run();

    const groups = await getDuplicateReviewGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      newItem: { id: "item-new" },
      candidates: [{ item: { id: "item-1" } }],
    });
  });
});
