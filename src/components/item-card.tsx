import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { containedImageStyle } from "../lib/imagePresentation";
import type { ItemView } from "@/lib/items";

export function ItemCard({ item }: { item: ItemView }) {
  return (
    <Link
      href={`/items/${item.id}`}
      className="group overflow-hidden rounded-[8px] border border-stone-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:border-amber-300 hover:shadow-xl"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
        {item.mainImageUrl ? (
          <Image
            src={item.mainImageUrl}
            alt={item.name}
            fill
            sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 100vw"
            className="object-contain"
            style={containedImageStyle}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-stone-400">無照片</div>
        )}
      </div>
      <div className="space-y-3 p-4">
        <div>
          <div className="flex items-start justify-between gap-3">
            <h3 className="line-clamp-2 text-lg font-semibold leading-6 text-stone-950">
              {item.name}
            </h3>
            {item.isDuplicate ? (
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800">
                重複
              </span>
            ) : null}
            {item.pendingDetails ? (
              <span className="shrink-0 rounded-full bg-sky-100 px-2 py-1 text-xs text-sky-800">
                待補資料
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-stone-500">{item.brand || "未填品牌"}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm text-stone-600">
          <span>系列：{item.series || "未填"}</span>
          <span>年份：{item.year || "未填"}</span>
        </div>
        <div className="flex items-center gap-1 text-sm text-stone-500">
          <MapPin className="h-4 w-4" />
          <span className="truncate">{item.purchaseLocation || "購入地點未填"}</span>
        </div>
        <p className="line-clamp-2 min-h-[44px] text-sm leading-6 text-stone-600">
          {item.description || "尚未填寫簡介。"}
        </p>
        <div className="flex flex-wrap gap-2">
          {item.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="rounded-full bg-stone-100 px-2 py-1 text-xs text-stone-600">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </Link>
  );
}
