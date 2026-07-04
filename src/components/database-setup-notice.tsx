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
            這個網站需要 Postgres 才能讀取分類與收藏品。請在專案的
            <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-sm">.env.local</code>
            加上 Neon 或 Supabase 的
            <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-sm">DATABASE_URL</code>
            ，然後重新啟動開發伺服器。
          </p>
          <pre className="mt-4 overflow-x-auto rounded-[8px] bg-white p-4 text-sm text-stone-700">
            <code>{'DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"'}</code>
          </pre>
          <p className="mt-4 text-sm leading-6 text-stone-600">
            補上連線字串後，執行
            <code className="mx-1 rounded bg-white px-1.5 py-0.5">npm run db:migrate</code>
            建立資料表。要上傳照片或匯入照片時，還需要設定
            <code className="mx-1 rounded bg-white px-1.5 py-0.5">BLOB_READ_WRITE_TOKEN</code>
            。
          </p>
          {showHomeLink ? (
            <Link
              href="/admin/login"
              className="mt-5 inline-flex rounded-[8px] bg-stone-950 px-4 py-2 text-sm font-medium text-white"
            >
              前往管理登入
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
