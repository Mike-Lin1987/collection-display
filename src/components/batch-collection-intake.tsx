"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Images, Loader2, RefreshCcw, TriangleAlert, X } from "lucide-react";
import type { DuplicateCandidate } from "@/lib/duplicate";
import { generateImageHash } from "@/lib/imageHash";
import { normalizeImageFile } from "@/lib/imageNormalization";

type CategoryOption = { id: string; name: string };
type PhotoState = "queued" | "resizing" | "processing" | "saved" | "saved-needs-recognition" | "failed";

type BatchPhoto = {
  id: string;
  file: File;
  previewUrl: string;
  state: PhotoState;
  error?: string;
  item?: {
    id: string;
    name: string;
    mainImageUrl: string | null;
    recognitionStatus: string;
  };
  candidates?: DuplicateCandidate[];
};

const stateLabels: Record<PhotoState, string> = {
  queued: "等待處理",
  resizing: "正在縮圖",
  processing: "上傳、辨識與儲存中",
  saved: "已儲存",
  "saved-needs-recognition": "已儲存，待重新辨識",
  failed: "處理失敗",
};

export function BatchCollectionIntake({ categories }: { categories: CategoryOption[] }) {
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [photos, setPhotos] = useState<BatchPhoto[]>([]);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const photosRef = useRef<BatchPhoto[]>([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    };
  }, []);

  function updatePhoto(id: string, patch: Partial<BatchPhoto>) {
    setPhotos((current) => current.map((photo) => (photo.id === id ? { ...photo, ...patch } : photo)));
  }

  function choosePhotos(fileList: FileList | null) {
    if (!fileList?.length || running) return;
    const selected = Array.from(fileList);
    const remaining = 20 - photos.length;
    if (selected.length > remaining) {
      setMessage(`一次最多 20 張；這次只加入前 ${remaining} 張。`);
    } else {
      setMessage(null);
    }
    const additions = selected.slice(0, Math.max(0, remaining)).map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      state: "queued" as const,
    }));
    setPhotos((current) => [...current, ...additions]);
  }

  function removePhoto(id: string) {
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((photo) => photo.id !== id);
    });
  }

  async function processPhoto(photo: BatchPhoto, sequence: number) {
    updatePhoto(photo.id, { state: "resizing", error: undefined });
    try {
      const normalized = await normalizeImageFile(photo.file);
      const imageHash = await generateImageHash(normalized);
      updatePhoto(photo.id, { state: "processing" });
      const formData = new FormData();
      formData.set("file", normalized);
      formData.set("categoryId", categoryId);
      formData.set("imageHash", imageHash);
      formData.set("sequence", String(sequence));
      const controller = new AbortController();
      abortRef.current = controller;
      const response = await fetch("/api/collection-intake", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      const payload = (await response.json()) as {
        item?: BatchPhoto["item"];
        candidates?: DuplicateCandidate[];
        recognitionError?: string | null;
        error?: string;
      };
      if (!response.ok || !payload.item) throw new Error(payload.error || "收藏品儲存失敗。");
      updatePhoto(photo.id, {
        state: payload.item.recognitionStatus === "failed" ? "saved-needs-recognition" : "saved",
        item: payload.item,
        candidates: payload.candidates || [],
        error: payload.recognitionError || undefined,
      });
    } catch (reason) {
      if (reason instanceof Error && reason.name === "AbortError") return;
      updatePhoto(photo.id, {
        state: "failed",
        error: reason instanceof Error ? reason.message : "照片處理失敗。",
      });
    } finally {
      abortRef.current = null;
    }
  }

  async function startBatch() {
    if (!categoryId) {
      setMessage("請先選擇要放入的既有分類。");
      return;
    }
    setRunning(true);
    setMessage(null);
    const current = photos.filter((photo) => photo.state === "queued" || photo.state === "failed");
    for (const [index, photo] of current.entries()) {
      await processPhoto(photo, photos.indexOf(photo) + 1 || index + 1);
    }
    setRunning(false);
  }

  async function retry(photo: BatchPhoto) {
    setRunning(true);
    await processPhoto(photo, photos.indexOf(photo) + 1);
    setRunning(false);
  }

  async function retryRecognition(photo: BatchPhoto) {
    if (!photo.item) return;
    setRunning(true);
    updatePhoto(photo.id, { state: "processing", error: undefined });
    try {
      const response = await fetch(`/api/items/${photo.item.id}/recognize`, { method: "POST" });
      const payload = (await response.json()) as {
        item?: BatchPhoto["item"];
        candidates?: DuplicateCandidate[];
        error?: string;
      };
      if (!response.ok || !payload.item) throw new Error(payload.error || "重新辨識失敗。");
      updatePhoto(photo.id, {
        state: "saved",
        item: payload.item,
        candidates: payload.candidates || [],
      });
    } catch (reason) {
      updatePhoto(photo.id, {
        state: "saved-needs-recognition",
        error: reason instanceof Error ? reason.message : "重新辨識失敗。",
      });
    } finally {
      setRunning(false);
    }
  }

  const savedCount = photos.filter((photo) => photo.item).length;

  return (
    <section id="batch-intake" className="scroll-mt-6 rounded-[12px] border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
          <Images className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-stone-950">批量新增收藏</h2>
          <p className="mt-1 text-sm leading-6 text-stone-600">
            先選一個既有分類，再加入最多 20 張照片；每張照片會各自建立一個收藏品。
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="text-sm font-medium text-stone-700">
          放到哪個分類
          <select
            value={categoryId}
            disabled={running || savedCount > 0}
            onChange={(event) => setCategoryId(event.target.value)}
            className="mt-2 h-12 w-full rounded-[8px] border border-stone-300 bg-white px-3 outline-none focus:border-amber-500 disabled:bg-stone-100"
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </label>
        <label className="flex h-12 cursor-pointer items-center justify-center gap-2 self-end rounded-[8px] border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50">
          <Camera className="h-4 w-4" /> 選擇或拍攝照片
          <input
            type="file"
            accept="image/*,.heic,.heif"
            multiple
            className="sr-only"
            disabled={running || photos.length >= 20}
            onChange={(event) => {
              choosePhotos(event.target.files);
              event.currentTarget.value = "";
            }}
          />
        </label>
      </div>

      {message ? <p className="mt-4 rounded-[8px] bg-amber-50 p-3 text-sm text-amber-900">{message}</p> : null}

      {photos.length ? (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-600">已選 {photos.length}/20 張 · 已儲存 {savedCount} 張</p>
            <button
              type="button"
              onClick={startBatch}
              disabled={running || !photos.some((photo) => photo.state === "queued" || photo.state === "failed")}
              className="inline-flex h-11 items-center justify-center rounded-[8px] bg-stone-950 px-5 text-sm font-medium text-white disabled:opacity-40"
            >
              {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {running ? "逐張處理中" : "開始辨識並儲存"}
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {photos.map((photo) => (
              <article key={photo.id} className="rounded-[10px] border border-stone-200 p-3">
                <div className="flex gap-3">
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[8px] bg-stone-100">
                    <Image src={photo.previewUrl} alt={photo.item?.name || photo.file.name} fill unoptimized className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="truncate font-medium text-stone-950">{photo.item?.name || photo.file.name}</p>
                        <p className="mt-1 flex items-center gap-1 text-sm text-stone-500">
                          {photo.state === "saved" ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : null}
                          {photo.state === "failed" || photo.state === "saved-needs-recognition" ? <TriangleAlert className="h-4 w-4 text-amber-600" /> : null}
                          {photo.state === "resizing" || photo.state === "processing" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                          {stateLabels[photo.state]}
                        </p>
                      </div>
                      {!running && !photo.item ? (
                        <button type="button" onClick={() => removePhoto(photo.id)} aria-label="移除照片" className="rounded p-1 text-stone-400 hover:text-red-600">
                          <X className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                    {photo.error ? <p className="mt-2 text-sm text-amber-800">{photo.error}</p> : null}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {photo.item ? (
                        <Link href={`/items/${photo.item.id}`} className="rounded-[8px] border border-stone-300 px-3 py-1.5 text-sm text-stone-700">查看收藏</Link>
                      ) : null}
                      {photo.state === "failed" ? (
                        <button type="button" onClick={() => retry(photo)} disabled={running} className="inline-flex items-center gap-1 rounded-[8px] border border-amber-400 px-3 py-1.5 text-sm text-amber-800">
                          <RefreshCcw className="h-3.5 w-3.5" /> 重試這張
                        </button>
                      ) : null}
                      {photo.state === "saved-needs-recognition" ? (
                        <button type="button" onClick={() => retryRecognition(photo)} disabled={running} className="inline-flex items-center gap-1 rounded-[8px] border border-amber-400 px-3 py-1.5 text-sm text-amber-800">
                          <RefreshCcw className="h-3.5 w-3.5" /> 只重新辨識
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
                {photo.candidates?.length ? (
                  <div className="mt-3 rounded-[8px] bg-amber-50 p-3 text-sm text-amber-900">
                    找到 {photo.candidates.length} 個可能重複項目；請到「重複確認」頁一起比較。
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-5 rounded-[8px] border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm text-stone-500">
          尚未選擇照片。
        </div>
      )}
    </section>
  );
}
