"use client";

import { Search } from "lucide-react";
import type { ItemFilter } from "@/lib/search";

type FilterBarProps = {
  filters: ItemFilter;
  onChange: (filters: ItemFilter) => void;
  tags: string[];
  years: number[];
  statuses: string[];
};

export function FilterBar({ filters, onChange, tags, years, statuses }: FilterBarProps) {
  return (
    <div className="rounded-[8px] border border-stone-200 bg-white p-4 shadow-sm">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          value={filters.keyword || ""}
          onChange={(event) => onChange({ ...filters, keyword: event.target.value })}
          placeholder="搜尋收藏品（名稱、系列、型號...）"
          className="h-11 w-full rounded-[8px] border border-stone-200 bg-white pl-10 pr-3 text-sm outline-none transition focus:border-amber-500"
        />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <select
          value={filters.tag || ""}
          onChange={(event) => onChange({ ...filters, tag: event.target.value || undefined })}
          className="h-10 rounded-[8px] border border-stone-200 bg-white px-3 text-sm"
        >
          <option value="">全部標籤</option>
          {tags.map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </select>
        <select
          value={filters.year || ""}
          onChange={(event) =>
            onChange({ ...filters, year: event.target.value ? Number(event.target.value) : undefined })
          }
          className="h-10 rounded-[8px] border border-stone-200 bg-white px-3 text-sm"
        >
          <option value="">全部年份</option>
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        <select
          value={filters.status || ""}
          onChange={(event) => onChange({ ...filters, status: event.target.value || undefined })}
          className="h-10 rounded-[8px] border border-stone-200 bg-white px-3 text-sm"
        >
          <option value="">全部狀態</option>
          {statuses.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
