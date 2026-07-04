"use client";

import Image from "next/image";
import Link from "next/link";
import { SearchCheck } from "lucide-react";
import type { AiRecognitionRunView } from "@/lib/ai/runs";
import {
  getOwnedCheckVerdict,
  type OwnedCheckMatchGroup,
  type OwnedCheckMatch,
} from "@/lib/ai/ownedCheck";
import { normalizeRecognitionCandidate } from "@/lib/ai/schemas";

type CategoryOption = {
  id: string;
  name: string;
};

type AiReviewPanelProps = {
  run: AiRecognitionRunView;
  categories: CategoryOption[];
};

const verdictText = {
  already_owned: {
    title: "很可能已經收藏",
    body: "最高相似分數達 90 分以上，建議直接打開下方收藏品確認。",
    className: "border-emerald-200 bg-emerald-50 text-emerald-950",
  },
  needs_review: {
    title: "可能已經收藏，建議確認",
    body: "最高相似分數介於 70 到 89 分，可能是同一個或相近系列。",
    className: "border-amber-200 bg-amber-50 text-amber-950",
  },
  weak_match: {
    title: "只有低度相似",
    body: "最高相似分數介於 50 到 69 分，目前只能當作參考。",
    className: "border-stone-200 bg-stone-50 text-stone-800",
  },
  no_match: {
    title: "目前沒有找到相符收藏",
    body: "資料庫中沒有明顯相同的收藏品。系統仍只提供提示，不會自動新增資料。",
    className: "border-stone-200 bg-stone-50 text-stone-800",
  },
};

const reasonLabel: Record<string, string> = {
  name_similar: "名稱相似",
  same_category: "分類相同",
  same_brand: "品牌相同",
  same_series: "系列相同",
  same_model_no: "型號相同",
  image_hash_similar: "圖片非常相似",
  image_hash_close: "圖片相近",
  image_hash_partial: "圖片部分相似",
  same_year: "年份相同",
  shared_tags: "標籤相同",
  no_strong_match: "沒有強相符訊號",
};

function parseCandidates(value: unknown[]) {
  return value.flatMap((candidate) => {
    try {
      return [normalizeRecognitionCandidate(candidate)];
    } catch {
      return [];
    }
  });
}

function parseMatchGroups(value: unknown[]): OwnedCheckMatchGroup[] {
  return value.flatMap((group, fallbackIndex) => {
    if (!group || typeof group !== "object") return [];
    const record = group as {
      candidateIndex?: unknown;
      candidateName?: unknown;
      matches?: unknown;
    };

    const matches = Array.isArray(record.matches)
      ? record.matches.flatMap((match) => {
          if (!match || typeof match !== "object") return [];
          const matchRecord = match as OwnedCheckMatch;
          if (!matchRecord.item?.id || typeof matchRecord.score !== "number") return [];
          return [matchRecord];
        })
      : [];

    return [
      {
        candidateIndex:
          typeof record.candidateIndex === "number" ? record.candidateIndex : fallbackIndex,
        candidateName: typeof record.candidateName === "string" ? record.candidateName : "AI 候選",
        matches,
      },
    ];
  });
}

export function AiReviewPanel({ run }: AiReviewPanelProps) {
  const candidates = parseCandidates(run.candidates);
  const matchGroups = parseMatchGroups(run.matchedItems);
  const verdict = getOwnedCheckVerdict(matchGroups);
  const copy = verdictText[verdict.status];

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="space-y-4">
        <section className="overflow-hidden rounded-[8px] border border-stone-200 bg-white shadow-sm">
          <div className="relative aspect-[4/3] bg-stone-100">
            <Image src={run.imageUrl} alt="檢查照片" fill className="object-cover" />
          </div>
          <div className="p-5">
            <p className="text-sm text-stone-500">檢查範圍</p>
            <p className="mt-1 font-medium text-stone-950">{run.categoryName || "全部分類"}</p>
            <p className="mt-4 text-sm text-stone-500">AI 模型</p>
            <p className="mt-1 font-medium text-stone-950">{run.model}</p>
            {run.summary ? <p className="mt-4 text-sm text-stone-700">{run.summary}</p> : null}
          </div>
        </section>

        <Link
          href="/admin/ai-identify"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-stone-950 px-4 text-sm font-medium text-white"
        >
          <SearchCheck className="h-4 w-4" />
          再檢查另一張
        </Link>
      </aside>

      <section className="space-y-4">
        <div className={`rounded-[8px] border p-5 ${copy.className}`}>
          <h2 className="text-xl font-semibold">{copy.title}</h2>
          <p className="mt-2 text-sm">{copy.body}</p>
          <p className="mt-3 text-sm">最高分數：{verdict.bestScore} 分</p>
        </div>

        <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-950">AI 看到的內容</h2>
          <div className="mt-4 space-y-3">
            {candidates.length ? (
              candidates.map((candidate, index) => (
                <div key={`${candidate.name}-${index}`} className="rounded-[8px] bg-stone-50 p-4">
                  <p className="font-medium text-stone-950">{candidate.name}</p>
                  <p className="mt-1 text-sm text-stone-600">
                    {candidate.brand || "品牌未判定"} · {candidate.series || "系列未判定"} · AI 信心{" "}
                    {candidate.confidence}%
                  </p>
                  {candidate.description ? (
                    <p className="mt-2 text-sm text-stone-700">{candidate.description}</p>
                  ) : null}
                </div>
              ))
            ) : (
              <p className="text-sm text-stone-600">AI 沒有產生可用候選。</p>
            )}
          </div>
        </section>

        <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-950">可能已收藏的項目</h2>
          <div className="mt-4 space-y-5">
            {matchGroups.length ? (
              matchGroups.map((group) => (
                <div key={`${group.candidateIndex}-${group.candidateName}`} className="space-y-3">
                  <p className="text-sm font-medium text-stone-700">比對：{group.candidateName}</p>
                  {group.matches.length ? (
                    group.matches.map((match) => (
                      <Link
                        key={match.item.id}
                        href={`/items/${match.item.id}`}
                        className="flex gap-3 rounded-[8px] border border-stone-200 p-3 transition hover:bg-stone-50"
                      >
                        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[8px] bg-stone-100">
                          {match.item.mainImageUrl ? (
                            <Image
                              src={match.item.mainImageUrl}
                              alt={match.item.name || "收藏品照片"}
                              fill
                              className="object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-stone-950">{match.item.name}</p>
                          <p className="mt-1 text-sm text-stone-600">{match.score} 分</p>
                          <p className="mt-1 text-xs text-stone-500">
                            {match.reasons.map((reason) => reasonLabel[reason] || reason).join("、")}
                          </p>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <p className="rounded-[8px] bg-stone-50 p-3 text-sm text-stone-600">
                      這個候選沒有找到相符收藏。
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p className="text-sm text-stone-600">沒有找到可顯示的資料庫比對結果。</p>
            )}
          </div>
        </section>
      </section>
    </div>
  );
}
