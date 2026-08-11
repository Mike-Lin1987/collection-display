import { AdminShell } from "@/components/admin-shell";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { DuplicateReviewGroups } from "@/components/duplicate-review-groups";
import { ManagementGate } from "@/components/management-gate";
import { isDatabaseConfigured } from "@/lib/db";
import { getDuplicateReviewGroups } from "@/lib/duplicate";

export const dynamic = "force-dynamic";

export default async function DuplicateReviewPage() {
  if (!isDatabaseConfigured()) {
    return <AdminShell><DatabaseSetupNotice /></AdminShell>;
  }
  const groups = await getDuplicateReviewGroups();

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-stone-950">重複照片確認</h1>
        <p className="mt-2 text-stone-600">新照片會與可能相同的既有收藏排在一起，由你決定如何處理。</p>
      </div>
      <ManagementGate>
        <DuplicateReviewGroups initialGroups={groups} />
      </ManagementGate>
    </AdminShell>
  );
}
