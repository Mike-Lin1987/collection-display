import { AdminShell } from "@/components/admin-shell";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { SettingsForm } from "@/components/settings-form";
import { requireAdminPage } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdminPage();
  if (!isDatabaseConfigured()) {
    return (
      <AdminShell>
        <DatabaseSetupNotice />
      </AdminShell>
    );
  }

  const settings = await getSettings();

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-stone-950">設定</h1>
        <p className="mt-2 text-stone-600">管理常用標籤、品牌與收藏狀態。</p>
      </div>
      <SettingsForm settings={settings} />
    </AdminShell>
  );
}
