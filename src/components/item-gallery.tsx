"use client";

import { useMemo, useState } from "react";
import type { ItemView } from "@/lib/items";
import { filterItems, type ItemFilter } from "@/lib/search";
import { FilterBar } from "./filter-bar";
import { ItemCard } from "./item-card";

export function ItemGallery({ items }: { items: ItemView[] }) {
  const [filters, setFilters] = useState<ItemFilter>({});
  const tags = useMemo(
    () => Array.from(new Set(items.flatMap((item) => item.tags))).sort((a, b) => a.localeCompare(b)),
    [items],
  );
  const years = useMemo(
    () =>
      Array.from(new Set(items.map((item) => item.year).filter((year): year is number => Boolean(year)))).sort(
        (a, b) => b - a,
      ),
    [items],
  );
  const statuses = useMemo(
    () => Array.from(new Set(items.map((item) => item.status).filter(Boolean))).sort(),
    [items],
  );
  const visibleItems = useMemo(() => filterItems(items, filters), [items, filters]);

  return (
    <div className="space-y-6">
      <FilterBar
        filters={filters}
        onChange={setFilters}
        tags={tags}
        years={years}
        statuses={statuses}
      />
      {visibleItems.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleItems.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <div className="rounded-[8px] border border-dashed border-stone-300 bg-white p-12 text-center text-stone-500">
          沒有符合條件的收藏品。
        </div>
      )}
    </div>
  );
}
