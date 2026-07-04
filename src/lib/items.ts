import { Prisma } from "@/generated/prisma/client";
import { buildSearchText } from "./search";
import { getDb } from "./db";
import { itemSchema, type ItemInput } from "./validation";
import { normalizeText } from "./textSimilarity";

const itemInclude = {
  category: true,
  images: { orderBy: { sortOrder: "asc" as const } },
  duplicateOfItem: {
    select: { id: true, name: true, mainImageUrl: true },
  },
  itemTags: {
    include: { tag: true },
  },
};

export type ItemWithRelations = Prisma.ItemGetPayload<{ include: typeof itemInclude }>;
export type ItemView = ReturnType<typeof toItemView>;

export function toItemView(item: ItemWithRelations) {
  return {
    id: item.id,
    categoryId: item.categoryId,
    categorySlug: item.category.slug,
    categoryName: item.category.name,
    name: item.name,
    brand: item.brand,
    series: item.series,
    modelNo: item.modelNo,
    year: item.year,
    description: item.description,
    mainImageUrl: item.mainImageUrl,
    imageHash: item.imageHash,
    purchaseDate: item.purchaseDate?.toISOString() ?? null,
    purchaseLocation: item.purchaseLocation,
    price: item.price?.toString() ?? null,
    currency: item.currency,
    status: item.status,
    quantity: item.quantity,
    isDuplicate: item.isDuplicate,
    duplicateOfItemId: item.duplicateOfItemId,
    duplicateOfItem: item.duplicateOfItem,
    aiIdentified: item.aiIdentified,
    aiIdentificationConfidence: item.aiIdentificationConfidence,
    aiLastCheckedAt: item.aiLastCheckedAt?.toISOString() ?? null,
    searchText: item.searchText,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
    images: item.images.map((image) => ({
      id: image.id,
      imageUrl: image.imageUrl,
      imageHash: image.imageHash,
      sortOrder: image.sortOrder,
    })),
    tags: item.itemTags.map((itemTag) => itemTag.tag.name),
  };
}

function normalizeTags(tags: string[]) {
  return Array.from(
    new Set(tags.map((tag) => tag.trim()).filter(Boolean).map((tag) => tag.slice(0, 60))),
  );
}

function createSearchText(data: ItemInput, tags: string[]) {
  return buildSearchText({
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
  });
}

function toItemData(data: ItemInput, tags: string[]) {
  return {
    categoryId: data.categoryId,
    name: data.name,
    brand: data.brand || null,
    series: data.series || null,
    modelNo: data.modelNo || null,
    year: data.year || null,
    description: data.description || null,
    mainImageUrl: data.mainImageUrl || null,
    imageHash: data.imageHash || null,
    purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
    purchaseLocation: data.purchaseLocation || null,
    price: data.price === null || data.price === undefined ? null : new Prisma.Decimal(data.price),
    currency: data.currency || "TWD",
    status: data.status || "全新",
    quantity: data.quantity || 1,
    isDuplicate: Boolean(data.isDuplicate),
    duplicateOfItemId: data.duplicateOfItemId || null,
    aiIdentified: Boolean(data.aiIdentified),
    aiIdentificationConfidence: data.aiIdentificationConfidence ?? null,
    aiLastCheckedAt: data.aiLastCheckedAt ? new Date(data.aiLastCheckedAt) : null,
    searchText: createSearchText(data, tags),
  };
}

export async function createItem(input: unknown) {
  const data = itemSchema.parse(input);
  const tags = normalizeTags(data.tags);

  const item = await getDb().item.create({
    data: {
      ...toItemData(data, tags),
      images: {
        create: data.images.map((image, index) => ({
          imageUrl: image.imageUrl,
          imageHash: image.imageHash || null,
          sortOrder: image.sortOrder ?? index,
        })),
      },
      itemTags: {
        create: tags.map((tagName) => ({
          tag: {
            connectOrCreate: {
              where: { name: tagName },
              create: { name: tagName },
            },
          },
        })),
      },
    },
    include: itemInclude,
  });

  return toItemView(item);
}

export async function updateItem(id: string, input: unknown) {
  const data = itemSchema.parse(input);
  const tags = normalizeTags(data.tags);
  const db = getDb();

  const item = await db.$transaction(async (tx) => {
    await tx.itemTag.deleteMany({ where: { itemId: id } });
    await tx.itemImage.deleteMany({ where: { itemId: id } });

    return tx.item.update({
      where: { id },
      data: {
        ...toItemData(data, tags),
        images: {
          create: data.images.map((image, index) => ({
            imageUrl: image.imageUrl,
            imageHash: image.imageHash || null,
            sortOrder: image.sortOrder ?? index,
          })),
        },
        itemTags: {
          create: tags.map((tagName) => ({
            tag: {
              connectOrCreate: {
                where: { name: tagName },
                create: { name: tagName },
              },
            },
          })),
        },
      },
      include: itemInclude,
    });
  });

  return toItemView(item);
}

export async function deleteItem(id: string) {
  return getDb().item.delete({ where: { id }, include: itemInclude });
}

export async function getItemById(id: string) {
  const item = await getDb().item.findUnique({
    where: { id },
    include: itemInclude,
  });
  return item ? toItemView(item) : null;
}

export async function getItemsByCategory(categoryId: string) {
  const items = await getDb().item.findMany({
    where: { categoryId },
    orderBy: { createdAt: "desc" },
    include: itemInclude,
  });
  return items.map(toItemView);
}

export async function searchItems(query?: string) {
  const normalized = normalizeText(query);
  const items = await getDb().item.findMany({
    where: normalized ? { searchText: { contains: normalized, mode: "insensitive" } } : undefined,
    orderBy: { createdAt: "desc" },
    include: itemInclude,
    take: 200,
  });
  return items.map(toItemView);
}

export async function getAllTags() {
  return getDb().tag.findMany({ orderBy: { name: "asc" } });
}
