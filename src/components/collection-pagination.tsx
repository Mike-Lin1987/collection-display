"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { getVisiblePageNumbers } from "../lib/pagination";

type CollectionPaginationProps = {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  firstItemNumber: number;
  lastItemNumber: number;
  onPageChange: (page: number) => void;
};

export function CollectionPagination({
  currentPage,
  totalPages,
  totalItems,
  firstItemNumber,
  lastItemNumber,
  onPageChange,
}: CollectionPaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const pages = getVisiblePageNumbers(currentPage, totalPages);

  return (
    <nav
      aria-label="收藏分頁"
      className="flex flex-col items-center justify-between gap-4 border-t border-stone-200 pt-5 sm:flex-row"
    >
      <p className="text-sm text-stone-500">
        顯示第 {firstItemNumber}–{lastItemNumber} 件，共 {totalItems} 件
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          aria-label="上一頁"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="inline-flex h-10 items-center gap-1 rounded-[8px] border border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 transition hover:border-amber-500 hover:text-amber-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          上一頁
        </button>
        {pages.map((page, index) =>
          page === "ellipsis" ? (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="flex h-10 min-w-6 items-center justify-center text-stone-400"
            >
              …
            </span>
          ) : (
            <button
              key={page}
              type="button"
              aria-current={page === currentPage ? "page" : undefined}
              aria-label={`前往第 ${page} 頁`}
              onClick={() => onPageChange(page)}
              className={`h-10 min-w-10 rounded-[8px] border px-3 text-sm font-semibold transition ${
                page === currentPage
                  ? "border-amber-700 bg-amber-700 text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:border-amber-500 hover:text-amber-800"
              }`}
            >
              {page}
            </button>
          ),
        )}
        <button
          type="button"
          aria-label="下一頁"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="inline-flex h-10 items-center gap-1 rounded-[8px] border border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 transition hover:border-amber-500 hover:text-amber-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          下一頁
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
