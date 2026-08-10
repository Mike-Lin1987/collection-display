import { describe, expect, it } from "vitest";
import { itemSchema } from "./validation";

const baseItem = {
  categoryId: "category-1",
  name: "精密模型",
};

describe("Collection Item validation", () => {
  it("preserves prices as decimal strings without floating-point conversion", () => {
    const price = "9007199254740993.01";

    expect(itemSchema.parse({ ...baseItem, price }).price).toBe(price);
    expect(() => itemSchema.parse({ ...baseItem, price: Number(price) })).toThrow();
  });
});
