"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react";
import type { DuplicateCandidate } from "@/lib/duplicate";
import { generateImageHash } from "@/lib/imageHash";
import { normalizeImageFile } from "@/lib/imageNormalization";
import { containedImageStyle } from "../lib/imagePresentation";
import type { ItemView } from "@/lib/items";
import { DuplicateCandidates } from "./duplicate-candidates";

type CategoryOption = {
  id: string;
  name: string;
};

type ItemImageInput = {
  imageUrl: string;
  imageHash?: string | null;
  sortOrder: number;
  previewUrl?: string;
};

type ItemFormProps = {
  categories: CategoryOption[];
  item?: ItemView | null;
};

const inputClass =
  "h-11 w-full rounded-[8px] border border-stone-200 bg-white px-3 text-sm outline-none transition focus:border-amber-500";
const labelClass = "text-sm font-medium text-stone-700";

async function uploadFile(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });
  const result = (await response.json()) as { url?: string; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error || "圖片上傳失敗");
  return result.url;
}

export function ItemForm({ categories, item }: ItemFormProps) {
  const router = useRouter();
  const [categoryId, setCategoryId] = useState(item?.categoryId || categories[0]?.id || "");
  const [name, setName] = useState(item?.name || "");
  const [brand, setBrand] = useState(item?.brand || "");
  const [series, setSeries] = useState(item?.series || "");
  const [modelNo, setModelNo] = useState(item?.modelNo || "");
  const [year, setYear] = useState(item?.year?.toString() || "");
  const [description, setDescription] = useState(item?.description || "");
  const [mainImageUrl, setMainImageUrl] = useState(item?.mainImageUrl || "");
  const [mainPreviewUrl, setMainPreviewUrl] = useState("");
  const [imageHash, setImageHash] = useState(item?.imageHash || "");
  const [purchaseDate, setPurchaseDate] = useState(item?.purchaseDate?.slice(0, 10) || "");
  const [purchaseLocation, setPurchaseLocation] = useState(item?.purchaseLocation || "");
  const [price, setPrice] = useState(item?.price || "");
  const [currency, setCurrency] = useState(item?.currency || "TWD");
  const [status, setStatus] = useState(item?.status || "全新");
  const [quantity, setQuantity] = useState(item?.quantity?.toString() || "1");
  const [tagsText, setTagsText] = useState(item?.tags.join(", ") || "");
  const [images, setImages] = useState<ItemImageInput[]>(
    item?.images.map((image) => ({
      imageUrl: image.imageUrl,
      imageHash: image.imageHash,
      sortOrder: image.sortOrder,
    })) || [],
  );
  const [duplicateCandidates, setDuplicateCandidates] = useState<DuplicateCandidate[]>([]);
  const [duplicateOfItemId, setDuplicateOfItemId] = useState(item?.duplicateOfItemId || "");
  const [duplicateDecision, setDuplicateDecision] = useState<"new" | "same" | "duplicate-record">(
    item?.isDuplicate ? "duplicate-record" : "new",
  );
  const [pendingDetails, setPendingDetails] = useState(item?.pendingDetails ?? false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const previewUrlsRef = useRef<{ main: string; gallery: string[] }>({ main: "", gallery: [] });

  useEffect(() => {
    previewUrlsRef.current = {
      main: mainPreviewUrl,
      gallery: images.flatMap((image) => (image.previewUrl ? [image.previewUrl] : [])),
    };
  }, [images, mainPreviewUrl]);

  useEffect(() => {
    return () => {
      if (previewUrlsRef.current.main) URL.revokeObjectURL(previewUrlsRef.current.main);
      previewUrlsRef.current.gallery.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const tags = useMemo(
    () =>
      tagsText
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    [tagsText],
  );

  async function handleMainFile(file?: File) {
    if (!file) return;
    setBusy("upload-main");
    setMessage(null);
    try {
      const normalized = await normalizeImageFile(file);
      const hash = await generateImageHash(normalized);
      const url = await uploadFile(normalized);
      const nextPreviewUrl = URL.createObjectURL(normalized);
      if (mainPreviewUrl) URL.revokeObjectURL(mainPreviewUrl);
      setMainPreviewUrl(nextPreviewUrl);
      setImageHash(hash);
      setMainImageUrl(url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "圖片處理失敗");
    } finally {
      setBusy(null);
    }
  }

  async function handleGalleryFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    setBusy("upload-gallery");
    setMessage(null);
    try {
      const uploaded: ItemImageInput[] = [];
      for (const file of Array.from(fileList)) {
        const normalized = await normalizeImageFile(file);
        const hash = await generateImageHash(normalized);
        const url = await uploadFile(normalized);
        const previewUrl = URL.createObjectURL(normalized);
        uploaded.push({
          imageUrl: url,
          imageHash: hash,
          sortOrder: images.length + uploaded.length,
          previewUrl,
        });
      }
      setImages((current) => [...current, ...uploaded]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "附圖上傳失敗");
    } finally {
      setBusy(null);
    }
  }

  function payload(pendingOverride = pendingDetails) {
    return {
      categoryId,
      name,
      brand,
      series,
      modelNo,
      year: year ? Number(year) : null,
      description,
      mainImageUrl,
      imageHash,
      purchaseDate,
      purchaseLocation,
      price: price || null,
      currency,
      status,
      quantity: Number(quantity || 1),
      tags,
      images: images.map(({ imageUrl, imageHash, sortOrder }) => ({
        imageUrl,
        imageHash,
        sortOrder,
      })),
      isDuplicate: duplicateDecision === "duplicate-record",
      duplicateOfItemId: duplicateDecision === "duplicate-record" ? duplicateOfItemId : "",
      pendingDetails: pendingOverride,
      recognitionStatus: item?.recognitionStatus || "not_requested",
      recognitionConfidence: item?.recognitionConfidence ?? null,
      duplicateReviewStatus: item?.duplicateReviewStatus || "not_required",
    };
  }

  async function checkDuplicates() {
    setBusy("duplicate");
    setMessage(null);
    try {
      const response = await fetch("/api/duplicate-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputName: name,
          categoryId,
          brand,
          series,
          modelNo,
          year: year ? Number(year) : null,
          imageHash,
          uploadedImageUrl: mainImageUrl,
          tags,
        }),
      });
      const result = (await response.json()) as {
        candidates?: DuplicateCandidate[];
        error?: string;
      };
      if (!response.ok) throw new Error(result.error || "重複檢查失敗");
      setDuplicateCandidates(result.candidates || []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "重複檢查失敗");
    } finally {
      setBusy(null);
    }
  }

  async function saveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("save");
    setMessage(null);
    try {
      const response = await fetch(item ? `/api/items/${item.id}` : "/api/items", {
        method: item ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload()),
      });
      const result = (await response.json()) as { item?: ItemView; error?: string };
      if (!response.ok || !result.item) throw new Error(result.error || "儲存失敗");
      router.push(`/items/${result.item.id}`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "儲存失敗");
    } finally {
      setBusy(null);
    }
  }

  async function deleteCurrentItem() {
    if (!item || !window.confirm(`確定要刪除「${item.name}」嗎？這個動作無法復原。`)) return;
    setBusy("delete");
    setMessage(null);
    try {
      const response = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || "刪除收藏品失敗。");
      router.push(`/collections/${item.categorySlug}`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "刪除收藏品失敗。");
    } finally {
      setBusy(null);
    }
  }

  async function completeDetails() {
    if (!item) return;
    setBusy("complete");
    setMessage(null);
    try {
      const response = await fetch(`/api/items/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload(false)),
      });
      const result = (await response.json()) as { item?: ItemView; error?: string };
      if (!response.ok || !result.item) throw new Error(result.error || "完成補資料失敗。");
      setPendingDetails(false);
      router.push(`/items/${item.id}`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "完成補資料失敗。");
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={saveItem} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        {pendingDetails ? (
          <section className="rounded-[8px] border border-amber-300 bg-amber-50 p-5">
            <h2 className="font-semibold text-amber-950">待補資料收藏品</h2>
            <p className="mt-1 text-sm leading-6 text-amber-900">
              請檢查 AI 辨識內容並補上購買資料；確認完成後按下「完成補資料」。
            </p>
          </section>
        ) : null}
        <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-950">1. 上傳照片</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-[240px_1fr]">
            <label className="group relative flex aspect-[4/3] cursor-pointer items-center justify-center overflow-hidden rounded-[8px] border border-dashed border-stone-300 bg-stone-50">
              {mainPreviewUrl || mainImageUrl ? (
                <Image
                  src={mainPreviewUrl || mainImageUrl}
                  alt={name || "主照片"}
                  fill
                  unoptimized={Boolean(mainPreviewUrl)}
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-contain"
                  style={containedImageStyle}
                />
              ) : (
                <span className="flex flex-col items-center gap-2 text-sm text-stone-500">
                  <Camera className="h-7 w-7" />
                  選擇主照片
                </span>
              )}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => handleMainFile(event.target.files?.[0])}
              />
            </label>
            <div>
              <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-[8px] border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-500">
                <Plus className="mb-2 h-6 w-6" />
                新增多張附圖
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(event) => handleGalleryFiles(event.target.files)}
                />
              </label>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {images.map((image, index) => (
                  <div
                    key={`${image.imageUrl}-${index}`}
                    className="group relative aspect-square overflow-hidden rounded-[8px] bg-stone-100"
                  >
                    <Image
                      src={image.previewUrl || image.imageUrl}
                      alt={`附圖 ${index + 1}`}
                      fill
                      unoptimized={Boolean(image.previewUrl)}
                      sizes="(min-width: 640px) 25vw, 50vw"
                      className="object-contain"
                      style={containedImageStyle}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setImages((current) => {
                          const removed = current[index];
                          if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
                          return current.filter((_, i) => i !== index);
                        })
                      }
                      className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-stone-700 opacity-0 transition group-hover:opacity-100"
                      aria-label="刪除附圖"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-950">2. 基本資料</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className={labelClass}>分類</span>
              <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className={inputClass}>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-2">
              <span className={labelClass}>名稱</span>
              <input value={name} onChange={(event) => setName(event.target.value)} required className={inputClass} />
            </label>
            <label className="space-y-2">
              <span className={labelClass}>品牌</span>
              <input value={brand} onChange={(event) => setBrand(event.target.value)} className={inputClass} />
            </label>
            <label className="space-y-2">
              <span className={labelClass}>系列</span>
              <input value={series} onChange={(event) => setSeries(event.target.value)} className={inputClass} />
            </label>
            <label className="space-y-2">
              <span className={labelClass}>型號 / 商品碼</span>
              <input value={modelNo} onChange={(event) => setModelNo(event.target.value)} className={inputClass} />
            </label>
            <label className="space-y-2">
              <span className={labelClass}>年份</span>
              <input type="number" value={year} onChange={(event) => setYear(event.target.value)} className={inputClass} />
            </label>
          </div>
          <label className="mt-4 block space-y-2">
            <span className={labelClass}>簡介</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
              className="w-full rounded-[8px] border border-stone-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-amber-500"
            />
          </label>
        </section>

        <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-950">3. 購入與標籤</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className={labelClass}>購入日期</span>
              <input type="date" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} className={inputClass} />
            </label>
            <label className="space-y-2">
              <span className={labelClass}>購入地點</span>
              <input value={purchaseLocation} onChange={(event) => setPurchaseLocation(event.target.value)} className={inputClass} />
            </label>
            <label className="space-y-2">
              <span className={labelClass}>價格</span>
              <input type="number" min="0" step="any" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} className={inputClass} />
            </label>
            <label className="space-y-2">
              <span className={labelClass}>幣別</span>
              <input value={currency} onChange={(event) => setCurrency(event.target.value)} className={inputClass} />
            </label>
            <label className="space-y-2">
              <span className={labelClass}>狀態</span>
              <input value={status} onChange={(event) => setStatus(event.target.value)} className={inputClass} />
            </label>
            <label className="space-y-2">
              <span className={labelClass}>數量</span>
              <input type="number" min={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} className={inputClass} />
            </label>
          </div>
          <label className="mt-4 block space-y-2">
            <span className={labelClass}>標籤（用逗號分隔）</span>
            <input value={tagsText} onChange={(event) => setTagsText(event.target.value)} className={inputClass} />
          </label>
        </section>
      </div>

      <aside className="space-y-4">
        <div className="sticky top-6 rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-950">4. 重複檢查</h2>
          <button
            type="button"
            onClick={checkDuplicates}
            disabled={busy !== null || !name}
            className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-stone-950 px-4 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy === "duplicate" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            執行重複檢查
          </button>
          <div className="mt-4">
            <DuplicateCandidates
              candidates={duplicateCandidates}
              selectedItemId={duplicateOfItemId}
              onSelect={(itemId, decision) => {
                setDuplicateOfItemId(decision === "new" ? "" : itemId);
                setDuplicateDecision(decision);
              }}
            />
          </div>
          {message ? <p className="mt-4 text-sm text-red-600">{message}</p> : null}
          <button
            type="submit"
            disabled={busy !== null || !categoryId || !name}
            className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[8px] bg-amber-800 px-4 font-medium text-white disabled:opacity-50"
          >
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            儲存收藏
          </button>
          {item && pendingDetails ? (
            <button
              type="button"
              onClick={completeDetails}
              disabled={busy !== null || !categoryId || !name}
              className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[8px] border border-emerald-300 bg-emerald-50 px-4 text-sm font-medium text-emerald-800 disabled:opacity-50"
            >
              {busy === "complete" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              完成補資料
            </button>
          ) : null}
          {item ? (
            <button
              type="button"
              onClick={deleteCurrentItem}
              disabled={busy !== null}
              className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[8px] border border-red-200 bg-white px-4 text-sm font-medium text-red-700 disabled:opacity-50"
            >
              {busy === "delete" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              刪除收藏品
            </button>
          ) : null}
        </div>
      </aside>
    </form>
  );
}
