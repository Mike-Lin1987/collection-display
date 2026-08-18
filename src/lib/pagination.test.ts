import { describe, expect, it } from "vitest";
import {
  COLLECTION_ITEMS_PER_PAGE,
  getVisiblePageNumbers,
  paginateItems,
} from "./pagination";

describe("collection pagination", () => {
  const items = Array.from({ length: 25 }, (_, index) => index + 1);

  it("shows at most ten collection items on each page", () => {
    const firstPage = paginateItems(items, 1);
    const secondPage = paginateItems(items, 2);

    expect(COLLECTION_ITEMS_PER_PAGE).toBe(10);
    expect(firstPage.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(secondPage.items).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(firstPage.totalPages).toBe(3);
  });

  it("shows only the remaining items on the final page", () => {
    const result = paginateItems(items, 3);

    expect(result.items).toEqual([21, 22, 23, 24, 25]);
    expect(result.firstItemNumber).toBe(21);
    expect(result.lastItemNumber).toBe(25);
  });

  it("clamps invalid pages and handles an empty collection", () => {
    expect(paginateItems(items, 99).currentPage).toBe(3);
    expect(paginateItems(items, 0).currentPage).toBe(1);
    expect(paginateItems(items, Number.NaN).currentPage).toBe(1);

    expect(paginateItems([], 4)).toEqual({
      items: [],
      currentPage: 1,
      totalPages: 1,
      totalItems: 0,
      firstItemNumber: 0,
      lastItemNumber: 0,
    });
  });

  it("falls back to ten items for an invalid fractional page size", () => {
    const result = paginateItems(items, 1, 0.5);

    expect(result.items).toHaveLength(10);
    expect(result.totalPages).toBe(3);
  });
});

describe("visible page numbers", () => {
  it("shows every page for short collections", () => {
    expect(getVisiblePageNumbers(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it("keeps long pagination compact around the current page", () => {
    expect(getVisiblePageNumbers(10, 20)).toEqual([1, "ellipsis", 9, 10, 11, "ellipsis", 20]);
    expect(getVisiblePageNumbers(1, 20)).toEqual([1, 2, 3, 4, 5, "ellipsis", 20]);
    expect(getVisiblePageNumbers(20, 20)).toEqual([1, "ellipsis", 16, 17, 18, 19, 20]);
  });
});
