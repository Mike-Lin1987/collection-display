"use client";

import Image from "next/image";
import type { DuplicateCandidate } from "@/lib/duplicate";
import { containedImageStyle } from "../lib/imagePresentation";

type DuplicateCandidatesProps = {
  candidates: DuplicateCandidate[];
  selectedItemId?: string;
  onSelect?: (itemId: string, decision: "same" | "new" | "duplicate-record") => void;
};

export function DuplicateCandidates({
  candidates,
  selectedItemId,
  onSelect,
}: DuplicateCandidatesProps) {
  if (!candidates.length) {
    return (
      <div className="rounded-[8px] border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        目前沒有找到明顯相似的收藏品。
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {candidates.map((candidate) => (
        <div
          key={candidate.item.id}
          className={`rounded-[8px] border bg-white p-3 ${
            selectedItemId === candidate.item.id ? "border-amber-500" : "border-stone-200"
          }`}
        >
          <div className="flex gap-3">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[8px] bg-stone-100">
              {candidate.item.mainImageUrl ? (
                <Image
                  src={candidate.item.mainImageUrl}
                  alt={candidate.item.name}
                  fill
                  sizes="80px"
                  className="object-contain"
                  style={containedImageStyle}
                />
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-stone-950">{candidate.item.name}</p>
                  <p className="text-sm text-stone-500">{candidate.item.brand || "未填品牌"}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-semibold text-amber-700">{candidate.score} 分</p>
                  <p className="text-xs text-stone-500">{candidate.level}</p>
                </div>
              </div>
              <p className="mt-2 text-sm text-stone-600">{candidate.reasons.join("、")}</p>
              {onSelect ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onSelect(candidate.item.id, "same")}
                    className="rounded-[8px] bg-emerald-700 px-3 py-2 text-sm text-white"
                  >
                    這是同一個
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelect(candidate.item.id, "new")}
                    className="rounded-[8px] border border-stone-300 px-3 py-2 text-sm text-stone-700"
                  >
                    不是同一個，繼續新增
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelect(candidate.item.id, "duplicate-record")}
                    className="rounded-[8px] border border-amber-400 px-3 py-2 text-sm text-amber-800"
                  >
                    這是重複收藏，但我要記錄
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
