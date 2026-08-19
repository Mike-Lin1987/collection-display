"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Camera, Images, Loader2, RotateCcw, SearchCheck } from "lucide-react";
import type { DuplicateCandidate } from "@/lib/duplicate";
import { generateImageHash } from "@/lib/imageHash";
import { normalizeImageFile } from "@/lib/imageNormalization";
import { containedImageStyle } from "../lib/imagePresentation";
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
  const controllerRef = useRef<AbortController | null>(null);
  const previewRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => () => {
    mountedRef.current = false;
    controllerRef.current?.abort();
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  function reset() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    setPreviewUrl(null);
    setResult(null);
    setError(null);
  }

  async function check(file?: File) {
    if (!file) return;
    reset();
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    try {
      const normalized = await normalizeImageFile(file);
      if (controller.signal.aborted) return;
      const localUrl = URL.createObjectURL(normalized);
      if (!mountedRef.current || controller.signal.aborted) {
        URL.revokeObjectURL(localUrl);
        return;
      }
      previewRef.current = localUrl;
      setPreviewUrl(localUrl);
      const imageHash = await generateImageHash(normalized);
      if (controller.signal.aborted) return;
      const formData = new FormData();
      formData.set("file", normalized);
      formData.set("imageHash", imageHash);
      const response = await fetch("/api/ownership-check", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      const payload = (await response.json()) as OwnershipResult & { error?: string };
      if (!response.ok) throw new Error(payload.error || "辨識失敗，請再試一次。");
      if (!mountedRef.current || controller.signal.aborted) return;
      setResult(payload);
    } catch (reason) {
      if (reason instanceof Error && reason.name === "AbortError") return;
      if (mountedRef.current && !controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "辨識失敗，請再試一次。");
      }
    } finally {
      const isCurrent = controllerRef.current === controller;
      if (isCurrent) controllerRef.current = null;
      if (mountedRef.current && isCurrent) setBusy(false);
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
        <div>
          <label className="relative flex aspect-[4/3] cursor-pointer items-center justify-center overflow-hidden rounded-[10px] border border-dashed border-stone-300 bg-stone-50 focus-within:ring-2 focus-within:ring-amber-500 focus-within:ring-offset-2">
            {previewUrl ? (
              <Image
                src={previewUrl}
                alt="本次辨識照片"
                fill
                unoptimized
                sizes="(min-width: 1024px) 260px, 100vw"
                className="object-contain"
                style={containedImageStyle}
              />
            ) : (
              <span className="flex flex-col items-center gap-2 px-4 text-center text-sm text-stone-600">
                <Camera className="h-7 w-7" />
                開啟相機拍照辨識
              </span>
            )}
            <input
              aria-label="開啟相機拍照辨識"
              type="file"
              accept="image/*,.heic,.heif"
              capture="environment"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              disabled={busy}
              onChange={(event) => check(event.target.files?.[0])}
            />
            {busy ? (
              <span className="absolute inset-0 flex items-center justify-center bg-white/85 text-sm text-stone-700">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> 正在辨識
              </span>
            ) : null}
          </label>
          <label className="mt-3 flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-stone-300 text-sm font-medium text-stone-700">
            <Images className="h-4 w-4" /> 從相簿選擇照片
            <input
              aria-label="從相簿選擇照片"
              type="file"
              accept="image/*,.heic,.heif"
              className="sr-only"
              disabled={busy}
              onChange={(event) => check(event.target.files?.[0])}
            />
          </label>
        </div>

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
