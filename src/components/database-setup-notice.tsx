import Link from "next/link";
import { Database } from "lucide-react";

export function DatabaseSetupNotice({ showHomeLink = false }: { showHomeLink?: boolean }) {
  return (
    <section className="rounded-[8px] border border-amber-200 bg-amber-50 p-6 text-stone-800 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] bg-white text-amber-800">
          <Database className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold text-stone-950">尚未連接資料庫</h2>
          <p className="mt-2 leading-7 text-stone-700">
            這個網站需要 GPT Sites 提供的 D1 資料庫與 R2 圖片儲存空間。請確認
            <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-sm">.openai/hosting.json</code>
            已宣告
            <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-sm">DB</code>
            與
            <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-sm">IMAGES</code>
            binding，然後重新部署。
          </p>
          <p className="mt-4 text-sm leading-6 text-stone-600">
            本機開發可執行
            <code className="mx-1 rounded bg-white px-1.5 py-0.5">npm run db:migrate:local</code>
            建立 D1 資料表；正式環境由 Sites 套用
            <code className="mx-1 rounded bg-white px-1.5 py-0.5">drizzle/</code>
            中的 migrations。
          </p>
          {showHomeLink ? (
            <Link
              href="/admin/items/new"
              className="mt-5 inline-flex rounded-[8px] bg-stone-950 px-4 py-2 text-sm font-medium text-white"
            >
              前往新增收藏
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
