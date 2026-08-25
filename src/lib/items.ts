import { getDb } from "./db";
import { deleteItemImage } from "./blob";
import { imageKeyFromUrl, imageUrlFromKey } from "./imageUrl";
import { buildSearchText } from "./search";
import { normalizeText } from "./textSimilarity";
import { itemSchema, type ItemInput } from "./validation";

type DuplicateLink = {
  id: string;
  name: string;
  mainImageUrl: string | null;
};

export type ItemView = {
  id: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  name: string;
  brand: string | null;
  series: string | null;
  modelNo: string | null;
  year: number | null;
  description: string | null;
  mainImageUrl: string | null;
  imageHash: string | null;
  purchaseDate: string | null;
  purchaseLocation: string | null;
  price: string | null;
  currency: string;
  status: string;
  quantity: number;
  isDuplicate: boolean;
  duplicateOfItemId: string | null;
  duplicateOfItem: DuplicateLink | null;
  pendingDetails: boolean;
  recognitionStatus: "not_requested" | "recognized" | "failed";
  recognitionConfidence: number | null;
  duplicateReviewStatus: "not_required" | "pending" | "separate" | "linked";
  searchText: string;
  createdAt: string;
  updatedAt: string;
  images: Array<{
    id: string;
    imageUrl: string;
    imageHash: string | null;
    sortOrder: number;
  }>;
  tags: string[];
};

type ItemRecord = {
  id: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  name: string;
  brand: string | null;
  series: string | null;
  modelNo: string | null;
  year: number | null;
  description: string | null;
  mainImageKey: string | null;
  imageHash: string | null;
  purchaseDate: string | null;
  purchaseLocation: string | null;
  price: string | null;
  currency: string;
  status: string;
  quantity: number;
  isDuplicate: number;
  duplicateOfItemId: string | null;
  duplicateName: string | null;
  duplicateMainImageKey: string | null;
  pendingDetails: number;
  recognitionStatus: ItemView["recognitionStatus"];
  recognitionConfidence: number | null;
  duplicateReviewStatus: ItemView["duplicateReviewStatus"];
  searchText: string;
  createdAt: string;
  updatedAt: string;
};

type ImageRecord = {
  id: string;
  imageKey: string;
  imageHash: string | null;
  sortOrder: number;
};

type RelatedImageRecord = ImageRecord & {
  itemId: string;
};

type RelatedTagRecord = {
  itemId: string;
  name: string;
};

const RELATED_ITEMS_BATCH_SIZE = 75;

function normalizeTimestamp(value: string) {
  if (value.includes("T")) return value;
  return `${value.replace(" ", "T")}Z`;
}

function toItemView(item: ItemRecord, images: ImageRecord[], tags: string[]): ItemView {
  return {
    id: item.id,
    categoryId: item.categoryId,
    categorySlug: item.categorySlug,
    categoryName: item.categoryName,
    name: item.name,
    brand: item.brand,
    series: item.series,
    modelNo: item.modelNo,
    year: item.year,
    description: item.description,
    mainImageUrl: imageUrlFromKey(item.mainImageKey),
    imageHash: item.imageHash,
    purchaseDate: item.purchaseDate,
    purchaseLocation: item.purchaseLocation,
    price: item.price,
    currency: item.currency,
    status: item.status,
    quantity: item.quantity,
    isDuplicate: Boolean(item.isDuplicate),
    duplicateOfItemId: item.duplicateOfItemId,
    duplicateOfItem:
      item.duplicateOfItemId && item.duplicateName
        ? {
            id: item.duplicateOfItemId,
            name: item.duplicateName,
            mainImageUrl: imageUrlFromKey(item.duplicateMainImageKey),
          }
        : null,
    pendingDetails: Boolean(item.pendingDetails),
    recognitionStatus: item.recognitionStatus,
    recognitionConfidence: item.recognitionConfidence,
    duplicateReviewStatus: item.duplicateReviewStatus,
    searchText: item.searchText,
    createdAt: normalizeTimestamp(item.createdAt),
    updatedAt: normalizeTimestamp(item.updatedAt),
    images: images.map((image) => ({
      id: image.id,
      imageUrl: imageUrlFromKey(image.imageKey) ?? "",
      imageHash: image.imageHash,
      sortOrder: image.sortOrder,
    })),
    tags,
  };
}

