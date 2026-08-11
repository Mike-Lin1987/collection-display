import { AdminShell } from "@/components/admin-shell";
import { BatchCollectionIntake } from "@/components/batch-collection-intake";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { ManagementGate } from "@/components/management-gate";
import { OwnershipCheck } from "@/components/ownership-check";
import { getCategories } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function CollectionIntakePage() {
  if (!isDatabaseConfigured()) {
    return <AdminShell><DatabaseSetupNotice /></AdminShell>;
  }
  const categories = await getCategories();

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-stone-950">手機相片辨識</h1>
        <p className="mt-2 text-stone-600">批量新增會儲存收藏；擁有確認只做一次比對。</p>
      </div>
      <ManagementGate>
        <div className="space-y-6">
          <OwnershipCheck />
          <BatchCollectionIntake categories={categories.map(({ id, name }) => ({ id, name }))} />
        </div>
      </ManagementGate>
    </AdminShell>
  );
}
