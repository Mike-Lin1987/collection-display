"use client";

import { useState } from "react";
import { CheckCircle2, FileArchive, Loader2, Upload } from "lucide-react";

type Asset = {
  imageKey: string;
  file: string;
  contentType: string;
  size: number;
  sha256: string;
};

type Manifest = {
  version: number;
  expected: Record<string, number>;
  assets: Asset[];
  [key: string]: unknown;
};

type Summary = {
  categories: number;
  items: number;
  itemImages: number;
  tags: number;
  itemTags: number;
  settings: number;
  referencedAssets: number;
  missingAssets: string[];
};

type ReconciliationReport = {
  matches: boolean;
  actual: Summary;
  countMismatches: string[];
  missingIds: string[];
  unexpectedIds: string[];
  metadataMismatches: string[];
  missingRelations: string[];
  unexpectedRelations: string[];
  missingAssets: string[];
  checksumMismatches: string[];
};

async function jsonResult<T>(response: Response) {
  const result = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(result.error || "操作失敗。");
  return result;
}

export function MigrationImporter() {
  const [manifestFile, setManifestFile] = useState<File | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [message, setMessage] = useState<string | null>(null);
  const [report, setReport] = useState<ReconciliationReport | null>(null);
  const [busy, setBusy] = useState(false);

  async function startImport() {
    if (!manifestFile) {
      setMessage("請先選擇 manifest.json。");
      return;
    }

    setBusy(true);
    setMessage(null);
    setReport(null);
    try {
      const manifest = JSON.parse(await manifestFile.text()) as Manifest;
      if (manifest.version !== 1 || !Array.isArray(manifest.assets)) {
        throw new Error("這不是可用的收藏搬移清單。");
      }

      const filesByName = new Map(imageFiles.map((file) => [file.name, file]));
      const missingLocal = manifest.assets.filter(
        (asset) => !filesByName.has(asset.file.split("/").at(-1) || ""),
      );
      if (missingLocal.length) {
        throw new Error(`本機少了 ${missingLocal.length} 張搬移圖片。`);
      }

      await jsonResult(
        await fetch("/api/migration", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(manifest),
        }),
      );

      setProgress({ current: 0, total: manifest.assets.length });
      for (const [index, asset] of manifest.assets.entries()) {
        const filename = asset.file.split("/").at(-1) || "";
        const file = filesByName.get(filename)!;
        const formData = new FormData();
        formData.set("file", file);
        formData.set("imageKey", asset.imageKey);
        formData.set("sha256", asset.sha256);
        await jsonResult(await fetch("/api/migration/image", { method: "POST", body: formData }));
        setProgress({ current: index + 1, total: manifest.assets.length });
      }

      const result = await jsonResult<{ report: ReconciliationReport }>(
        await fetch("/api/migration", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(manifest),
        }),
      );
      setReport(result.report);
      setMessage(
        result.report.matches
          ? "搬移完成；數量、識別碼、欄位、關聯與圖片校驗碼全部相符。"
          : "匯入完成，但對帳發現差異，請先不要切換舊網站。",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "搬移失敗。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <FileArchive className="h-5 w-5 text-amber-700" />
          <h2 className="text-lg font-semibold text-stone-950">選擇本機備份</h2>
        </div>
        <div className="mt-5 grid gap-5">
          <label className="grid gap-2 text-sm font-medium text-stone-700">
            搬移清單
            <input
              type="file"
              accept="application/json,.json"
              onChange={(event) => setManifestFile(event.target.files?.[0] || null)}
              className="block w-full rounded-[8px] border border-stone-200 bg-stone-50 p-3 text-sm"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium text-stone-700">
            36 張收藏照片
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={(event) => setImageFiles(Array.from(event.target.files || []))}
              className="block w-full rounded-[8px] border border-stone-200 bg-stone-50 p-3 text-sm"
            />
          </label>
          <div className="flex flex-wrap gap-3 text-sm text-stone-600">
            <span>{manifestFile ? manifestFile.name : "尚未選擇清單"}</span>
            <span>{imageFiles.length} 張照片</span>
          </div>
          <button
            type="button"
            onClick={startImport}
            disabled={busy}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[8px] bg-stone-950 px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            開始安全搬移
          </button>
        </div>
      </section>

      <aside className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-stone-950">搬移狀態</h2>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-stone-100">
          <div
            className="h-full bg-amber-600 transition-all"
            style={{ width: `${progress.total ? (progress.current / progress.total) * 100 : 0}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-stone-500">
          {progress.total ? `${progress.current} / ${progress.total} 張` : "等待開始"}
        </p>
        {message ? <p className="mt-4 text-sm leading-6 text-stone-700">{message}</p> : null}
        {report ? (
          <div className="mt-5 border-t border-stone-100 pt-5 text-sm text-stone-700">
            <div className={`flex items-center gap-2 font-medium ${report.matches ? "text-emerald-700" : "text-red-700"}`}>
              <CheckCircle2 className="h-4 w-4" />
              {report.matches ? "完整對帳通過" : "對帳有差異"}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <div><dt className="text-stone-500">分類</dt><dd>{report.actual.categories}</dd></div>
              <div><dt className="text-stone-500">收藏品</dt><dd>{report.actual.items}</dd></div>
              <div><dt className="text-stone-500">圖片</dt><dd>{report.actual.referencedAssets}</dd></div>
              <div><dt className="text-stone-500">差異</dt><dd>{
                report.countMismatches.length +
                report.missingIds.length +
                report.unexpectedIds.length +
                report.metadataMismatches.length +
                report.missingRelations.length +
                report.unexpectedRelations.length +
                report.missingAssets.length +
                report.checksumMismatches.length
              }</dd></div>
            </dl>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
