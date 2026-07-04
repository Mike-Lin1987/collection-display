import { AdminShell } from "@/components/admin-shell";
import { CategoryManager } from "@/components/category-manager";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { requireAdminPage } from "@/lib/auth";
import { getCategories } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  await requireAdminPage();
  if (!isDatabaseConfigured()) {
    return (
      <AdminShell>
        <DatabaseSetupNotice />
      </AdminShell>
    );
  }

  const categories = await getCategories();

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-stone-950">分類管理</h1>
        <p className="mt-2 text-stone-600">新增、編輯或刪除收藏分類。</p>
      </div>
      <CategoryManager
        categories={categories.map((category) => ({
          id: category.id,
          slug: category.slug,
          name: category.name,
          description: category.description,
          coverImageUrl: category.coverImageUrl,
          sortOrder: category.sortOrder,
          _count: category._count,
        }))}
      />
    </AdminShell>
  );
}
