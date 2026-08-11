import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { checkDuplicateItem } from "@/lib/duplicate";
import { hasValidManagementSession } from "@/lib/managementSession";
import { confirmedRecognitionValues, recognizeCollectionItem } from "@/lib/recognition";

const MAX_NORMALIZED_IMAGE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(request: Request) {
  if (
    !env.AI_SESSION_SECRET ||
    !(await hasValidManagementSession(request, env.AI_SESSION_SECRET))
  ) {
    return NextResponse.json({ error: "請先輸入管理密碼。" }, { status: 401 });
  }

  if (!env.OPENAI_API_KEY) {
    return NextResponse.json({ error: "AI 辨識尚未完成設定。" }, { status: 503 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const imageHash = formData.get("imageHash");
    const categoryId = formData.get("categoryId");
    if (!(file instanceof File) || !ACCEPTED_IMAGE_TYPES.has(file.type) || file.size <= 0) {
      return NextResponse.json({ error: "請提供可讀取的圖片。" }, { status: 400 });
    }
    if (file.size > MAX_NORMALIZED_IMAGE_BYTES) {
      return NextResponse.json({ error: "處理後的圖片不能超過 10 MB。" }, { status: 400 });
    }
    if (typeof imageHash !== "string" || !/^[01]{64}$/.test(imageHash)) {
      return NextResponse.json({ error: "圖片比對資料無效，請重新選擇照片。" }, { status: 400 });
    }

    const controller = new AbortController();
    const abortFromRequest = () => controller.abort();
    if (request.signal.aborted) controller.abort();
    else request.signal.addEventListener("abort", abortFromRequest, { once: true });
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      const recognition = await recognizeCollectionItem(file, {
        apiKey: env.OPENAI_API_KEY,
        baseUrl: env.OPENAI_BASE_URL,
        signal: controller.signal,
      });
      const confirmed = confirmedRecognitionValues(recognition);
      const safeRecognition = {
        ...recognition,
        ...confirmed,
        name: confirmed.name || "無法確定的收藏品",
      };
      const candidates = (
        await checkDuplicateItem({
          inputName: confirmed.name || undefined,
          categoryId: typeof categoryId === "string" && categoryId ? categoryId : undefined,
          brand: confirmed.brand,
          series: confirmed.series,
          modelNo: confirmed.modelNo,
          year: confirmed.year,
          imageHash,
          tags: confirmed.tags,
        })
      ).slice(0, 3);

      return NextResponse.json({
        recognition: safeRecognition,
        candidates,
        conclusion:
          candidates[0]?.score >= 70 ? "可能已經擁有" : "尚未找到明顯相符收藏",
      });
    } finally {
      clearTimeout(timeout);
      request.signal.removeEventListener("abort", abortFromRequest);
    }
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "AI 辨識逾時，請檢查網路後再試。"
        : error instanceof Error
          ? error.message
          : "AI 辨識失敗，請稍後再試。";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
