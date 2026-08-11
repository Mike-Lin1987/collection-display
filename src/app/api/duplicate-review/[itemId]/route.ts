import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { calculateDuplicateScore } from "@/lib/duplicate";
import { deleteItem, getItemById, updateItem } from "@/lib/items";
import { hasValidManagementSession } from "@/lib/managementSession";

type Params = Promise<{ itemId: string }>;

export async function PATCH(request: Request, segmentData: { params: Params }) {
  if (
    !env.AI_SESSION_SECRET ||
    !(await hasValidManagementSession(request, env.AI_SESSION_SECRET))
  ) {
    return NextResponse.json({ error: "請先輸入管理密碼。" }, { status: 401 });
  }

  try {
    const { itemId } = await segmentData.params;
    const current = await getItemById(itemId);
    if (!current || current.duplicateReviewStatus !== "pending") {
      return NextResponse.json({ error: "找不到待確認的重複收藏。" }, { status: 404 });
    }
    const input = await request.json();
    const action = input && typeof input === "object" && "action" in input ? input.action : null;

    if (action === "remove") {
      await deleteItem(itemId);
      return NextResponse.json({ deleted: true });
    }

    if (action === "separate") {
      const item = await updateItem(itemId, {
        ...current,
        isDuplicate: false,
        duplicateOfItemId: null,
        duplicateReviewStatus: "separate",
        images: current.images,
      });
      return NextResponse.json({ item });
    }

    if (action === "link") {
      const existingItemId =
        input && typeof input === "object" && "existingItemId" in input && typeof input.existingItemId === "string"
          ? input.existingItemId
          : "";
      const existing = existingItemId && existingItemId !== itemId
        ? await getItemById(existingItemId)
        : null;
      if (!existing) {
        return NextResponse.json({ error: "找不到要連結的既有收藏。" }, { status: 400 });
      }
      const score = calculateDuplicateScore(
        {
          inputName: current.name,
          categoryId: current.categoryId,
          brand: current.brand,
          series: current.series,
          modelNo: current.modelNo,
          year: current.year,
          imageHash: current.imageHash,
          tags: current.tags,
        },
        existing,
      );
      if (score < 30) {
        return NextResponse.json({ error: "這個項目不在目前的重複候選中。" }, { status: 400 });
      }
      const item = await updateItem(itemId, {
        ...current,
        isDuplicate: true,
        duplicateOfItemId: existing.id,
        duplicateReviewStatus: "linked",
        images: current.images,
      });
      return NextResponse.json({ item });
    }

    return NextResponse.json({ error: "請選擇有效的重複處理方式。" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "重複確認失敗。" },
      { status: 400 },
    );
  }
}
