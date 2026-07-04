import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { AiReviewPanel } from "@/components/ai-review-panel";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { getAiRecognitionRunById } from "@/lib/ai/runs";
import { requireAdminPage } from "@/lib/auth";
import { getCategories } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

type Params = Promise<{ recognitionRunId: string }>;

export default async function AdminAiReviewPage(segmentData: { params: Params }) {
  await requireAdminPage();
  if (!isDatabaseConfigured()) {
    return (
      <AdminShell>
        <DatabaseSetupNotice />
      </AdminShell>
    );
  }

  const { recognitionRunId } = await segmentData.params;
  const [run, categories] = await Promise.all([
    getAiRecognitionRunById(recognitionRunId),
    getCategories(),
  ]);

  if (!run) notFound();

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-3xl font-semibold text-stone-950">AI 已收藏比對結果</h1>
        <p className="mt-2 text-stone-600">
          這裡只顯示資料庫中可能相同的收藏品，不會新增或修改任何收藏資料。
        </p>
      </div>
      <AiReviewPanel
        run={run}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
      />
    </AdminShell>
  );
}
