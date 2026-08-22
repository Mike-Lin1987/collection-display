"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ItemView } from "@/lib/items";
import { paginateItems } from "@/lib/pagination";
import { filterItems, type ItemFilter } from "@/lib/search";
import { CollectionPagination } from "./collection-pagination";
import { FilterBar } from "./filter-bar";
import { ItemCard } from "./item-card";

export function ItemGallery({ items }: { items: ItemView[] }) {
  const [filters, setFilters] = useState<ItemFilter>({});
  const [requestedPage, setRequestedPage] = useState(1);
  const galleryStartRef = useRef<HTMLDivElement>(null);
  const shouldFocusResultsRef = useRef(false);
  const tags = useMemo(
    () => Array.from(new Set(items.flatMap((item) => item.tags))).sort(),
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
  const filteredItems = useMemo(() => filterItems(items, filters), [items, filters]);
  const pagination = useMemo(
    () => paginateItems(filteredItems, requestedPage),
    [filteredItems, requestedPage],
  );

  useEffect(() => {
    if (!shouldFocusResultsRef.current) return;

    shouldFocusResultsRef.current = false;
    galleryStartRef.current?.focus({ preventScroll: true });
    galleryStartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [pagination.currentPage]);

  function handleFilterChange(nextFilters: ItemFilter) {
    setFilters(nextFilters);
    setRequestedPage(1);
  }

  function handlePageChange(page: number) {
    if (page === pagination.currentPage) return;

    shouldFocusResultsRef.current = true;
    setRequestedPage(page);
  }

  return (
    <div className="space-y-6">
      <FilterBar
        filters={filters}
        onChange={handleFilterChange}
        tags={tags}
        years={years}
        statuses={statuses}
      />
      {filteredItems.length ? (
        <div
          ref={galleryStartRef}
          role="region"
          tabIndex={-1}
          aria-label={`第 ${pagination.currentPage} 頁收藏品`}
          className="scroll-mt-6 space-y-6"
        >
          <p aria-live="polite" className="sr-only">
            第 {pagination.currentPage} 頁，共 {pagination.totalPages} 頁
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pagination.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
          <CollectionPagination
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            firstItemNumber={pagination.firstItemNumber}
            lastItemNumber={pagination.lastItemNumber}
            onPageChange={handlePageChange}
          />
        </div>
      ) : (
        <div className="rounded-[8px] border border-dashed border-stone-300 bg-white p-12 text-center text-stone-500">
          沒有符合條件的收藏品。
        </div>
      )}
    </div>
  );
}
