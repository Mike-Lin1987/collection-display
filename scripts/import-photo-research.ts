import { readFile } from "fs/promises";
import path from "path";
import { getDb } from "@/lib/db";
import { buildSearchText } from "@/lib/search";

type ResearchRow = Record<string, string>;

type ImportResult = {
  matched: number;
  updated: number;
  skipped: number;
  missing: string[];
};

const RESEARCH_FILES = [
  { categoryName: "寶可夢", filePath: path.join("照片", "pokemon_photo_research.csv") },
  { categoryName: "超級瑪利歐", filePath: path.join("照片", "super_mario_photo_research.csv") },
];

function parseCsv(content: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    const next = content[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(field);
      field = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
      continue;
    }

    field += char;
  }

  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function rowsToRecords(rows: string[][]) {
  const [headers, ...dataRows] = rows;
  if (!headers) return [];

  return dataRows.map((row) =>
    headers.reduce<ResearchRow>((record, header, index) => {
      record[header.trim()] = (row[index] ?? "").trim();
      return record;
    }, {}),
  );
}

function itemNameFromFilename(filename: string) {
  return path.parse(filename).name.replace(/_/g, " ").trim();
}

function buildDescription(record: ResearchRow) {
  const description = record["介紹"]?.trim();
  if (!description) return "";

  const facts = [
    record["辨識名稱"] ? `辨識名稱：${record["辨識名稱"]}` : "",
    record["尺寸"] ? `尺寸：${record["尺寸"]}` : "",
    record["資料來源"] ? `資料來源：${record["資料來源"]}` : "",
    record["備註"] ? `備註：${record["備註"]}` : "",
  ].filter(Boolean);

  return [description, ...facts].join("\n");
}

async function importFile(categoryName: string, filePath: string, dryRun: boolean) {
  const db = getDb();
  const csv = await readFile(filePath, "utf8");
  const records = rowsToRecords(parseCsv(csv));
  const category = await db.category.findFirst({
    where: { name: categoryName },
    select: { id: true, name: true },
  });

  if (!category) {
    return {
      matched: 0,
      updated: 0,
      skipped: records.length,
      missing: records.map((record) => `${categoryName}/${record["檔名"] || "(未命名)"}`),
    };
  }

  const result: ImportResult = { matched: 0, updated: 0, skipped: 0, missing: [] };

  for (const record of records) {
    const filename = record["檔名"];
    const name = itemNameFromFilename(filename);
    const description = buildDescription(record);

    if (!name || !description) {
      result.skipped += 1;
      continue;
    }

    const item = await db.item.findFirst({
      where: { categoryId: category.id, name },
      include: { itemTags: { include: { tag: true } } },
    });

    if (!item) {
      result.missing.push(`${categoryName}/${filename}`);
      result.skipped += 1;
      continue;
    }

    result.matched += 1;
    const tags = item.itemTags.map((itemTag) => itemTag.tag.name);
    const series = record["系列"] || item.series;
    const modelNo = record["商品編號"] || item.modelNo;
    const searchText = buildSearchText({
      name: item.name,
      brand: item.brand,
      series,
      modelNo,
      year: item.year,
      categoryId: item.categoryId,
      status: item.status,
      description,
      purchaseLocation: item.purchaseLocation,
      tags,
    });

    if (
      item.description === description &&
      item.series === series &&
      item.modelNo === modelNo &&
      item.searchText === searchText
    ) {
      result.skipped += 1;
      continue;
    }

    if (!dryRun) {
      await db.item.update({
        where: { id: item.id },
        data: { description, series, modelNo, searchText },
      });
    }

    result.updated += 1;
  }

  return result;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const summary: Record<string, ImportResult> = {};

  for (const researchFile of RESEARCH_FILES) {
    summary[researchFile.categoryName] = await importFile(
      researchFile.categoryName,
      researchFile.filePath,
      dryRun,
    );
  }

  console.log(JSON.stringify({ dryRun, summary }, null, 2));
  await getDb().$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await getDb().$disconnect();
  process.exit(1);
});
