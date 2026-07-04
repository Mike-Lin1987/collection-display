import { AdminShell } from "@/components/admin-shell";
import { AiIdentifyForm } from "@/components/ai-identify-form";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { getOpenAIConfigStatus } from "@/lib/ai/openai";
import { requireAdminPage } from "@/lib/auth";
import { getCategories } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminAiIdentifyPage() {
  await requireAdminPage();
  if (!isDatabaseConfigured()) {
    return (
      <AdminShell>
        <DatabaseSetupNotice />
      </AdminShell>
    );
  }

  const [categories, openAiStatus] = await Promise.all([getCategories(), getOpenAIConfigStatus()]);

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-stone-950">AI 已收藏檢查</h1>
        <p className="mt-2 text-stone-600">
          上傳照片後，AI 會讀取照片特徵並和資料庫比對，只回答是否可能已經收藏。
        </p>
      </div>
      <AiIdentifyForm
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
        openAiConfigured={openAiStatus.configured}
        openAiMessage={openAiStatus.message}
      />
    </AdminShell>
  );
}
