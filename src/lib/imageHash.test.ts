import { describe, expect, it } from "vitest";
import { calculateHashDistance, compareImageHash } from "./imageHash";

describe("image hash", () => {
  it("calculates hamming distance", () => {
    expect(calculateHashDistance("1010", "1001")).toBe(2);
  });

  it("returns a similarity ratio", () => {
    expect(compareImageHash("11110000", "11110000")).toBe(1);
    expect(compareImageHash("11110000", "00001111")).toBeLessThan(1);
  });
});
