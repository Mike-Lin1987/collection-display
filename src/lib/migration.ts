import "server-only";

import { env } from "cloudflare:workers";
import { z } from "zod";
import { getDb } from "./db";
import { getReferencedImageKeys } from "./imageReferences";
import { imageUrlFromKey } from "./imageUrl";

const timestamp = z.string().min(1);
const nullableText = z.string().nullable();
const imageKey = z.string().regex(/^(items|categories)\/[A-Za-z0-9._/-]+$/);

const migrationManifestSchema = z
  .object({
    version: z.literal(1),
    source: z.string().min(1),
    exportedAt: timestamp,
    expected: z.object({
      categories: z.number().int().nonnegative(),
      items: z.number().int().nonnegative(),
      itemImages: z.number().int().nonnegative(),
      tags: z.number().int().nonnegative(),
      itemTags: z.number().int().nonnegative(),
      settings: z.number().int().nonnegative(),
      assets: z.number().int().nonnegative(),
    }),
    categories: z.array(
      z.object({
        id: z.string().min(1),
        slug: z.string().min(1),
        name: z.string().min(1),
        description: nullableText,
        coverImageKey: imageKey.nullable(),
        sortOrder: z.number().int(),
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
    ),
    items: z.array(
      z.object({
        id: z.string().min(1),
        categoryId: z.string().min(1),
        name: z.string().min(1),
        brand: nullableText,
        series: nullableText,
        modelNo: nullableText,
        year: z.number().int().nullable(),
        description: nullableText,
        mainImageKey: imageKey.nullable(),
        imageHash: nullableText,
        purchaseDate: nullableText,
        purchaseLocation: nullableText,
        price: nullableText,
        currency: z.string().min(1),
        status: z.string().min(1),
        quantity: z.number().int().positive(),
        isDuplicate: z.boolean(),
        duplicateOfItemId: nullableText,
        searchText: z.string(),
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
    ),
    itemImages: z.array(
      z.object({
        id: z.string().min(1),
        itemId: z.string().min(1),
        imageKey,
        imageHash: nullableText,
        sortOrder: z.number().int(),
        createdAt: timestamp,
      }),
    ),
    tags: z.array(
      z.object({ id: z.string().min(1), name: z.string().min(1), createdAt: timestamp }),
    ),
    itemTags: z.array(
      z.object({ itemId: z.string().min(1), tagId: z.string().min(1) }),
    ),
    settings: z.array(
      z.object({
        id: z.string().min(1),
        key: z.string().min(1),
        value: z.unknown(),
        createdAt: timestamp,
        updatedAt: timestamp,
      }),
    ),
    assets: z.array(
      z.object({
        sourceUrl: z.string().url().nullable(),
        imageKey,
        file: z.string().regex(/^images\/[A-Za-z0-9._-]+$/),
        contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
        size: z.number().int().positive().max(10 * 1024 * 1024),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
      }),
    ),
  })
  .superRefine((manifest, context) => {
    const pairs = [
      ["categories", manifest.categories.length],
      ["items", manifest.items.length],
      ["itemImages", manifest.itemImages.length],
      ["tags", manifest.tags.length],
      ["itemTags", manifest.itemTags.length],
      ["settings", manifest.settings.length],
      ["assets", manifest.assets.length],
    ] as const;
    for (const [field, actual] of pairs) {
      if (manifest.expected[field] !== actual) {
        context.addIssue({
          code: "custom",
          message: `${field} count does not match the manifest expectation.`,
          path: ["expected", field],
        });
      }
    }
  });

export type MigrationManifest = z.infer<typeof migrationManifestSchema>;

type Statement = ReturnType<D1Database["prepare"]>;

async function runBatches(statements: Statement[]) {
  const db = getDb();
  for (let index = 0; index < statements.length; index += 40) {
    await db.batch(statements.slice(index, index + 40));
  }
}

function validateRelations(manifest: MigrationManifest) {
  const categoryIds = new Set(manifest.categories.map((category) => category.id));
  const itemIds = new Set(manifest.items.map((item) => item.id));
  const tagIds = new Set(manifest.tags.map((tag) => tag.id));
  const assetKeys = new Set(manifest.assets.map((asset) => asset.imageKey));

  for (const item of manifest.items) {
    if (!categoryIds.has(item.categoryId)) throw new Error(`找不到收藏品分類：${item.name}`);
    if (item.duplicateOfItemId && !itemIds.has(item.duplicateOfItemId)) {
      throw new Error(`找不到重複收藏連結：${item.name}`);
    }
    if (item.mainImageKey && !assetKeys.has(item.mainImageKey)) {
      throw new Error(`找不到主照片檔案：${item.name}`);
    }
  }
  for (const image of manifest.itemImages) {
    if (!itemIds.has(image.itemId) || !assetKeys.has(image.imageKey)) {
      throw new Error(`附圖關聯不完整：${image.id}`);
    }
  }
  for (const relation of manifest.itemTags) {
    if (!itemIds.has(relation.itemId) || !tagIds.has(relation.tagId)) {
      throw new Error("標籤關聯不完整。");
    }
  }
}

export async function importMigrationRecords(input: unknown) {
  const manifest = migrationManifestSchema.parse(input);
  validateRelations(manifest);
  const db = getDb();

  await runBatches(
    manifest.categories.map((category) =>
      db
        .prepare(
          `INSERT INTO categories
             (id, slug, name, description, cover_image_key, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             slug = excluded.slug, name = excluded.name, description = excluded.description,
             cover_image_key = excluded.cover_image_key, sort_order = excluded.sort_order,
             created_at = excluded.created_at, updated_at = excluded.updated_at`,
        )
        .bind(
          category.id,
          category.slug,
          category.name,
          category.description,
          category.coverImageKey,
          category.sortOrder,
          category.createdAt,
          category.updatedAt,
        ),
    ),
  );

  await runBatches(
    manifest.items.map((item) =>
      db
        .prepare(
          `INSERT INTO items
             (id, category_id, name, brand, series, model_no, year, description, main_image_key,
              image_hash, purchase_date, purchase_location, price, currency, status, quantity,
              is_duplicate, duplicate_of_item_id, search_text, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             category_id = excluded.category_id, name = excluded.name, brand = excluded.brand,
             series = excluded.series, model_no = excluded.model_no, year = excluded.year,
             description = excluded.description, main_image_key = excluded.main_image_key,
             image_hash = excluded.image_hash, purchase_date = excluded.purchase_date,
             purchase_location = excluded.purchase_location, price = excluded.price,
             currency = excluded.currency, status = excluded.status, quantity = excluded.quantity,
             is_duplicate = excluded.is_duplicate, duplicate_of_item_id = NULL,
             search_text = excluded.search_text, created_at = excluded.created_at,
             updated_at = excluded.updated_at`,
        )
        .bind(
          item.id,
          item.categoryId,
          item.name,
          item.brand,
          item.series,
          item.modelNo,
          item.year,
          item.description,
          item.mainImageKey,
          item.imageHash,
          item.purchaseDate,
          item.purchaseLocation,
          item.price,
          item.currency,
          item.status,
          item.quantity,
          item.isDuplicate ? 1 : 0,
          item.searchText,
          item.createdAt,
          item.updatedAt,
        ),
    ),
  );

  await runBatches([
    ...manifest.itemImages.map((image) =>
      db
        .prepare(
          `INSERT INTO item_images (id, item_id, image_key, image_hash, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET item_id = excluded.item_id, image_key = excluded.image_key,
             image_hash = excluded.image_hash, sort_order = excluded.sort_order,
             created_at = excluded.created_at`,
        )
        .bind(
          image.id,
          image.itemId,
          image.imageKey,
          image.imageHash,
          image.sortOrder,
          image.createdAt,
        ),
    ),
    ...manifest.tags.map((tag) =>
      db
        .prepare(
          `INSERT INTO tags (id, name, created_at) VALUES (?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name = excluded.name, created_at = excluded.created_at`,
        )
        .bind(tag.id, tag.name, tag.createdAt),
    ),
    ...manifest.itemTags.map((relation) =>
      db
        .prepare("INSERT INTO item_tags (item_id, tag_id) VALUES (?, ?) ON CONFLICT DO NOTHING")
        .bind(relation.itemId, relation.tagId),
    ),
    ...manifest.settings.map((setting) =>
      db
        .prepare(
          `INSERT INTO settings (id, key, value, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET key = excluded.key, value = excluded.value,
             created_at = excluded.created_at, updated_at = excluded.updated_at`,
        )
        .bind(
          setting.id,
          setting.key,
          JSON.stringify(setting.value),
          setting.createdAt,
          setting.updatedAt,
        ),
    ),
  ]);

  await runBatches(
    manifest.items
      .filter((item) => item.duplicateOfItemId)
      .map((item) =>
        db
          .prepare("UPDATE items SET duplicate_of_item_id = ? WHERE id = ?")
          .bind(item.duplicateOfItemId, item.id),
      ),
  );

  return manifest.expected;
}

export async function uploadMigrationImage(key: string, file: File, expectedSha256: string) {
  const safeKey = imageKey.parse(key);
  const safeHash = z.string().regex(/^[a-f0-9]{64}$/).parse(expectedSha256);
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
  if (!allowedTypes.has(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024) {
    throw new Error("搬移圖片的格式或大小不符合規定。");
  }

  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const actualHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (actualHash !== safeHash) throw new Error("圖片校驗碼不相符，已停止寫入。");

  await env.IMAGES.put(safeKey, bytes, {
    httpMetadata: { contentType: file.type, cacheControl: "public, max-age=3600" },
    customMetadata: { sha256: actualHash, migrated: "true" },
  });
  return imageUrlFromKey(safeKey)!;
}

export async function getMigrationSummary() {
  const db = getDb();
  const counts = await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM categories) AS categories,
        (SELECT COUNT(*) FROM items) AS items,
        (SELECT COUNT(*) FROM item_images) AS itemImages,
        (SELECT COUNT(*) FROM tags) AS tags,
        (SELECT COUNT(*) FROM item_tags) AS itemTags,
        (SELECT COUNT(*) FROM settings) AS settings`,
    )
    .first<{
      categories: number;
      items: number;
      itemImages: number;
      tags: number;
      itemTags: number;
      settings: number;
    }>();
  const keys = await getReferencedImageKeys();
  const existence = await Promise.all(keys.map(async (key) => ({ key, exists: Boolean(await env.IMAGES.head(key)) })));

  return {
    ...(counts || { categories: 0, items: 0, itemImages: 0, tags: 0, itemTags: 0, settings: 0 }),
    referencedAssets: keys.length,
    missingAssets: existence.filter((result) => !result.exists).map((result) => result.key),
  };
}

function canonical(value: unknown): unknown {
  if (value === undefined) return null;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nested]) => [key, canonical(nested)]),
    );
  }
  if (Array.isArray(value)) return value.map(canonical);
  return value;
}

function sameRecord(expected: Record<string, unknown>, actual: Record<string, unknown>) {
  return JSON.stringify(canonical(expected)) === JSON.stringify(canonical(actual));
}

function compareTable(
  table: string,
  expectedRows: Array<Record<string, unknown>>,
  actualRows: Array<Record<string, unknown>>,
) {
  const expectedById = new Map(expectedRows.map((row) => [String(row.id), row]));
  const actualById = new Map(actualRows.map((row) => [String(row.id), row]));
  return {
    missingIds: [...expectedById.keys()]
      .filter((id) => !actualById.has(id))
      .map((id) => `${table}:${id}`),
    unexpectedIds: [...actualById.keys()]
      .filter((id) => !expectedById.has(id))
      .map((id) => `${table}:${id}`),
    metadataMismatches: [...expectedById.entries()]
      .filter(([id, expected]) => {
        const actual = actualById.get(id);
        return actual ? !sameRecord(expected, actual) : false;
      })
      .map(([id]) => `${table}:${id}`),
  };
}

export async function verifyMigration(input: unknown) {
  const manifest = migrationManifestSchema.parse(input);
  validateRelations(manifest);
  const db = getDb();
  const [actual, categories, items, itemImages, tags, itemTags, settings] = await Promise.all([
    getMigrationSummary(),
    db.prepare(
      `SELECT id, slug, name, description, cover_image_key AS coverImageKey,
              sort_order AS sortOrder, created_at AS createdAt, updated_at AS updatedAt
       FROM categories`,
    ).all<Record<string, unknown>>(),
    db.prepare(
      `SELECT id, category_id AS categoryId, name, brand, series, model_no AS modelNo, year,
              description, main_image_key AS mainImageKey, image_hash AS imageHash,
              purchase_date AS purchaseDate, purchase_location AS purchaseLocation, price,
              currency, status, quantity, is_duplicate AS isDuplicate,
              duplicate_of_item_id AS duplicateOfItemId, search_text AS searchText,
              created_at AS createdAt, updated_at AS updatedAt
       FROM items`,
    ).all<Record<string, unknown>>(),
    db.prepare(
      `SELECT id, item_id AS itemId, image_key AS imageKey, image_hash AS imageHash,
              sort_order AS sortOrder, created_at AS createdAt FROM item_images`,
    ).all<Record<string, unknown>>(),
    db.prepare("SELECT id, name, created_at AS createdAt FROM tags").all<Record<string, unknown>>(),
    db.prepare("SELECT item_id AS itemId, tag_id AS tagId FROM item_tags").all<Record<string, unknown>>(),
    db.prepare(
      "SELECT id, key, value, created_at AS createdAt, updated_at AS updatedAt FROM settings",
    ).all<Record<string, unknown>>(),
  ]);

  const normalizedItems = items.results.map((item) => ({
    ...item,
    isDuplicate: Boolean(item.isDuplicate),
  }));
  const normalizedSettings = settings.results.map((setting) => ({
    ...setting,
    value: typeof setting.value === "string" ? JSON.parse(setting.value) : setting.value,
  }));
  const tableComparisons = [
    compareTable("categories", manifest.categories, categories.results),
    compareTable("items", manifest.items, normalizedItems),
    compareTable("itemImages", manifest.itemImages, itemImages.results),
    compareTable("tags", manifest.tags, tags.results),
    compareTable("settings", manifest.settings, normalizedSettings),
  ];
  const expectedRelations = new Set(
    manifest.itemTags.map((relation) => `${relation.itemId}:${relation.tagId}`),
  );
  const actualRelations = new Set(
    itemTags.results.map((relation) => `${String(relation.itemId)}:${String(relation.tagId)}`),
  );
  const missingRelations = [...expectedRelations].filter((key) => !actualRelations.has(key));
  const unexpectedRelations = [...actualRelations].filter((key) => !expectedRelations.has(key));
  const assetChecks = await Promise.all(
    manifest.assets.map(async (asset) => {
      const object = await env.IMAGES.head(asset.imageKey);
      return {
        key: asset.imageKey,
        exists: Boolean(object),
        checksumMatches: object?.customMetadata?.sha256 === asset.sha256,
      };
    }),
  );
  const missingIds = tableComparisons.flatMap((comparison) => comparison.missingIds);
  const unexpectedIds = tableComparisons.flatMap((comparison) => comparison.unexpectedIds);
  const metadataMismatches = tableComparisons.flatMap(
    (comparison) => comparison.metadataMismatches,
  );
  const missingAssets = assetChecks.filter((asset) => !asset.exists).map((asset) => asset.key);
  const checksumMismatches = assetChecks
    .filter((asset) => asset.exists && !asset.checksumMatches)
    .map((asset) => asset.key);
  const expectedCounts = manifest.expected;
  const countMismatches = Object.entries(expectedCounts)
    .filter(([field, expected]) => {
      const actualValue = field === "assets" ? actual.referencedAssets : actual[field as keyof typeof actual];
      return actualValue !== expected;
    })
    .map(([field]) => field);

  return {
    source: manifest.source,
    expected: expectedCounts,
    actual,
    countMismatches,
    missingIds,
    unexpectedIds,
    metadataMismatches,
    missingRelations,
    unexpectedRelations,
    missingAssets,
    checksumMismatches,
    matches:
      countMismatches.length === 0 &&
      missingIds.length === 0 &&
      unexpectedIds.length === 0 &&
      metadataMismatches.length === 0 &&
      missingRelations.length === 0 &&
      unexpectedRelations.length === 0 &&
      missingAssets.length === 0 &&
      checksumMismatches.length === 0,
  };
}
