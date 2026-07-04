import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { ItemForm } from "@/components/item-form";
import { requireAdminPage } from "@/lib/auth";
import { getCategories } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";
import { getItemById } from "@/lib/items";

export const dynamic = "force-dynamic";

type Params = Promise<{ itemId: string }>;

export default async function EditItemPage({ params }: { params: Params }) {
  await requireAdminPage();
  if (!isDatabaseConfigured()) {
    return (
      <AdminShell>
        <DatabaseSetupNotice />
      </AdminShell>
    );
  }

  const { itemId } = await params;
  const [categories, item] = await Promise.all([getCategories(), getItemById(itemId)]);
  if (!item) notFound();

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-stone-950">編輯收藏</h1>
        <p className="mt-2 text-stone-600">{item.name}</p>
      </div>
      <ItemForm
        item={item}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
      />
    </AdminShell>
  );
}