async function hydrateItems(items: ItemRecord[]): Promise<ItemView[]> {
  if (!items.length) return [];

  const db = getDb();
  const imagesByItem = new Map<string, ImageRecord[]>();
  const tagsByItem = new Map<string, string[]>();

  for (let offset = 0; offset < items.length; offset += RELATED_ITEMS_BATCH_SIZE) {
    const itemIds = items.slice(offset, offset + RELATED_ITEMS_BATCH_SIZE).map((item) => item.id);
    const placeholders = itemIds.map(() => "?").join(", ");
    const [imagesResult, tagsResult] = await Promise.all([
      db
        .prepare(
          `SELECT item_id AS itemId, id, image_key AS imageKey, image_hash AS imageHash,
                  sort_order AS sortOrder
           FROM item_images
           WHERE item_id IN (${placeholders})
           ORDER BY item_id ASC, sort_order ASC, created_at ASC`,
        )
        .bind(...itemIds)
        .all<RelatedImageRecord>(),
      db
        .prepare(
          `SELECT item_tags.item_id AS itemId, tags.name AS name
           FROM tags
           INNER JOIN item_tags ON item_tags.tag_id = tags.id
           WHERE item_tags.item_id IN (${placeholders})
           ORDER BY item_tags.item_id ASC, tags.name ASC`,
        )
        .bind(...itemIds)
        .all<RelatedTagRecord>(),
    ]);

    for (const image of imagesResult.results) {
      const images = imagesByItem.get(image.itemId) ?? [];
      images.push(image);
      imagesByItem.set(image.itemId, images);
    }
    for (const tag of tagsResult.results) {
      const tags = tagsByItem.get(tag.itemId) ?? [];
      tags.push(tag.name);
      tagsByItem.set(tag.itemId, tags);
    }
  }

  return items.map((item) =>
    toItemView(item, imagesByItem.get(item.id) ?? [], tagsByItem.get(item.id) ?? []),
  );
}

const itemSelect = `
  SELECT
    items.id AS id,
    items.category_id AS categoryId,
    categories.slug AS categorySlug,
    categories.name AS categoryName,
    items.name AS name,
    items.brand AS brand,
    items.series AS series,
    items.model_no AS modelNo,
    items.year AS year,
    items.description AS description,
    items.main_image_key AS mainImageKey,
    items.image_hash AS imageHash,
    items.purchase_date AS purchaseDate,
    items.purchase_location AS purchaseLocation,
    items.price AS price,
    items.currency AS currency,
    items.status AS status,
    items.quantity AS quantity,
    items.is_duplicate AS isDuplicate,
    items.duplicate_of_item_id AS duplicateOfItemId,
    duplicate.name AS duplicateName,
    duplicate.main_image_key AS duplicateMainImageKey,
    items.pending_details AS pendingDetails,
    items.recognition_status AS recognitionStatus,
    items.recognition_confidence AS recognitionConfidence,
    items.duplicate_review_status AS duplicateReviewStatus,
    items.search_text AS searchText,
    items.created_at AS createdAt,
    items.updated_at AS updatedAt
  FROM items
  INNER JOIN categories ON categories.id = items.category_id
  LEFT JOIN items AS duplicate ON duplicate.id = items.duplicate_of_item_id`;

async function readItems(suffix: string, bindings: unknown[] = []) {
  const statement = getDb().prepare(`${itemSelect} ${suffix}`).bind(...bindings);
  const result = await statement.all<ItemRecord>();
  return hydrateItems(result.results);
}

export async function getItemById(id: string) {
  const item = await getDb()
    .prepare(
      `${itemSelect} WHERE items.id = ? LIMIT 1`,
    )
    .bind(id)
    .first<ItemRecord>();

  return item ? (await hydrateItems([item]))[0] : null;
}

export async function getItemsByCategory(categoryId: string) {
  return readItems(
    "WHERE items.category_id = ? ORDER BY items.created_at DESC, items.id DESC LIMIT 200",
    [categoryId],
  );
}

export async function getPendingItems() {
  return readItems(
    "WHERE items.pending_details = 1 ORDER BY items.created_at DESC, items.id DESC LIMIT 200",
  );
}

