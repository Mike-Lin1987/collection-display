import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

const outputRoot = path.resolve(process.argv[2] || "outputs/sites-migration");
const imageRoot = path.join(outputRoot, "images");

function requiredDatabaseUrl() {
  const value = process.env.DATABASE_URL?.trim();
  if (!value) throw new Error("DATABASE_URL is required for the legacy export.");
  return value;
}

function extensionFor(contentType: string) {
  const extensions: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
  };
  const extension = extensions[contentType.toLowerCase()];
  if (!extension) throw new Error(`Unsupported legacy image type: ${contentType}`);
  return extension;
}

function iso(value: unknown) {
  if (value instanceof Date) return value.toISOString();
  return value == null ? null : String(value);
}

async function downloadImage(
  sourceUrl: string,
  imageKeyWithoutExtension: string,
  fileStem: string,
) {
  const response = await fetch(sourceUrl);
  if (!response.ok) {
    throw new Error(`Image download failed (${response.status}): ${sourceUrl}`);
  }

  const contentType = response.headers.get("content-type")?.split(";")[0].trim() || "";
  const extension = extensionFor(contentType);
  const bytes = Buffer.from(await response.arrayBuffer());
  const relativeFile = `images/${fileStem}${extension}`;
  await writeFile(path.join(outputRoot, relativeFile), bytes);

  return {
    sourceUrl,
    imageKey: `${imageKeyWithoutExtension}${extension}`,
    file: relativeFile.replaceAll("\\", "/"),
    contentType,
    size: bytes.byteLength,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

async function main() {
  await mkdir(imageRoot, { recursive: true });
  const pool = new Pool({ connectionString: requiredDatabaseUrl() });

  try {
    const [categoryResult, itemResult, imageResult, tagResult, itemTagResult, settingResult] =
      await Promise.all([
        pool.query(
          `SELECT id, slug, name, description, "coverImageUrl", "sortOrder", "createdAt", "updatedAt"
           FROM categories ORDER BY "sortOrder", name`,
        ),
        pool.query(
          `SELECT id, "categoryId", name, brand, series, "modelNo", year, description,
                  "mainImageUrl", "imageHash", "purchaseDate", "purchaseLocation", price,
                  currency, status, quantity, "isDuplicate", "duplicateOfItemId", "searchText",
                  "createdAt", "updatedAt"
           FROM items ORDER BY "createdAt", id`,
        ),
        pool.query(
          `SELECT id, "itemId", "imageUrl", "imageHash", "sortOrder", "createdAt"
           FROM "itemImages" ORDER BY "itemId", "sortOrder", id`,
        ),
        pool.query(`SELECT id, name, "createdAt" FROM tags ORDER BY name`),
        pool.query(`SELECT "itemId", "tagId" FROM "itemTags" ORDER BY "itemId", "tagId"`),
        pool.query(`SELECT id, key, value, "createdAt", "updatedAt" FROM settings ORDER BY key`),
      ]);

    const assets: Array<Awaited<ReturnType<typeof downloadImage>>> = [];
    const categories = [];
    for (const row of categoryResult.rows) {
      let coverImageKey: string | null = null;
      if (row.coverImageUrl) {
        const asset = await downloadImage(
          row.coverImageUrl,
          `categories/${row.id}/cover`,
          `category-${row.id}-cover`,
        );
        assets.push(asset);
        coverImageKey = asset.imageKey;
      }
      categories.push({
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        coverImageKey,
        sortOrder: row.sortOrder,
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
      });
    }

    const items = [];
    for (const row of itemResult.rows) {
      let mainImageKey: string | null = null;
      if (row.mainImageUrl) {
        const asset = await downloadImage(
          row.mainImageUrl,
          `items/${row.id}/main`,
          `item-${row.id}-main`,
        );
        assets.push(asset);
        mainImageKey = asset.imageKey;
      }
      items.push({
        id: row.id,
        categoryId: row.categoryId,
        name: row.name,
        brand: row.brand,
        series: row.series,
        modelNo: row.modelNo,
        year: row.year,
        description: row.description,
        mainImageKey,
        imageHash: row.imageHash,
        purchaseDate: iso(row.purchaseDate),
        purchaseLocation: row.purchaseLocation,
        price: row.price == null ? null : String(row.price),
        currency: row.currency || "TWD",
        status: row.status,
        quantity: row.quantity,
        isDuplicate: Boolean(row.isDuplicate),
        duplicateOfItemId: row.duplicateOfItemId,
        searchText: row.searchText,
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
      });
    }

    const itemImages = [];
    for (const row of imageResult.rows) {
      const asset = await downloadImage(
        row.imageUrl,
        `items/${row.itemId}/${row.id}`,
        `item-${row.itemId}-${row.id}`,
      );
      assets.push(asset);
      itemImages.push({
        id: row.id,
        itemId: row.itemId,
        imageKey: asset.imageKey,
        imageHash: row.imageHash,
        sortOrder: row.sortOrder,
        createdAt: iso(row.createdAt),
      });
    }

    const manifest = {
      version: 1,
      source: "legacy-postgres-export",
      exportedAt: new Date().toISOString(),
      expected: {
        categories: categories.length,
        items: items.length,
        itemImages: itemImages.length,
        tags: tagResult.rows.length,
        itemTags: itemTagResult.rows.length,
        settings: settingResult.rows.length,
        assets: assets.length,
      },
      categories,
      items,
      itemImages,
      tags: tagResult.rows.map((row) => ({ ...row, createdAt: iso(row.createdAt) })),
      itemTags: itemTagResult.rows,
      settings: settingResult.rows.map((row) => ({
        ...row,
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
      })),
      assets,
    };

    await writeFile(path.join(outputRoot, "manifest.json"), JSON.stringify(manifest, null, 2));
    process.stdout.write(`${JSON.stringify(manifest.expected)}\n`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
