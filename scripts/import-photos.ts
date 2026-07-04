import { readdir, readFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { put } from "@vercel/blob";
import { createCategory, getCategoryBySlug, updateCategory } from "@/lib/categories";
import { createItem, searchItems } from "@/lib/items";
import { buildAverageHashFromPixels, HASH_SIZE } from "@/lib/imageHash";

type CategoryMeta = {
  slug: string;
  brand: string;
  description: string;
};

const CATEGORY_META: Record<string, CategoryMeta> = {
  寶可夢: {
    slug: "pokemon",
    brand: "Pokemon Center",
    description: "寶可夢娃娃與相關收藏。",
  },
  超級瑪利歐: {
    slug: "super-mario",
    brand: "Nintendo",
    description: "超級瑪利歐系列角色收藏。",
  },
};

const IMAGE_FILE_PATTERN = /\.(jpe?g|png|webp)$/i;

async function generateHash(filePath: string) {
  const buffer = await sharp(filePath)
    .resize(HASH_SIZE, HASH_SIZE, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer();
  return buildAverageHashFromPixels(Array.from(buffer));
}

function parseName(filename: string) {
  return path.parse(filename).name.replace(/_/g, " ").trim();
}

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function parseTags(categoryName: string, itemName: string) {
  return Array.from(
    new Set(
      [
        categoryName,
        ...itemName
          .split(/[ _-]/)
          .map((part) => part.trim())
          .filter(Boolean),
      ].filter(Boolean),
    ),
  );
}

async function uploadPhoto(filePath: string, categorySlug: string, filename: string) {
  const body = await readFile(filePath);
  const pathname = `imports/${categorySlug}/${filename}`;
  const blob = await put(pathname, body, {
    access: "public",
    addRandomSuffix: true,
  });
  return blob.url;
}

async function ensureCategory(categoryName: string, sortOrder: number) {
  const meta = CATEGORY_META[categoryName] || {
    slug: slugify(categoryName) || `category-${sortOrder + 1}`,
    brand: "",
    description: `${categoryName} 收藏。`,
  };
  const existing = await getCategoryBySlug(meta.slug);
  if (existing) return existing;

  return createCategory({
    slug: meta.slug,
    name: categoryName,
    description: meta.description,
    coverImageUrl: undefined,
    sortOrder,
  });
}

async function main() {
  const photoRoot = path.join(process.cwd(), "照片");
  const categoryEntries = (await readdir(photoRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));

  let imported = 0;
  let skipped = 0;

  for (const [categoryIndex, categoryEntry] of categoryEntries.entries()) {
    const categoryName = categoryEntry.name;
    const meta = CATEGORY_META[categoryName] || {
      slug: slugify(categoryName) || `category-${categoryIndex + 1}`,
      brand: "",
      description: `${categoryName} 收藏。`,
    };
    const categoryDir = path.join(photoRoot, categoryName);
    const category = await ensureCategory(categoryName, categoryIndex);
    let coverSet = Boolean(category.coverImageUrl);
    const files = (await readdir(categoryDir))
      .filter((filename) => IMAGE_FILE_PATTERN.test(filename))
      .sort((a, b) => a.localeCompare(b, "zh-Hant"));

    for (const filename of files) {
      const itemName = parseName(filename);
      const existing = (await searchItems(itemName)).find(
        (item) => item.categoryId === category.id && item.name === itemName,
      );
      if (existing) {
        console.log(`skip existing: ${categoryName}/${filename}`);
        skipped += 1;
        continue;
      }

      const filePath = path.join(categoryDir, filename);
      const [imageHash, mainImageUrl] = await Promise.all([
        generateHash(filePath),
        uploadPhoto(filePath, meta.slug, filename),
      ]);

      await createItem({
        categoryId: category.id,
        name: itemName,
        brand: meta.brand,
        series: categoryName,
        modelNo: "",
        year: null,
        description: `${itemName} 收藏照片匯入。`,
        mainImageUrl,
        imageHash,
        purchaseDate: "",
        purchaseLocation: "",
        price: null,
        currency: "TWD",
        status: "收藏中",
        quantity: 1,
        isDuplicate: false,
        duplicateOfItemId: "",
        tags: parseTags(categoryName, itemName),
        images: [],
      });

      if (!coverSet) {
        await updateCategory(category.id, {
          slug: category.slug,
          name: category.name,
          description: category.description,
          coverImageUrl: mainImageUrl,
          sortOrder: category.sortOrder,
        });
        coverSet = true;
      }

      imported += 1;
      console.log(`imported: ${categoryName}/${filename}`);
    }
  }

  console.log(`done: imported ${imported} photos, skipped ${skipped} existing photos`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
