import { AdminShell } from "@/components/admin-shell";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { ItemCard } from "@/components/item-card";
import { isDatabaseConfigured } from "@/lib/db";
import { getPendingItems } from "@/lib/items";

export const dynamic = "force-dynamic";

export default async function PendingDetailsPage() {
  if (!isDatabaseConfigured()) {
    return <AdminShell><DatabaseSetupNotice /></AdminShell>;
  }
  const items = await getPendingItems();

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-stone-950">待補資料</h1>
        <p className="mt-2 text-stone-600">共 {items.length} 件，完成確認後可從編輯頁標記完成。</p>
      </div>
      {items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => <ItemCard key={item.id} item={item} />)}
        </div>
      ) : (
        <div className="rounded-[8px] border border-stone-200 bg-white p-8 text-center text-stone-500">
          目前沒有待補資料的收藏品。
        </div>
      )}
    </AdminShell>
  );
}
