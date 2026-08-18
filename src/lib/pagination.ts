export const COLLECTION_ITEMS_PER_PAGE = 10;

export type PaginationResult<T> = {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  firstItemNumber: number;
  lastItemNumber: number;
};

export function paginateItems<T>(
  items: T[],
  requestedPage: number,
  pageSize = COLLECTION_ITEMS_PER_PAGE,
): PaginationResult<T> {
  const safePageSize = Number.isFinite(pageSize) && pageSize > 0
    ? Math.floor(pageSize)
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
