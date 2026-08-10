import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { imageKeyFromUrl } from "./imageUrl";
import { uploadItemImage } from "./blob";

describe("Collection Item image upload", () => {
  it("stores an accepted image in R2 and returns a same-origin URL", async () => {
    const file = new File([new Uint8Array([4, 5, 6])], "皮卡丘.jpg", {
      type: "image/jpeg",
    });

    const imageUrl = await uploadItemImage(file, file.name);
    const imageKey = imageKeyFromUrl(imageUrl);
    const object = imageKey ? await env.IMAGES.get(imageKey) : null;

    expect(imageUrl).toMatch(/^\/api\/images\/items\/uploads\//);
    expect(object?.httpMetadata?.contentType).toBe("image/jpeg");
    expect(Array.from(new Uint8Array(await object!.arrayBuffer()))).toEqual([4, 5, 6]);
  });

  it("rejects a non-image upload", async () => {
    const file = new File(["not an image"], "notes.txt", { type: "text/plain" });

    await expect(uploadItemImage(file, file.name)).rejects.toThrow("僅支援");
  });
});
