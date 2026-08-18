"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Loader2, ShieldCheck, Trash2, Unlink } from "lucide-react";
import type { DuplicateCandidate } from "@/lib/duplicate";
import { containedImageStyle } from "../lib/imagePresentation";
import type { ItemView } from "@/lib/items";

type ReviewGroup = { newItem: ItemView; candidates: DuplicateCandidate[] };

export function DuplicateReviewGroups({ initialGroups }: { initialGroups: ReviewGroup[] }) {
  const [groups, setGroups] = useState(initialGroups);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(group: ReviewGroup, action: "separate" | "link" | "remove", existingItemId?: string) {
    if (
      action === "remove" &&
      !window.confirm(`確定「${group.newItem.name}」是誤傳照片？只會刪除這筆新收藏與它的照片。`)
    ) return;
    setBusyId(group.newItem.id);
    setError(null);
    try {
      const response = await fetch(`/api/duplicate-review/${group.newItem.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, existingItemId }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "重複確認失敗。");
      setGroups((current) => current.filter((item) => item.newItem.id !== group.newItem.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "重複確認失敗。");
    } finally {
      setBusyId(null);
    }
  }

  if (!groups.length) {
    return (
      <div className="rounded-[10px] border border-emerald-200 bg-emerald-50 p-6 text-emerald-900">
        目前沒有待確認的重複照片。
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error ? <p className="rounded-[8px] bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {groups.map((group) => (
        <section key={group.newItem.id} className="rounded-[12px] border border-amber-200 bg-amber-50/60 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-amber-800">新上傳照片</p>
              <h2 className="text-xl font-semibold text-stone-950">{group.newItem.name}</h2>
            </div>
            <button
              type="button"
              disabled={busyId === group.newItem.id}
              onClick={() => decide(group, "separate")}
              className="inline-flex items-center gap-2 rounded-[8px] border border-stone-300 bg-white px-4 py-2 text-sm text-stone-700 disabled:opacity-50"
            >
              <Unlink className="h-4 w-4" /> 不是重複，兩筆分開保留
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,2fr)]">
            <div className="rounded-[10px] border-2 border-amber-400 bg-white p-3">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[8px] bg-stone-100">
                {group.newItem.mainImageUrl ? (
                  <Image
                    src={group.newItem.mainImageUrl}
                    alt={group.newItem.name}
                    fill
                    sizes="(min-width: 1024px) 32vw, 100vw"
                    className="object-contain"
                    style={containedImageStyle}
                  />
                ) : null}
              </div>
              <Link href={`/items/${group.newItem.id}`} className="mt-3 block font-medium text-stone-950 underline-offset-2 hover:underline">
                {group.newItem.name}
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {group.candidates.map((candidate) => (
                <div key={candidate.item.id} className="rounded-[10px] border border-stone-200 bg-white p-3">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[8px] bg-stone-100">
                    {candidate.item.mainImageUrl ? (
                      <Image
                        src={candidate.item.mainImageUrl}
                        alt={candidate.item.name}
                        fill
                        sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 100vw"
                        className="object-contain"
                        style={containedImageStyle}
                      />
                    ) : null}
                  </div>
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <Link href={`/items/${candidate.item.id}`} className="font-medium text-stone-950 hover:underline">
                      {candidate.item.name}
                    </Link>
                    <span className="shrink-0 text-sm font-semibold text-amber-800">{candidate.score} 分</span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-stone-500">{candidate.reasons.join("、")}</p>
                  <button
                    type="button"
                    disabled={busyId === group.newItem.id}
                    onClick={() => decide(group, "link", candidate.item.id)}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-[8px] bg-amber-800 px-3 py-2 text-sm text-white disabled:opacity-50"
                  >
                    {busyId === group.newItem.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                    是重複持有，保留並連結
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={busyId === group.newItem.id}
            onClick={() => decide(group, "remove")}
            className="mt-4 inline-flex items-center gap-2 rounded-[8px] border border-red-200 bg-white px-4 py-2 text-sm text-red-700 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" /> 是誤傳：刪除這筆新收藏與照片
          </button>
        </section>
      ))}
    </div>
  );
}
