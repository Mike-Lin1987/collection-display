import { describe, expect, it } from "vitest";
import { aiRecognitionResultSchema, normalizeRecognitionCandidate } from "./schemas";

describe("AI recognition schemas", () => {
  it("normalizes candidate text, confidence, year, and tags", () => {
    const candidate = normalizeRecognitionCandidate({
      name: "  Pikachu plush  ",
      brand: "",
      series: "Pokemon Center",
      modelNo: "  PK-001 ",
      year: 2024,
      description: "  yellow plush toy ",
      tags: [" plush ", "", "Pokemon", "plush"],
      confidence: 145,
      reasoning: "visible character and tag",
    });

    expect(candidate).toEqual({
      name: "Pikachu plush",
      brand: undefined,
      series: "Pokemon Center",
      modelNo: "PK-001",
      year: 2024,
      description: "yellow plush toy",
      tags: ["plush", "Pokemon"],
      confidence: 100,
      reasoning: "visible character and tag",
    });
  });

  it("accepts structured recognition results with bounded candidates", () => {
    const parsed = aiRecognitionResultSchema.parse({
      summary: "A collectible toy photo.",
      candidates: [
        {
          name: "Mario Kart car",
          brand: "Nintendo",
          tags: ["toy", "car"],
          confidence: 72,
        },
      ],
    });

    expect(parsed.candidates).toHaveLength(1);
    expect(parsed.candidates[0]?.confidence).toBe(72);
  });
});
