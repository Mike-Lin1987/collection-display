"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { slugify } from "@/lib/utils";

type CategoryRecord = {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  coverImageUrl?: string | null;
  sortOrder: number;
  _count?: { items: number };
};

const inputClass =
  "h-10 rounded-[8px] border border-stone-200 bg-white px-3 text-sm outline-none focus:border-amber-500";

export function CategoryManager({ categories }: { categories: CategoryRecord[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState({
    name: "",
    slug: "",
    description: "",
    coverImageUrl: "",
    sortOrder: "0",
  });
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    setMessage(null);
    const response = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...draft,
        slug: draft.slug || slugify(draft.name),
        sortOrder: Number(draft.sortOrder || 0),
      }),
    });
    if (!response.ok) {
      const result = (await response.json()) as { error?: string };
      setMessage(result.error || "新增分類失敗");
      return;
    }
    setDraft({ name: "", slug: "", description: "", coverImageUrl: "", sortOrder: "0" });
    router.refresh();
  }

  async function update(category: CategoryRecord, patch: Partial<CategoryRecord>) {
    const response = await fetch(`/api/categories/${category.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...category, ...patch }),
    });
    if (!response.ok) {
      const result = (await response.json()) as { error?: string };
      setMessage(result.error || "更新分類失敗");
      return;
    }
    router.refresh();
  }

  async function remove(category: CategoryRecord) {
    if (!window.confirm(`確定要刪除空的分類「${category.name}」嗎？`)) return;
    setMessage(null);
    const response = await fetch(`/api/categories/${category.id}`, { method: "DELETE" });
    if (!response.ok) {
      const result = (await response.json()) as { error?: string };
      setMessage(result.error || "刪除分類失敗");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[8px] border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-stone-950">新增分類</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-5">
          <input
            placeholder="名稱"
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            className={inputClass}
          />
          <input
            placeholder="slug"
            value={draft.slug}
            onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
            className={inputClass}
          />
          <input
            placeholder="描述"
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            className={inputClass}
          />
          <input
            placeholder="封面 URL"
            value={draft.coverImageUrl}
            onChange={(event) => setDraft({ ...draft, coverImageUrl: event.target.value })}
            className={inputClass}
          />
          <input
            placeholder="排序"
            value={draft.sortOrder}
            onChange={(event) => setDraft({ ...draft, sortOrder: event.target.value })}
            className={inputClass}
          />
        </div>
        <button onClick={submit} className="mt-4 rounded-[8px] bg-stone-950 px-4 py-2 text-sm text-white">
          新增
        </button>
        {message ? <p className="mt-3 text-sm text-red-600">{message}</p> : null}
      </section>

      <section className="rounded-[8px] border border-stone-200 bg-white shadow-sm">
        <div className="grid grid-cols-[1fr_120px_120px] gap-3 border-b border-stone-100 p-4 text-sm font-medium text-stone-500 md:grid-cols-[1fr_160px_1fr_120px_120px]">
          <span>名稱</span>
          <span>Slug</span>
          <span className="hidden md:block">封面</span>
          <span>排序</span>
          <span>操作</span>
        </div>
        {categories.map((category) => (
          <div
            key={category.id}
            className="grid grid-cols-[1fr_120px_120px] gap-3 border-b border-stone-100 p-4 md:grid-cols-[1fr_160px_1fr_120px_120px]"
          >
            <input
              defaultValue={category.name}
              onBlur={(event) => update(category, { name: event.target.value })}
              className={inputClass}
            />
            <input
              defaultValue={category.slug}
              onBlur={(event) => update(category, { slug: event.target.value })}
              className={inputClass}
            />
            <input
              defaultValue={category.coverImageUrl || ""}
              onBlur={(event) => update(category, { coverImageUrl: event.target.value })}
              className={`${inputClass} hidden md:block`}
            />
            <input
              defaultValue={category.sortOrder}
              onBlur={(event) => update(category, { sortOrder: Number(event.target.value) })}
              className={inputClass}
            />
            <button onClick={() => remove(category)} className="rounded-[8px] border border-red-200 text-sm text-red-700">
              刪除
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
