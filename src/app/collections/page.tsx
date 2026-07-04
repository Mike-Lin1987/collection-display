import Link from "next/link";
import { CollectionCard } from "@/components/collection-card";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { getCategories } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  if (!isDatabaseConfigured()) {
    return (
      <main className="min-h-screen bg-[#faf8f3]">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
          <Link href="/" className="mb-6 inline-flex text-sm text-stone-500 hover:text-stone-950">
            返回首頁
          </Link>
          <DatabaseSetupNotice />
        </div>
      </main>
    );
  }

  const categories = await getCategories();

  return (
    <main className="min-h-screen bg-[#faf8f3]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Link href="/" className="text-sm text-stone-500 hover:text-stone-950">
          首頁
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-semibold tracking-tight text-stone-950">全部分類</h1>
            <p className="mt-3 text-stone-600">依收藏主題瀏覽每一個展示空間。</p>
          </div>
          <Link
            href="/admin/categories"
            className="rounded-[8px] bg-stone-950 px-4 py-2 text-sm text-white"
          >
            管理分類
          </Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
      </div>
    </main>
  );
}
