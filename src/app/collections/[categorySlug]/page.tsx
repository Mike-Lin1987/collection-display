import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { ItemGallery } from "@/components/item-gallery";
import { getCategoryBySlug } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";
import { getItemsByCategory } from "@/lib/items";

export const dynamic = "force-dynamic";

type Params = Promise<{ categorySlug: string }>;

export default async function CategoryPage({ params }: { params: Params }) {
  if (!isDatabaseConfigured()) {
    return (
      <main className="min-h-screen bg-[#faf8f3]">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
          <Link href="/collections" className="mb-6 inline-flex text-sm text-stone-500 hover:text-stone-950">
            返回全部分類
          </Link>
          <DatabaseSetupNotice />
        </div>
      </main>
    );
  }

  const { categorySlug } = await params;
  const category = await getCategoryBySlug(categorySlug);
  if (!category) notFound();
  const items = await getItemsByCategory(category.id);

  return (
    <main className="min-h-screen bg-[#faf8f3]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex gap-2 text-sm text-stone-500">
              <Link href="/">首頁</Link>
              <span>/</span>
              <Link href="/collections">全部分類</Link>
            </div>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-stone-950">
              {category.name}
            </h1>
            <p className="mt-3 max-w-2xl text-stone-600">
              {category.description || `${category._count.items} 件收藏品`}
            </p>
          </div>
          <Link
            href="/admin/items/new"
            className="inline-flex items-center gap-2 rounded-[8px] bg-stone-950 px-4 py-2 text-sm text-white"
          >
            <Plus className="h-4 w-4" />
            新增收藏
          </Link>
        </div>
        <div className="mt-8">
          <ItemGallery items={items} />
        </div>
      </div>
    </main>
  );
}
