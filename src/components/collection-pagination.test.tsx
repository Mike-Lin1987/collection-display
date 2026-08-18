import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CollectionPagination } from "./collection-pagination";

describe("CollectionPagination", () => {
  it("shows the current range, page numbers, and disabled previous button", () => {
    const markup = renderToStaticMarkup(
      <CollectionPagination
        currentPage={1}
        totalPages={3}
        totalItems={25}
        firstItemNumber={1}
        lastItemNumber={10}
        onPageChange={() => undefined}
      />,
    );

    expect(markup).toContain("顯示第 1–10 件，共 25 件");
    expect(markup).toContain('aria-current="page"');
    expect(markup).toContain('aria-label="前往第 3 頁"');
    expect(markup).toContain('aria-label="上一頁" disabled=""');
    expect(markup).toContain('aria-label="下一頁"');
  });

  it("does not render controls when there is only one page", () => {
    const markup = renderToStaticMarkup(
      <CollectionPagination
        currentPage={1}
        totalPages={1}
        totalItems={8}
        firstItemNumber={1}
        lastItemNumber={8}
        onPageChange={() => undefined}
      />,
    );

    expect(markup).toBe("");
  });

  it("renders a compact set of page links for long collections", () => {
    const markup = renderToStaticMarkup(
      <CollectionPagination
        currentPage={10}
        totalPages={20}
        totalItems={200}
        firstItemNumber={91}
        lastItemNumber={100}
        onPageChange={() => undefined}
      />,
    );

    expect(markup).toContain('aria-label="前往第 1 頁"');
    expect(markup).toContain('aria-label="前往第 9 頁"');
    expect(markup).toContain('aria-label="前往第 10 頁"');
    expect(markup).toContain('aria-label="前往第 11 頁"');
    expect(markup).toContain('aria-label="前往第 20 頁"');
    expect(markup).not.toContain('aria-label="前往第 8 頁"');
  });
});
