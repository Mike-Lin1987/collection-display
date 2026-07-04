import { getDb } from "./db";
import { categorySchema, type CategoryInput } from "./validation";

const categoryInclude = {
  _count: { select: { items: true } },
  items: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    select: { id: true, name: true, mainImageUrl: true, createdAt: true },
  },
};

export async function getCategories() {
  const db = getDb();
  return db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: categoryInclude,
  });
}

export async function getCategoryBySlug(slug: string) {
  const db = getDb();
  return db.category.findUnique({
    where: { slug },
    include: categoryInclude,
  });
}

export async function getCategoryById(id: string) {
  const db = getDb();
  return db.category.findUnique({
    where: { id },
    include: categoryInclude,
  });
}

export async function createCategory(input: CategoryInput) {
  const data = categorySchema.parse(input);
  return getDb().category.create({ data });
}

export async function updateCategory(id: string, input: CategoryInput) {
  const data = categorySchema.parse(input);
  return getDb().category.update({ where: { id }, data });
}

export async function deleteCategory(id: string) {
  return getDb().category.delete({ where: { id } });
}
