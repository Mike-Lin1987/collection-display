"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type SettingsValue = {
  tags: string[];
  brands: string[];
  statuses: string[];
};

export function SettingsForm({ settings }: { settings: SettingsValue }) {
  const router = useRouter();
  const [tags, setTags] = useState(settings.tags.join(", "));
  const [brands, setBrands] = useState(settings.brands.join(", "));
  const [statuses, setStatuses] = useState(settings.statuses.join(", "));
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    const response = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tags: tags.split(",").map((item) => item.trim()).filter(Boolean),
        brands: brands.split(",").map((item) => item.trim()).filter(Boolean),
        statuses: statuses.split(",").map((item) => item.trim()).filter(Boolean),
      }),
    });
    setMessage(response.ok ? "已儲存設定" : "儲存失敗");
    router.refresh();
  }

  return (
    <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
      <div className="grid gap-4">
        {[
          ["常用標籤", tags, setTags],
          ["常用品牌", brands, setBrands],
          ["收藏狀態", statuses, setStatuses],
        ].map(([label, value, setter]) => (
          <label key={label as string} className="space-y-2">
            <span className="text-sm font-medium text-stone-700">{label as string}</span>
            <textarea
              value={value as string}
              onChange={(event) => (setter as (value: string) => void)(event.target.value)}
              rows={3}
              className="w-full rounded-[8px] border border-stone-200 px-3 py-3 text-sm outline-none focus:border-amber-500"
            />
          </label>
        ))}
      </div>
      <button onClick={save} className="mt-4 rounded-[8px] bg-stone-950 px-4 py-2 text-sm text-white">
        儲存設定
      </button>
      {message ? <p className="mt-3 text-sm text-stone-600">{message}</p> : null}
    </section>
  );
}
