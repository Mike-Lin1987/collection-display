import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { buildAverageHashFromPixels, HASH_SIZE } from "../src/lib/imageHash";
import { buildSearchText } from "../src/lib/search";

type ResearchRow = Record<string, string>;

const CATEGORY_META = [
  {
    directory: "寶可夢",
    slug: "pokemon",
    brand: "Pokemon Center",
    description: "寶可夢娃娃與相關收藏。",
    researchFile: "pokemon_photo_research.csv",
  },
  {
    directory: "超級瑪利歐",
    slug: "super-mario",
    brand: "Nintendo",
    description: "超級瑪利歐系列角色收藏。",
    researchFile: "super_mario_photo_research.csv",
  },
] as const;

const IMAGE_PATTERN = /\.(jpe?g|png|webp|gif)$/i;
const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

function parseCsv(content: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    const next = content[index + 1];
    if (char === '"') {
      if (quoted && next === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function researchRecords(content: string) {
  const [headers, ...rows] = parseCsv(content);
  if (!headers) return [];
  return rows.map((row) =>
    headers.reduce<ResearchRow>((record, header, index) => {
      record[header.trim()] = (row[index] || "").trim();
      return record;
    }, {}),
  );
}

function stableId(prefix: string, value: string) {
  return `${prefix}-${createHash("sha256").update(value).digest("hex").slice(0, 24)}`;
}

function itemName(filename: string) {
  return path.parse(filename).name.replaceAll("_", " ").trim();
}

function deriveTags(categoryName: string, name: string) {
  return Array.from(
    new Set([categoryName, ...name.split(/[ _-]/).map((part) => part.trim()).filter(Boolean)]),
  );
}

function descriptionFor(record: ResearchRow) {
  const facts = [
    record["辨識名稱"] ? `辨識名稱：${record["辨識名稱"]}` : "",
    record["尺寸"] ? `尺寸：${record["尺寸"]}` : "",
    record["資料來源"] ? `資料來源：${record["資料來源"]}` : "",
    record["備註"] ? `備註：${record["備註"]}` : "",
  ].filter(Boolean);
  return [record["介紹"], ...facts].filter(Boolean).join("\n");
}

async function averageHash(filePath: string) {
  const pixels = await sharp(filePath)
    .resize(HASH_SIZE, HASH_SIZE, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer();
  return buildAverageHashFromPixels(Array.from(pixels));
}

async function main() {
  const photoRoot = path.resolve(process.argv[2] || "照片");
  const outputRoot = path.resolve(process.argv[3] || "outputs/sites-migration");
  const outputImageRoot = path.join(outputRoot, "images");
  await mkdir(outputImageRoot, { recursive: true });

  const categories = [];
  const items = [];
  const assets = [];
  const tagNames = new Set<string>();
  const itemTagNames: Array<{ itemId: string; tagName: string }> = [];

  for (const [categoryIndex, meta] of CATEGORY_META.entries()) {
    const categoryId = `category-${meta.slug}`;
    const categoryPath = path.join(photoRoot, meta.directory);
    const files = (await readdir(categoryPath))
      .filter((filename) => IMAGE_PATTERN.test(filename))
      .sort((a, b) => a.localeCompare(b, "zh-Hant"));
    const records = researchRecords(await readFile(path.join(photoRoot, meta.researchFile), "utf8"));
    const researchByFilename = new Map(records.map((record) => [record["檔名"], record]));
    let coverImageKey: string | null = null;

    for (const filename of files) {
      const record = researchByFilename.get(filename);
      if (!record) throw new Error(`Missing research row for ${meta.directory}/${filename}`);

      const name = itemName(filename);
      const id = stableId("item", `${meta.slug}/${filename}`);
      const extension = path.extname(filename).toLowerCase();
      const contentType = CONTENT_TYPES[extension];
      if (!contentType) throw new Error(`Unsupported image: ${filename}`);

      const sourceFile = path.join(categoryPath, filename);
      const bytes = await readFile(sourceFile);
      const relativeFile = `images/${id}${extension === ".jpeg" ? ".jpg" : extension}`;
      const imageKey = `items/${id}/main${extension === ".jpeg" ? ".jpg" : extension}`;
      await copyFile(sourceFile, path.join(outputRoot, relativeFile));
      const fileStat = await stat(sourceFile);
      const tags = deriveTags(meta.directory, name);
      tags.forEach((tag) => tagNames.add(tag));
      tags.forEach((tagName) => itemTagNames.push({ itemId: id, tagName }));
      if (!coverImageKey) coverImageKey = imageKey;

      const description = descriptionFor(record);
      const series = record["系列"] || meta.directory;
      const modelNo = record["商品編號"] || null;
      const imageHash = await averageHash(sourceFile);
      items.push({
        id,
        categoryId,
        name,
        brand: meta.brand,
        series,
        modelNo,
        year: null,
        description,
        mainImageKey: imageKey,
        imageHash,
        purchaseDate: null,
        purchaseLocation: null,
        price: null,
        currency: "TWD",
        status: "收藏中",
        quantity: 1,
        isDuplicate: false,
        duplicateOfItemId: null,
        searchText: buildSearchText({
          name,
          brand: meta.brand,
          series,
          modelNo,
          categoryId,
          status: "收藏中",
          description,
          tags,
        }),
        createdAt: fileStat.mtime.toISOString(),
        updatedAt: fileStat.mtime.toISOString(),
      });
      assets.push({
        sourceUrl: null,
        imageKey,
        file: relativeFile,
        contentType,
        size: bytes.byteLength,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      });
    }

    if (files.length !== records.length) {
      throw new Error(`${meta.directory} has ${files.length} photos but ${records.length} research rows.`);
    }

    categories.push({
      id: categoryId,
      slug: meta.slug,
      name: meta.directory,
      description: meta.description,
      coverImageKey,
      sortOrder: categoryIndex,
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
    });
  }

  categories.push({
    id: "category-tomica",
    slug: "tomica",
    name: "多美小汽車",
    description: "TOMICA 多美小汽車與相關模型收藏。",
    coverImageKey: null,
    sortOrder: categories.length,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
  });

  const tags = Array.from(tagNames)
    .sort((a, b) => a.localeCompare(b, "zh-Hant"))
    .map((name) => ({ id: stableId("tag", name), name, createdAt: new Date(0).toISOString() }));
  const tagIdByName = new Map(tags.map((tag) => [tag.name, tag.id]));
  const itemTagLinks = itemTagNames.map(({ itemId, tagName }) => ({
    itemId,
    tagId: tagIdByName.get(tagName)!,
  }));
  const settings = [
    {
      id: "setting-collection-preferences",
      key: "collectionPreferences",
      value: {
        tags: tags.map((tag) => tag.name),
        brands: ["Pokemon Center", "Nintendo", "TOMICA"],
        statuses: ["收藏中", "展示中", "收納中", "重複收藏"],
      },
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
    },
  ];
  const expected = {
    categories: categories.length,
    items: items.length,
    itemImages: 0,
    tags: tags.length,
    itemTags: itemTagLinks.length,
    settings: settings.length,
    assets: assets.length,
  };

  if (expected.categories !== 3 || expected.items !== 36 || expected.assets !== 36) {
    throw new Error(`Unexpected migration totals: ${JSON.stringify(expected)}`);
  }

  await writeFile(
    path.join(outputRoot, "manifest.json"),
    JSON.stringify(
      {
        version: 1,
        source: "local-photo-research-fallback",
        exportedAt: new Date().toISOString(),
        expected,
        categories,
        items,
        itemImages: [],
        tags,
        itemTags: itemTagLinks,
        settings,
        assets,
      },
      null,
      2,
    ),
  );
  process.stdout.write(`${JSON.stringify(expected)}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
