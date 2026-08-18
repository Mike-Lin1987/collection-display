import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ItemView } from "@/lib/items";
import { ItemCard } from "./item-card";

const portraitItem: ItemView = {
  id: "portrait-item",
  categoryId: "category-1",
  categorySlug: "portraits",
  categoryName: "直式收藏",
  name: "直式測試照片",
  brand: null,
  series: null,
  modelNo: null,
  year: null,
  description: null,
  mainImageUrl: "/api/images/items/portrait/main.jpg",
  imageHash: null,
  purchaseDate: null,
  purchaseLocation: null,
  price: null,
  currency: "TWD",
  status: "收藏中",
  quantity: 1,
  isDuplicate: false,
  duplicateOfItemId: null,
  duplicateOfItem: null,
  pendingDetails: false,
  recognitionStatus: "not_requested",
  recognitionConfidence: null,
  duplicateReviewStatus: "not_required",
  searchText: "直式測試照片",
  createdAt: "2026-08-14T00:00:00.000Z",
  updatedAt: "2026-08-14T00:00:00.000Z",
  images: [],
  tags: [],
};

describe("ItemCard", () => {
  it("完整顯示非正方形收藏照片，不裁切或放大邊緣", () => {
    const markup = renderToStaticMarkup(<ItemCard item={portraitItem} />);

    expect(markup).toContain("object-contain");
    expect(markup).toContain("object-fit:contain");
    expect(markup).toContain("object-position:center");
    expect(markup).not.toContain("object-cover");
    expect(markup).not.toContain("group-hover:scale-105");
  });
});
