import { describe, expect, it } from "vitest";
import { scoreOwnedItemMatch } from "./scoring";

const ownedItem = {
  id: "item-1",
  categoryId: "pokemon",
  name: "Pikachu plush",
  brand: "Pokemon Center",
  series: "Sitting Cuties",
  modelNo: "PK-001",
  year: 2024,
  imageHash: "1".repeat(64),
  tags: ["Pokemon", "plush"],
};

describe("AI owned item scoring", () => {
  it("scores a strong match at the capped maximum with clear reasons", () => {
    const result = scoreOwnedItemMatch(
      {
        name: "Pikachu plush",
        brand: "Pokemon Center",
        series: "Sitting Cuties",
        modelNo: "PK-001",
        year: 2024,
        tags: ["plush"],
        confidence: 92,
      },
      ownedItem,
      { categoryId: "pokemon", imageHash: "1".repeat(64) },
    );

    expect(result.score).toBe(100);
    expect(result.level).toBe("high");
    expect(result.reasons).toEqual(
      expect.arrayContaining([
        "name_similar",
        "same_category",
        "same_brand",
        "same_series",
        "same_model_no",
        "image_hash_similar",
        "same_year",
      ]),
    );
  });

  it("keeps category-only matches below the likely duplicate threshold", () => {
    const result = scoreOwnedItemMatch(
      {
        name: "Starbucks mug",
        brand: "Starbucks",
        series: "City Mug",
        tags: ["mug"],
        confidence: 64,
      },
      ownedItem,
      { categoryId: "pokemon" },
    );

    expect(result.score).toBeLessThan(50);
    expect(result.level).toBe("new");
  });
});
