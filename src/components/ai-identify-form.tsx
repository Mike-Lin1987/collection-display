"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Camera, Loader2, SearchCheck } from "lucide-react";
import { generateImageHash } from "@/lib/imageHash";

type CategoryOption = {
  id: string;
  name: string;
};

type AiIdentifyFormProps = {
  categories: CategoryOption[];
  openAiConfigured: boolean;
  openAiMessage: string | null;
};

async function uploadFile(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/upload", { method: "POST", body: formData });
  const result = (await response.json()) as { url?: string; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error || "照片上傳失敗。");
  return result.url;
}

export function AiIdentifyForm({
  categories,
  openAiConfigured,
  openAiMessage,
}: AiIdentifyFormProps) {
  const router = useRouter();
  const [imageUrl, setImageUrl] = useState("");
  const [imageHash, setImageHash] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [userHint, setUserHint] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(openAiConfigured ? null : openAiMessage);

  async function onFile(file?: File) {
    if (!file) return;
    setBusy("upload");
    setMessage(null);
    try {
      const [hash, url] = await Promise.all([generateImageHash(file), uploadFile(file)]);
      setImageHash(hash);
      setImageUrl(url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "照片上傳失敗。");
    } finally {
      setBusy(null);
    }
  }

  async function checkOwned(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("identify");
    setMessage(null);
    try {
      const response = await fetch("/api/ai/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl,
          imageHash,
          categoryId,
          userHint,
        }),
      });
      const result = (await response.json()) as {
        run?: { id: string };
        error?: string;
        code?: string;
      };
      if (!response.ok || !result.run) {
        throw new Error(
          result.code === "OPENAI_NOT_CONFIGURED"
            ? "尚未設定 OPENAI_API_KEY。設定完成後再回來檢查。"
            : result.error || "檢查失敗。",
        );
      }
      router.push(`/admin/ai-review/${result.run.id}`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "檢查失敗。");
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={checkOwned} className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
        <label className="group relative flex aspect-[4/3] cursor-pointer items-center justify-center overflow-hidden rounded-[8px] border border-dashed border-stone-300 bg-stone-50">
          {imageUrl ? (
            <Image src={imageUrl} alt="待檢查照片" fill className="object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-sm text-stone-500">
              <Camera className="h-7 w-7" />
              上傳要確認的收藏照片
            </span>
          )}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => onFile(event.target.files?.[0])}
          />
        </label>

        <label className="mt-4 block space-y-2">
          <span className="text-sm font-medium text-stone-700">已上傳圖片 URL</span>
          <input
            value={imageUrl}
            onChange={(event) => {
              setImageUrl(event.target.value);
              setImageHash("");
            }}
            placeholder="https://...public.blob.vercel-storage.com/..."
            className="h-11 w-full rounded-[8px] border border-stone-200 px-3 text-sm outline-none focus:border-amber-500"
          />
        </label>
      </section>

      <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-stone-950">
          <SearchCheck className="h-5 w-5 text-amber-700" />
          <h2 className="text-lg font-semibold">檢查是否已收藏</h2>
        </div>
        <p className="mt-2 text-sm text-stone-600">
          AI 只會讀取照片特徵，再和目前資料庫中的收藏品比對。系統不會建立新收藏，也不會覆蓋資料。
        </p>

        {!openAiConfigured ? (
          <div className="mt-4 rounded-[8px] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            尚未設定 OpenAI API key。請先加入 OPENAI_API_KEY 後再執行檢查。
          </div>
        ) : null}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-sm font-medium text-stone-700">限定分類</span>
            <select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="h-11 w-full rounded-[8px] border border-stone-200 px-3 text-sm outline-none focus:border-amber-500"
            >
              <option value="">全部分類</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 sm:col-span-2">
            <span className="text-sm font-medium text-stone-700">補充提示</span>
            <textarea
              value={userHint}
              onChange={(event) => setUserHint(event.target.value)}
              rows={4}
              placeholder="例如：這張是寶可夢娃娃，想確認資料庫是否已經有同一隻。"
              className="w-full rounded-[8px] border border-stone-200 px-3 py-3 text-sm outline-none focus:border-amber-500"
            />
          </label>
        </div>

        {message ? <p className="mt-4 text-sm text-red-600">{message}</p> : null}

        <button
          type="submit"
          disabled={busy !== null || !imageUrl || !openAiConfigured}
          className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[8px] bg-stone-950 px-4 font-medium text-white disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <SearchCheck className="h-4 w-4" />}
          {busy === "upload" ? "上傳中" : "檢查是否已有"}
        </button>
      </section>
    </form>
  );
}
