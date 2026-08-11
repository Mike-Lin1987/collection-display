import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { checkDuplicateItem } from "@/lib/duplicate";
import { getItemById, updateItem } from "@/lib/items";
import { imageKeyFromUrl } from "@/lib/imageUrl";
import { hasValidManagementSession } from "@/lib/managementSession";
import { confirmedRecognitionValues, recognizeCollectionItem } from "@/lib/recognition";

type Params = Promise<{ itemId: string }>;

export async function POST(request: Request, segmentData: { params: Params }) {
  if (
    !env.AI_SESSION_SECRET ||
    !(await hasValidManagementSession(request, env.AI_SESSION_SECRET))
  ) {
    return NextResponse.json({ error: "請先輸入管理密碼。" }, { status: 401 });
  }
  if (!env.OPENAI_API_KEY) {
    return NextResponse.json({ error: "AI 辨識尚未完成設定。" }, { status: 503 });
  }

  const { itemId } = await segmentData.params;
  const current = await getItemById(itemId);
  const imageKey = imageKeyFromUrl(current?.mainImageUrl);
  if (!current || !imageKey) {
    return NextResponse.json({ error: "找不到可重新辨識的收藏照片。" }, { status: 404 });
  }
  const object = await env.IMAGES.get(imageKey);
  if (!object) {
    return NextResponse.json({ error: "收藏照片已不存在，無法重新辨識。" }, { status: 404 });
  }

  const controller = new AbortController();
  const abortFromRequest = () => controller.abort();
  if (request.signal.aborted) controller.abort();
  else request.signal.addEventListener("abort", abortFromRequest, { once: true });
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const image = new File([await object.blob()], "collection-photo.jpg", {
      type: object.httpMetadata?.contentType || "image/jpeg",
    });
    const recognition = await recognizeCollectionItem(image, {
      apiKey: env.OPENAI_API_KEY,
      baseUrl: env.OPENAI_BASE_URL,
      signal: controller.signal,
    });
    const confirmed = confirmedRecognitionValues(recognition);
    const candidates = (
      await checkDuplicateItem({
        inputName: confirmed.name || undefined,
        categoryId: current.categoryId,
        brand: confirmed.brand,
        series: confirmed.series,
        modelNo: confirmed.modelNo,
        year: confirmed.year,
        imageHash: current.imageHash,
        tags: confirmed.tags,
      })
    ).filter((candidate) => candidate.item.id !== itemId);
    const item = await updateItem(itemId, {
      ...current,
      ...confirmed,
      name: confirmed.name || current.name,
      pendingDetails: true,
      recognitionStatus: "recognized",
      recognitionConfidence: recognition.confidence,
      duplicateReviewStatus: candidates.length ? "pending" : "not_required",
      images: current.images,
    });
    return NextResponse.json({ item, recognition, candidates: candidates.slice(0, 3) });
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "AI 辨識逾時，請檢查網路後再試。"
        : error instanceof Error
          ? error.message
          : "AI 辨識失敗，請稍後再試。";
    return NextResponse.json({ error: message }, { status: 502 });
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", abortFromRequest);
  }
}
