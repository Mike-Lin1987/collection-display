import "server-only";

import { env } from "cloudflare:workers";
import { getDb } from "./db";
import { imageKeyFromUrl, imageUrlFromKey } from "./imageUrl";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function safeBlobPathSegment(value: string) {
  return (
    value
      .normalize("NFKC")
      .replace(/[^\p{Letter}\p{Number}._-]+/gu, "-")
      .replace(/^-+|-+$/g, "") || "collection-image"
  );
}

function validateImage(file: File | Blob) {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("僅支援 JPEG、PNG、WebP 或 GIF 圖片。");
  }
  if (file.size <= 0) {
    throw new Error("圖片檔案是空的。");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("圖片大小不能超過 10 MB。");
  }
}

export async function uploadItemImage(file: File | Blob, filename: string) {
  validateImage(file);
  const cleanName = safeBlobPathSegment(filename);
  const imageKey = `items/uploads/${crypto.randomUUID()}-${cleanName}`;

  await env.IMAGES.put(imageKey, file.stream(), {
    httpMetadata: {
      contentType: file.type,
      cacheControl: "public, max-age=3600",
    },
    customMetadata: {
      originalFilename: filename.slice(0, 200),
    },
  });

  return imageUrlFromKey(imageKey)!;
}

export async function uploadMultipleItemImages(files: File[], prefix = "collection-image") {
  const uploads = files.map((file, index) =>
    uploadItemImage(file, `${prefix}-${index + 1}-${file.name}`),
  );
  return Promise.all(uploads);
}

async function isImageReferenced(imageKey: string) {
  const reference = await getDb()
    .prepare(
      `SELECT 1 AS present FROM categories WHERE cover_image_key = ?
       UNION ALL
       SELECT 1 AS present FROM items WHERE main_image_key = ?
       UNION ALL
       SELECT 1 AS present FROM item_images WHERE image_key = ?
       LIMIT 1`,
    )
    .bind(imageKey, imageKey, imageKey)
    .first<{ present: number }>();
  return Boolean(reference?.present);
}

export async function deleteItemImage(imageUrl: string | null | undefined) {
  const imageKey = imageKeyFromUrl(imageUrl);
  if (!imageKey || (await isImageReferenced(imageKey))) return false;
  await env.IMAGES.delete(imageKey);
  return true;
}
