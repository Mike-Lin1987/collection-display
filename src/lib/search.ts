import { normalizeText } from "./textSimilarity";

export type SearchableItem = {
  name: string;
  brand?: string | null;
  series?: string | null;
  modelNo?: string | null;
  year?: number | null;
  categoryId?: string | null;
  status?: string | null;
  description?: string | null;
  purchaseLocation?: string | null;
  tags?: string[];
};

export type ItemFilter = {
  keyword?: string;
  tag?: string;
  year?: number;
  status?: string;
};

export function buildSearchText(item: SearchableItem) {
  return normalizeText(
    [
      item.name,
      item.brand,
      item.series,
      item.modelNo,
      item.year,
      item.categoryId,
      item.status,
      item.description,
      item.purchaseLocation,
      ...(item.tags ?? []),
    ]
      .filter(Boolean)
      .join(" "),
  );
}

export function searchItemsByKeyword<T extends { searchText?: string; name?: string }>(
  items: T[],
  keyword?: string,
) {
  const normalized = normalizeText(keyword);
  if (!normalized) return items;
  return items.filter((item) =>
    normalizeText(item.searchText || item.name || "").includes(normalized),
  );
}

export function filterItems<
  T extends {
    searchText?: string;
    name?: string;
    year?: number | null;
    status?: string | null;
    tags?: string[];
  },
>(
  items: T[],
  filters: ItemFilter,
) {
  return searchItemsByKeyword(items, filters.keyword).filter((item) => {
    if (filters.tag && !(item.tags ?? []).includes(filters.tag)) return false;
    if (filters.year && item.year !== filters.year) return false;
    if (filters.status && item.status !== filters.status) return false;
    return true;
  });
}
