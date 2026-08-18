import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { isDatabaseConfigured } from "@/lib/db";
import { containedImageStyle } from "../../../lib/imagePresentation";
import { getItemById } from "@/lib/items";
import { formatDate, formatPrice } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ itemId: string }>;

export default async function ItemDetailPage({ params }: { params: Params }) {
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

  const { itemId } = await params;
  const item = await getItemById(itemId);
  if (!item) notFound();

  return (
    <main className="min-h-screen bg-[#faf8f3]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6">
          <div className="text-sm text-stone-500">
            <Link href="/">首頁</Link> /{" "}
            <Link href={`/collections/${item.categorySlug}`}>{item.categoryName}</Link>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="space-y-4">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[8px] border border-stone-200 bg-white shadow-sm">
              {item.mainImageUrl ? (
                <Image
                  src={item.mainImageUrl}
                  alt={item.name}
                  fill
                  preload
                  sizes="(min-width: 1024px) 65vw, 100vw"
                  className="object-contain"
                  style={containedImageStyle}
                />
              ) : null}
            </div>
            {item.images.length ? (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {item.images.map((image) => (
                  <div
                    key={image.id}
                    className="relative aspect-square overflow-hidden rounded-[8px] border border-stone-200 bg-white"
                  >
                    <Image
                      src={image.imageUrl}
                      alt={item.name}
                      fill
                      sizes="(min-width: 640px) 20vw, 33vw"
                      className="object-contain"
                      style={containedImageStyle}
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <section className="rounded-[8px] border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-stone-500">{item.categoryName}</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-950">
                  {item.name}
                </h1>
              </div>
              {item.isDuplicate ? (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-sm text-amber-800">
                  重複收藏
                </span>
              ) : null}
              {item.pendingDetails ? (
                <span className="rounded-full bg-sky-100 px-3 py-1 text-sm text-sky-800">
                  待補資料
                </span>
              ) : null}
            </div>
            <p className="mt-5 leading-7 text-stone-600">{item.description || "尚未填寫備註。"}</p>
            <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
              {[
                ["品牌", item.brand || "未填寫"],
                ["系列", item.series || "未填寫"],
                ["型號", item.modelNo || "未填寫"],
                ["年份", item.year || "未填寫"],
                ["購入日期", formatDate(item.purchaseDate)],
                ["購入地點", item.purchaseLocation || "未填寫"],
                ["價格", formatPrice(item.price, item.currency)],
                ["狀態", item.status],
                ["數量", item.quantity],
              ].map(([label, value]) => (
                <div key={label} className="rounded-[8px] bg-stone-50 p-3">
                  <dt className="text-stone-500">{label}</dt>
                  <dd className="mt-1 font-medium text-stone-900">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap gap-2">
              {item.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-600">
                  {tag}
                </span>
              ))}
            </div>
            {item.isDuplicate && item.duplicateOfItem ? (
              <div className="mt-6 rounded-[8px] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                重複收藏來源：
                <Link href={`/items/${item.duplicateOfItem.id}`} className="ml-1 font-medium underline">
                  {item.duplicateOfItem.name}
                </Link>
              </div>
            ) : null}
            {item.pendingDetails ? (
              <Link
                href={`/admin/items/${item.id}/edit`}
                className="mt-6 inline-flex h-11 items-center rounded-[8px] bg-sky-700 px-4 text-sm font-medium text-white"
              >
                補資料與確認內容
              </Link>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}
