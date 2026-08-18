import { describe, expect, it, vi } from "vitest";
import {
  releaseTrackedBatchPhotoPreview,
  releaseTrackedBatchPhotoResources,
  trackBatchPhotoPreview,
} from "./batchPhotoResources";

describe("batch photo resource lifecycle", () => {
  it("releases the tracked preview and original file after the item is saved", () => {
    const revokeObjectUrl = vi.fn();
    const file = new File(["photo"], "collection.jpg", { type: "image/jpeg" });
    const files = new Map([["photo-1", file]]);
    const previews = new Map([["photo-1", "blob:normalized-preview"]]);

    releaseTrackedBatchPhotoResources(files, previews, "photo-1", revokeObjectUrl);

    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:normalized-preview");
    expect(files.has("photo-1")).toBe(false);
    expect(previews.has("photo-1")).toBe(false);
  });

  it("tracks preview URLs outside React state and revokes replaced or released URLs", () => {
    const revokeObjectUrl = vi.fn();
    const previews = new Map<string, string>();

    trackBatchPhotoPreview(previews, "photo-1", "blob:first", revokeObjectUrl);
    trackBatchPhotoPreview(previews, "photo-1", "blob:second", revokeObjectUrl);

    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:first");
    expect(previews.get("photo-1")).toBe("blob:second");

    releaseTrackedBatchPhotoPreview(previews, "photo-1", revokeObjectUrl);

    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:second");
    expect(previews.has("photo-1")).toBe(false);
  });
});
