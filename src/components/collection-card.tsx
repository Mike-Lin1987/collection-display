import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { containedImageStyle } from "../lib/imagePresentation";

type CollectionCardProps = {
  slug: string;
  name: string;
  description?: string | null;
  coverImageUrl?: string | null;
  count: number;
  latest?: {
    id: string;
    name: string;
    mainImageUrl?: string | null;
  } | null;
};

export function CollectionCard({
  slug,
  name,
  description,
  coverImageUrl,
  count,
  latest,
}: CollectionCardProps) {
  const imageUrl = coverImageUrl || latest?.mainImageUrl;

  return (
    <Link
      href={`/collections/${slug}`}
      className="group overflow-hidden rounded-[8px] border border-stone-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:border-amber-300 hover:shadow-xl"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-stone-100 to-amber-50">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-contain"
            style={containedImageStyle}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-5xl text-stone-300">收藏</div>
        )}
      </div>
      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-stone-950">{name}</h2>
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-stone-500">
              {description || "私人收藏展示分類"}
            </p>
          </div>
          <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-amber-700 transition group-hover:translate-x-1" />
        </div>
        <div className="flex items-center justify-between border-t border-stone-100 pt-4 text-sm">
          <span className="text-stone-500">{count} 件收藏</span>
          <span className="max-w-[60%] truncate text-stone-700">
            最新：{latest?.name || "尚未新增"}
          </span>
        </div>
      </div>
    </Link>
  );
}
