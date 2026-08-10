import "server-only";

import { getDb } from "./db";

const referencedImageQuery = `
  SELECT cover_image_key AS imageKey FROM categories WHERE cover_image_key IS NOT NULL
  UNION
  SELECT main_image_key AS imageKey FROM items WHERE main_image_key IS NOT NULL
  UNION
  SELECT image_key AS imageKey FROM item_images`;

export async function getReferencedImageKeys() {
  const result = await getDb().prepare(referencedImageQuery).all<{ imageKey: string }>();
  return result.results.map((row) => row.imageKey);
}

export async function isImageReferenced(imageKey: string) {
  const reference = await getDb()
    .prepare(`SELECT 1 AS present FROM (${referencedImageQuery}) WHERE imageKey = ? LIMIT 1`)
    .bind(imageKey)
    .first<{ present: number }>();
  return Boolean(reference?.present);
}
