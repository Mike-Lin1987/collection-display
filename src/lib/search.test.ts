import { describe, expect, it } from "vitest";
import { buildSearchText, filterItems } from "./search";

describe("search", () => {
  it("builds searchable text from fields and tags", () => {
    expect(
      buildSearchText({
        name: "皮卡丘",
        brand: "Pokemon Center",
        tags: ["睡姿"],
      }),
    ).toContain("pokemon center");
  });

  it("filters by keyword, tag, year, and status", () => {
    const items = [
      { name: "皮卡丘", searchText: "皮卡丘 pokemon", tags: ["寶可夢"], year: 2024, status: "展示中" },
      { name: "瑪利歐", searchText: "瑪利歐 nintendo", tags: ["瑪利歐"], year: 2023, status: "收納" },
    ];

    expect(filterItems(items, { keyword: "pokemon", tag: "寶可夢", year: 2024, status: "展示中" })).toHaveLength(1);
  });
});
