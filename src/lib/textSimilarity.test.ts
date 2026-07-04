import { describe, expect, it } from "vitest";
import {
  calculateFieldMatchScore,
  calculateTextSimilarity,
  normalizeText,
} from "./textSimilarity";

describe("text similarity", () => {
  it("normalizes punctuation and casing", () => {
    expect(normalizeText(" Pikachu_睡姿!! ")).toBe("pikachu 睡姿");
  });

  it("scores identical fields at max score", () => {
    expect(calculateFieldMatchScore("Pokemon", "pokemon", 10)).toBe(10);
  });

  it("scores related names above unrelated names", () => {
    expect(calculateTextSimilarity("皮卡丘 睡姿", "皮卡丘 基本款")).toBeGreaterThan(
      calculateTextSimilarity("皮卡丘 睡姿", "瑪利歐"),
    );
  });
});
