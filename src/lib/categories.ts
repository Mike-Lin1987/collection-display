import { getDb } from "./db";
import { imageKeyFromUrl, imageUrlFromKey } from "./imageUrl";
import { categorySchema, type CategoryInput } from "./validation";

type CategoryRecord = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  coverImageKey: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  latestItemId: string | null;
  latestItemName: string | null;
  latestItemImageKey: string | null;
  latestItemCreatedAt: string | null;
};

export type CategoryView = ReturnType<typeof toCategoryView>;

function normalizeTimestamp(value: string) {
  if (value.includes("T")) return value;
  return `${value.replace(" ", "T")}Z`;
}

function toCategoryView(category: CategoryRecord) {
  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
    description: category.description,
    coverImageUrl: imageUrlFromKey(category.coverImageKey),
    sortOrder: category.sortOrder,
    createdAt: normalizeTimestamp(category.createdAt),
    updatedAt: normalizeTimestamp(category.updatedAt),
    _count: { items: category.itemCount },
    items:
      category.latestItemId && category.latestItemName && category.latestItemCreatedAt
        ? [
            {
              id: category.latestItemId,
              name: category.latestItemName,
              mainImageUrl: imageUrlFromKey(category.latestItemImageKey),
              createdAt: normalizeTimestamp(category.latestItemCreatedAt),
            },
          ]
        : [],
  };
}

const categorySelect = `
  SELECT
    categories.id AS id,
    categories.slug AS slug,
    categories.name AS name,
    categories.description AS description,
    categories.cover_image_key AS coverImageKey,
    categories.sort_order AS sortOrder,
    categories.created_at AS createdAt,
    categories.updated_at AS updatedAt,
    (SELECT COUNT(*) FROM items WHERE items.category_id = categories.id) AS itemCount,
    (SELECT items.id FROM items WHERE items.category_id = categories.id ORDER BY items.created_at DESC, items.id DESC LIMIT 1) AS latestItemId,
    (SELECT items.name FROM items WHERE items.category_id = categories.id ORDER BY items.created_at DESC, items.id DESC LIMIT 1) AS latestItemName,
    (SELECT items.main_image_key FROM items WHERE items.category_id = categories.id ORDER BY items.created_at DESC, items.id DESC LIMIT 1) AS latestItemImageKey,
    (SELECT items.created_at FROM items WHERE items.category_id = categories.id ORDER BY items.created_at DESC, items.id DESC LIMIT 1) AS latestItemCreatedAt
  FROM categories`;

export async function getCategories() {
  const result = await getDb()
    .prepare(`${categorySelect} ORDER BY categories.sort_order ASC, categories.name ASC`)
    .all<CategoryRecord>();
  return result.results.map(toCategoryView);
}

export async function getCategoryBySlug(slug: string) {
  const category = await getDb()
    .prepare(`${categorySelect} WHERE categories.slug = ? LIMIT 1`)
    .bind(slug)
    .first<CategoryRecord>();
  return category ? toCategoryView(category) : null;
}

export async function getCategoryById(id: string) {
  const category = await getDb()
    .prepare(`${categorySelect} WHERE categories.id = ? LIMIT 1`)
    .bind(id)
    .first<CategoryRecord>();
  return category ? toCategoryView(category) : null;
}

export async function createCategory(input: CategoryInput): Promise<CategoryView> {
  const data = categorySchema.parse(input);
  const id = crypto.randomUUID();
  await getDb()
    .prepare(
      `INSERT INTO categories (id, slug, name, description, cover_image_key, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      data.slug,
      data.name,
      data.description || null,
      imageKeyFromUrl(data.coverImageUrl),
      data.sortOrder,
    )
    .run();

  const category = await getCategoryById(id);
  if (!category) throw new Error("分類建立後無法讀取。");
  return category;
}

export async function updateCategory(id: string, input: CategoryInput): Promise<CategoryView> {
  const data = categorySchema.parse(input);
  const current = await getCategoryById(id);
  if (!current) throw new Error("找不到分類。");

  await getDb()
    .prepare(
      `UPDATE categories SET slug = ?, name = ?, description = ?, cover_image_key = ?,
       sort_order = ?, updated_at = datetime('now') WHERE id = ?`,
    )
    .bind(
      data.slug,
      data.name,
      data.description || null,
      imageKeyFromUrl(data.coverImageUrl),
      data.sortOrder,
      id,
    )
    .run();

  const category = await getCategoryById(id);
  if (!category) throw new Error("分類更新後無法讀取。");
  return category;
}

export async function deleteCategory(id: string) {
  const category = await getCategoryById(id);
  if (!category) throw new Error("找不到分類。");
  if (category._count.items > 0) {
    throw new Error("此分類仍有收藏品，請先移動或刪除收藏品。");
  }

  await getDb().prepare("DELETE FROM categories WHERE id = ?").bind(id).run();
  return category;
}
