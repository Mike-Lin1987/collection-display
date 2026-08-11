import { describe, expect, it } from "vitest";
import { fitImageDimensions } from "./imageNormalization";

describe("mobile image normalization", () => {
  it("caps portrait and landscape images at a 2048 pixel longest edge", () => {
    expect(fitImageDimensions(4032, 3024)).toEqual({ width: 2048, height: 1536 });
    expect(fitImageDimensions(3024, 4032)).toEqual({ width: 1536, height: 2048 });
  });

  it("does not enlarge an already smaller photo", () => {
    expect(fitImageDimensions(1024, 768)).toEqual({ width: 1024, height: 768 });
  });
});
