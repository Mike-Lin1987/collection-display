import Link from "next/link";
import { Camera, Images, LockKeyhole, Search } from "lucide-react";
import { CollectionCard } from "@/components/collection-card";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { getCategories } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (!isDatabaseConfigured()) {
    return (
      <main className="min-h-screen bg-[#faf8f3]">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <h1 className="mb-6 text-4xl font-semibold tracking-tight text-stone-950">
            個人收藏博物館
          </h1>
          <DatabaseSetupNotice showHomeLink />
        </div>
      </main>
    );
  }

  const categories = await getCategories();

  return (
    <main className="min-h-screen bg-[#faf8f3]">
      <header className="border-b border-stone-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="text-lg font-semibold text-stone-950">
            我的收藏博物館
          </Link>
          <nav className="flex items-center gap-2">
            <Link
              href="/collections"
              className="rounded-[8px] px-3 py-2 text-sm text-stone-700 hover:bg-stone-100"
            >
              全部分類
            </Link>
            <Link
              href="/admin/items/new"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-stone-600 hover:bg-stone-100"
              title="收藏管理"
              aria-label="收藏管理"
            >
              <LockKeyhole className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-stone-950 sm:text-6xl">
              我的收藏博物館
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-stone-600">
              把寶可夢娃娃、多美小汽車、星巴克杯與旅行紀念品整理成可以瀏覽、搜尋與管理的私人展覽。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/admin/intake#ownership-check"
                className="inline-flex h-12 items-center gap-2 rounded-[8px] bg-stone-950 px-5 font-medium text-white"
              >
                <Camera className="h-4 w-4" /> 辨識是否已經擁有
              </Link>
              <Link
                href="/admin/intake#batch-intake"
                className="inline-flex h-12 items-center gap-2 rounded-[8px] border border-stone-300 bg-white px-5 font-medium text-stone-800"
              >
                <Images className="h-4 w-4" /> 批量上傳照片
              </Link>
            </div>
          </div>
          <div className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3 text-stone-600">
              <Search className="h-5 w-5" />
              <span className="text-sm">已建立 {categories.length} 個收藏分類</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-[8px] bg-stone-50 p-4">
                <p className="text-stone-500">總收藏</p>
                <p className="mt-2 text-2xl font-semibold text-stone-950">
                  {categories.reduce((sum, category) => sum + category._count.items, 0)}
                </p>
              </div>
              <div className="rounded-[8px] bg-amber-50 p-4">
                <p className="text-amber-800">最新分類</p>
                <p className="mt-2 truncate text-lg font-semibold text-stone-950">
                  {categories[0]?.name || "尚未建立"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => (
            <CollectionCard
              key={category.id}
              slug={category.slug}
              name={category.name}
              description={category.description}
              coverImageUrl={category.coverImageUrl}
              count={category._count.items}
              latest={category.items[0]}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
