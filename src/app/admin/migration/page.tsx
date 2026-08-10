import { AdminShell } from "@/components/admin-shell";
import { MigrationImporter } from "@/components/migration-importer";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MigrationPage() {
  await requireAdminPage("/admin/migration");

  return (
    <AdminShell>
      <div className="mb-6">
        <p className="text-sm font-medium text-amber-700">一次性搬移工具</p>
        <h1 className="mt-2 text-3xl font-semibold text-stone-950">匯入既有收藏</h1>
        <p className="mt-2 max-w-2xl leading-7 text-stone-600">
          搬移會保留分類、收藏資料、研究簡介、標籤與圖片。相同備份可安全重新執行。
        </p>
      </div>
      <MigrationImporter />
    </AdminShell>
  );
}
