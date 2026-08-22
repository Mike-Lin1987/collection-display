export const COLLECTION_ITEMS_PER_PAGE = 10;

export type PaginationResult<T> = {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  firstItemNumber: number;
  lastItemNumber: number;
};

export type VisiblePageNumber = number | "ellipsis";

export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
): VisiblePageNumber[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "ellipsis", totalPages];
  }

  if (currentPage >= totalPages - 3) {
    return [
      1,
      "ellipsis",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }

  return [1, "ellipsis", currentPage - 1, currentPage, currentPage + 1, "ellipsis", totalPages];
}

export function paginateItems<T>(
  items: T[],
  requestedPage: number,
  pageSize = COLLECTION_ITEMS_PER_PAGE,
): PaginationResult<T> {
  const normalizedPageSize = Math.floor(pageSize);
  const safePageSize = Number.isFinite(normalizedPageSize) && normalizedPageSize > 0
    ? normalizedPageSize
    : COLLECTION_ITEMS_PER_PAGE;
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const normalizedPage = Number.isFinite(requestedPage) && requestedPage > 0
    ? Math.floor(requestedPage)
    : 1;
  const currentPage = Math.min(normalizedPage, totalPages);
  const startIndex = (currentPage - 1) * safePageSize;
  const pageItems = items.slice(startIndex, startIndex + safePageSize);

  return {
    items: pageItems,
    currentPage,
    totalPages,
    totalItems,
    firstItemNumber: totalItems ? startIndex + 1 : 0,
    lastItemNumber: totalItems ? startIndex + pageItems.length : 0,
  };
}