export async function getItemsAwaitingDuplicateReview() {
  return readItems(
    "WHERE items.duplicate_review_status = 'pending' ORDER BY items.created_at DESC, items.id DESC LIMIT 200",
  );
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function searchItems(query?: string) {
  const terms = normalizeText(query).split(" ").filter(Boolean);
  if (!terms.length) {
    return readItems("ORDER BY items.created_at DESC, items.id DESC LIMIT 200");
  }

  const predicates = terms.map(() => "items.search_text LIKE ? ESCAPE '\\'").join(" AND ");
  const bindings = terms.map((term) => `%${escapeLike(term)}%`);
  return readItems(
    `WHERE ${predicates} ORDER BY items.created_at DESC, items.id DESC LIMIT 200`,
    bindings,
  );
}

export async function getAllTags() {
  const result = await getDb().prepare("SELECT id, name, created_at AS createdAt FROM tags ORDER BY name").all<{
    id: string;
    name: string;
    createdAt: string;
  }>();
  return result.results;
}

function normalizedTags(tags: string[]) {
  return Array.from(new Set(tags.map((tag) => tag.trim()).filter(Boolean))).map((tag) =>
    tag.slice(0, 60),
  );
}

function itemBindings(data: ItemInput, tags: string[]) {
  return {
    categoryId: data.categoryId,
    name: data.name,
    brand: data.brand || null,
    series: data.series || null,
    modelNo: data.modelNo || null,
    year: data.year ?? null,
    description: data.description || null,
    mainImageKey: imageKeyFromUrl(data.mainImageUrl),
    imageHash: data.imageHash || null,
    purchaseDate: data.purchaseDate || null,
    purchaseLocation: data.purchaseLocation || null,
    price: data.price ?? null,
    currency: data.currency || "TWD",
    status: data.status || "收藏中",
    quantity: data.quantity || 1,
    isDuplicate: data.isDuplicate ? 1 : 0,
    duplicateOfItemId: data.duplicateOfItemId || null,
    pendingDetails: data.pendingDetails ? 1 : 0,
    recognitionStatus: data.recognitionStatus,
    recognitionConfidence: data.recognitionConfidence ?? null,
    duplicateReviewStatus: data.duplicateReviewStatus,
    intakeKey: data.intakeKey || null,
    searchText: buildSearchText({
      name: data.name,
      brand: data.brand,
      series: data.series,
      modelNo: data.modelNo,
      year: data.year,
      categoryId: data.categoryId,
      status: data.status,
      description: data.description,
      purchaseLocation: data.purchaseLocation,
      tags,
    }),
  };
}

function relationStatements(itemId: string, data: ItemInput, tags: string[]) {
  const db = getDb();
  const statements: D1PreparedStatement[] = [];

  for (const tagName of tags) {
    statements.push(
      db
        .prepare("INSERT INTO tags (id, name) VALUES (?, ?) ON CONFLICT(name) DO NOTHING")
        .bind(crypto.randomUUID(), tagName),
      db
        .prepare(
          "INSERT INTO item_tags (item_id, tag_id) SELECT ?, id FROM tags WHERE name = ?",
        )
        .bind(itemId, tagName),
    );
  }

  data.images.forEach((image, index) => {
    statements.push(
      db
        .prepare(
          "INSERT INTO item_images (id, item_id, image_key, image_hash, sort_order) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(
          crypto.randomUUID(),
          itemId,
          imageKeyFromUrl(image.imageUrl),
          image.imageHash || null,
          image.sortOrder ?? index,
        ),
    );
  });

  return statements;
}

export async function createItem(input: unknown) {
  const data = itemSchema.parse(input);
  const tags = normalizedTags(data.tags);
  const values = itemBindings(data, tags);
  const id = crypto.randomUUID();
  if (values.duplicateOfItemId === id) {
    throw new Error("收藏不能標記為自己的重複項目。");
  }

  const db = getDb();
  await db.batch([
    db
      .prepare(
        `INSERT INTO items (
          id, category_id, name, brand, series, model_no, year, description,
          main_image_key, image_hash, purchase_date, purchase_location, price,
          currency, status, quantity, is_duplicate, duplicate_of_item_id, pending_details,
          recognition_status, recognition_confidence, duplicate_review_status, intake_key, search_text
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        values.categoryId,
        values.name,
        values.brand,
        values.series,
        values.modelNo,
        values.year,
        values.description,
        values.mainImageKey,
        values.imageHash,
        values.purchaseDate,
        values.purchaseLocation,
        values.price,
        values.currency,
        values.status,
        values.quantity,
        values.isDuplicate,
        values.duplicateOfItemId,
        values.pendingDetails,
        values.recognitionStatus,
        values.recognitionConfidence,
        values.duplicateReviewStatus,
        values.intakeKey,
        values.searchText,
      ),
    ...relationStatements(id, data, tags),
  ]);

  const item = await getItemById(id);
  if (!item) throw new Error("收藏建立後無法讀取。");
  return item;
}

export async function getItemByIntakeKey(intakeKey: string) {
  const item = await getDb()
    .prepare(`${itemSelect} WHERE items.intake_key = ? LIMIT 1`)
    .bind(intakeKey)
    .first<ItemRecord>();
  return item ? (await hydrateItems([item]))[0] : null;
}

export async function updateItem(id: string, input: unknown) {
  const current = await getItemById(id);
  if (!current) throw new Error("找不到收藏品。");

  const data = itemSchema.parse(input);
  const tags = normalizedTags(data.tags);
  const values = itemBindings(data, tags);
  if (values.duplicateOfItemId === id) {
    throw new Error("收藏不能標記為自己的重複項目。");
  }

  const db = getDb();
  await db.batch([
    db
      .prepare(
        `UPDATE items SET
          category_id = ?, name = ?, brand = ?, series = ?, model_no = ?, year = ?,
          description = ?, main_image_key = ?, image_hash = ?, purchase_date = ?,
          purchase_location = ?, price = ?, currency = ?, status = ?, quantity = ?,
          is_duplicate = ?, duplicate_of_item_id = ?, pending_details = ?, recognition_status = ?,
          recognition_confidence = ?, duplicate_review_status = ?, search_text = ?,
          updated_at = datetime('now')
         WHERE id = ?`,
      )
      .bind(
        values.categoryId,
        values.name,
        values.brand,
        values.series,
        values.modelNo,
        values.year,
        values.description,
        values.mainImageKey,
        values.imageHash,
        values.purchaseDate,
        values.purchaseLocation,
        values.price,
        values.currency,
        values.status,
        values.quantity,
        values.isDuplicate,
        values.duplicateOfItemId,
        values.pendingDetails,
        values.recognitionStatus,
        values.recognitionConfidence,
        values.duplicateReviewStatus,
        values.searchText,
        id,
      ),
    db.prepare("DELETE FROM item_tags WHERE item_id = ?").bind(id),
    db.prepare("DELETE FROM item_images WHERE item_id = ?").bind(id),
    ...relationStatements(id, data, tags),
    db.prepare("DELETE FROM tags WHERE NOT EXISTS (SELECT 1 FROM item_tags WHERE item_tags.tag_id = tags.id)"),
  ]);

  const retainedImageUrls = new Set([
    data.mainImageUrl || "",
    ...data.images.map((image) => image.imageUrl),
  ]);
  const removedImageUrls = [
    current.mainImageUrl,
    ...current.images.map((image) => image.imageUrl),
  ].filter((imageUrl): imageUrl is string => Boolean(imageUrl && !retainedImageUrls.has(imageUrl)));
  await Promise.all(removedImageUrls.map((imageUrl) => deleteItemImage(imageUrl)));

  const item = await getItemById(id);
  if (!item) throw new Error("收藏更新後無法讀取。");
  return item;
}

export async function deleteItem(id: string) {
  const current = await getItemById(id);
  if (!current) throw new Error("找不到收藏品。");

  const db = getDb();
  await db.batch([
    db.prepare("DELETE FROM items WHERE id = ?").bind(id),
    db.prepare("DELETE FROM tags WHERE NOT EXISTS (SELECT 1 FROM item_tags WHERE item_tags.tag_id = tags.id)"),
  ]);
  await Promise.all(
    [current.mainImageUrl, ...current.images.map((image) => image.imageUrl)]
      .filter((imageUrl): imageUrl is string => Boolean(imageUrl))
      .map((imageUrl) => deleteItemImage(imageUrl)),
  );
  return current;
}
