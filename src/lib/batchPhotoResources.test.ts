import { describe, expect, it, vi } from "vitest";
import { releaseBatchPhotoResources } from "./batchPhotoResources";

describe("batch photo resource lifecycle", () => {
  it("releases the local preview and original file after the item is saved", () => {
    const revokeObjectUrl = vi.fn();
    const file = new File(["photo"], "collection.jpg", { type: "image/jpeg" });

    const result = releaseBatchPhotoResources(
      {
        id: "photo-1",
        file,
        previewUrl: "blob:normalized-preview",
        state: "saving",
      },
      revokeObjectUrl,
    );

    expect(revokeObjectUrl).toHaveBeenCalledOnce();
    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:normalized-preview");
    expect(result).toEqual({
      id: "photo-1",
      file: undefined,
      previewUrl: undefined,
      state: "saving",
    });
  });

  it("does not revoke a URL when a queued photo has no local preview", () => {
    const revokeObjectUrl = vi.fn();

    const result = releaseBatchPhotoResources(
      { id: "photo-2", file: undefined, previewUrl: undefined },
      revokeObjectUrl,
    );

    expect(revokeObjectUrl).not.toHaveBeenCalled();
    expect(result.file).toBeUndefined();
    expect(result.previewUrl).toBeUndefined();
  });
});
