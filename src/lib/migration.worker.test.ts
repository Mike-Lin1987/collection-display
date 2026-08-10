import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import {
  getMigrationSummary,
  importMigrationRecords,
  uploadMigrationImage,
  verifyMigration,
} from "./migration";

const manifest = {
  version: 1,
  source: "test",
  exportedAt: "2026-08-10T00:00:00.000Z",
  expected: {
    categories: 1,
    items: 1,
    itemImages: 0,
    tags: 1,
    itemTags: 1,
    settings: 1,
    assets: 1,
  },
  categories: [
    {
      id: "category-migration",
      slug: "migration",
      name: "搬移測試",
      description: "測試分類",
      coverImageKey: "items/item-migration/main.jpg",
      sortOrder: 0,
      createdAt: "2026-08-10T00:00:00.000Z",
      updatedAt: "2026-08-10T00:00:00.000Z",
    },
  ],
  items: [
    {
      id: "item-migration",
      categoryId: "category-migration",
      name: "測試收藏",
      brand: "Test",
      series: null,
      modelNo: null,
      year: null,
      description: "完整簡介",
      mainImageKey: "items/item-migration/main.jpg",
      imageHash: "1010",
      purchaseDate: null,
      purchaseLocation: null,
      price: null,
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      isDuplicate: false,
      duplicateOfItemId: null,
      searchText: "測試收藏 test",
      createdAt: "2026-08-10T00:00:00.000Z",
      updatedAt: "2026-08-10T00:00:00.000Z",
    },
  ],
  itemImages: [],
  tags: [
    {
      id: "tag-migration",
      name: "測試",
      createdAt: "2026-08-10T00:00:00.000Z",
    },
  ],
  itemTags: [{ itemId: "item-migration", tagId: "tag-migration" }],
  settings: [
    {
      id: "setting-migration",
      key: "collectionPreferences",
      value: { tags: ["測試"], brands: ["Test"], statuses: ["收藏中"] },
      createdAt: "2026-08-10T00:00:00.000Z",
      updatedAt: "2026-08-10T00:00:00.000Z",
    },
  ],
  assets: [
    {
      sourceUrl: null,
      imageKey: "items/item-migration/main.jpg",
      file: "images/item-migration.jpg",
      contentType: "image/jpeg",
      size: 3,
      sha256: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
    },
  ],
};

describe("Sites migration import", () => {
  beforeEach(async () => {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM item_tags"),
      env.DB.prepare("DELETE FROM tags"),
      env.DB.prepare("DELETE FROM item_images"),
      env.DB.prepare("DELETE FROM items"),
      env.DB.prepare("DELETE FROM categories"),
      env.DB.prepare("DELETE FROM settings"),
    ]);
    await env.IMAGES.delete("items/item-migration/main.jpg");
  });

  it("imports the manifest idempotently and reports missing images", async () => {
    await importMigrationRecords(manifest);
    await importMigrationRecords(manifest);

    await expect(getMigrationSummary()).resolves.toMatchObject({
      categories: 1,
      items: 1,
      tags: 1,
      itemTags: 1,
      settings: 1,
      referencedAssets: 1,
      missingAssets: ["items/item-migration/main.jpg"],
    });
  });

  it("verifies a checksum before writing a migration image to R2", async () => {
    await expect(
      uploadMigrationImage(
        "items/item-migration/main.jpg",
        new File([new Uint8Array([1, 2, 3])], "item.jpg", { type: "image/jpeg" }),
        manifest.assets[0].sha256,
      ),
    ).resolves.toBe("/api/images/items/item-migration/main.jpg");

    await expect(
      uploadMigrationImage(
        "items/item-migration/bad.jpg",
        new File([new Uint8Array([9])], "bad.jpg", { type: "image/jpeg" }),
        manifest.assets[0].sha256,
      ),
    ).rejects.toThrow("校驗碼");
  });

  it("reconciles source identifiers, metadata, relations, and image checksums", async () => {
    await importMigrationRecords(manifest);
    await uploadMigrationImage(
      "items/item-migration/main.jpg",
      new File([new Uint8Array([1, 2, 3])], "item.jpg", { type: "image/jpeg" }),
      manifest.assets[0].sha256,
    );

    await expect(verifyMigration(manifest)).resolves.toMatchObject({
      matches: true,
      missingIds: [],
      metadataMismatches: [],
      missingRelations: [],
      missingAssets: [],
      checksumMismatches: [],
    });

    await env.DB.prepare("UPDATE items SET description = ? WHERE id = ?")
      .bind("不正確的簡介", "item-migration")
      .run();

    await expect(verifyMigration(manifest)).resolves.toMatchObject({
      matches: false,
      metadataMismatches: ["items:item-migration"],
    });
  });
});
