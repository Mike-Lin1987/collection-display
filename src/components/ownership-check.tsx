"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Camera, Loader2, RotateCcw, SearchCheck } from "lucide-react";
import type { DuplicateCandidate } from "@/lib/duplicate";
import { generateImageHash } from "@/lib/imageHash";
import { normalizeImageFile } from "@/lib/imageNormalization";
import type { RecognitionResult } from "@/lib/recognition";
import { DuplicateCandidates } from "./duplicate-candidates";

type OwnershipResult = {
  recognition: RecognitionResult;
  candidates: DuplicateCandidate[];
  conclusion: string;
};

export function OwnershipCheck() {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<OwnershipResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function reset() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setResult(null);
    setError(null);
  }

  async function check(file?: File) {
    if (!file) return;
    reset();
    setBusy(true);
    try {
      const normalized = await normalizeImageFile(file);
      const localUrl = URL.createObjectURL(normalized);
      setPreviewUrl(localUrl);
      const imageHash = await generateImageHash(normalized);
      const formData = new FormData();
      formData.set("file", normalized);
      formData.set("imageHash", imageHash);
      const response = await fetch("/api/ownership-check", { method: "POST", body: formData });
      const payload = (await response.json()) as OwnershipResult & { error?: string };
      if (!response.ok) throw new Error(payload.error || "辨識失敗，請再試一次。");
      setResult(payload);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "辨識失敗，請再試一次。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="ownership-check" className="scroll-mt-6 rounded-[12px] border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
          <SearchCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-stone-950">辨識是否已經擁有</h2>
          <p className="mt-1 text-sm leading-6 text-stone-600">
            拍一張照片，只做這次比對；不會儲存照片、結果或新增收藏品。
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <label className="relative flex aspect-[4/3] cursor-pointer items-center justify-center overflow-hidden rounded-[10px] border border-dashed border-stone-300 bg-stone-50">
          {previewUrl ? (
            <Image src={previewUrl} alt="本次辨識照片" fill unoptimized className="object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-2 px-4 text-center text-sm text-stone-600">
              <Camera className="h-7 w-7" />
              拍照辨識
            </span>
          )}
          <input
            type="file"
            accept="image/*,.heic,.heif"
            capture="environment"
            className="sr-only"
            disabled={busy}
            onChange={(event) => check(event.target.files?.[0])}
          />
          {busy ? (
            <span className="absolute inset-0 flex items-center justify-center bg-white/85 text-sm text-stone-700">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" /> 正在辨識
            </span>
          ) : null}
        </label>

        <div>
          {error ? (
            <div className="rounded-[8px] border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          ) : null}
          {result ? (
            <div className="space-y-4">
              <div className={`rounded-[8px] p-4 ${result.candidates[0]?.score >= 70 ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>
                <p className="text-lg font-semibold">{result.conclusion}</p>
                <p className="mt-1 text-sm">
                  AI 辨識：{result.recognition.name}
                  {result.recognition.brand ? ` · ${result.recognition.brand}` : ""}
                </p>
              </div>
              <DuplicateCandidates candidates={result.candidates} />
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-2 rounded-[8px] border border-stone-300 px-4 py-2 text-sm text-stone-700"
              >
                <RotateCcw className="h-4 w-4" /> 關閉結果並重新拍照
              </button>
            </div>
          ) : !error ? (
            <div className="rounded-[8px] bg-stone-50 p-4 text-sm leading-6 text-stone-600">
              拍照後會顯示最多 3 個可能相同的既有收藏，並說明相似原因。
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
