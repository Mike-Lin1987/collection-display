import { AdminShell } from "@/components/admin-shell";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { ItemForm } from "@/components/item-form";
import { requireAdminPage } from "@/lib/auth";
import { getCategories } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function NewItemPage() {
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
        <h1 className="text-3xl font-semibold text-stone-950">新增收藏</h1>
        <p className="mt-2 text-stone-600">適合手機拍照後直接上傳，儲存前可先檢查是否可能重複。</p>
      </div>
      <ItemForm categories={categories.map((category) => ({ id: category.id, name: category.name }))} />
    </AdminShell>
  );
}
