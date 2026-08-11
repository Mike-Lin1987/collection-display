import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { deleteItemImage, uploadItemImage } from "@/lib/blob";
import { getCategoryById } from "@/lib/categories";
import { checkDuplicateItem } from "@/lib/duplicate";
import { createItem } from "@/lib/items";
import { hasValidManagementSession } from "@/lib/managementSession";
import { recognizeCollectionItem, type RecognitionResult } from "@/lib/recognition";

const MAX_NORMALIZED_IMAGE_BYTES = 10 * 1024 * 1024;

function pendingName(sequence: number) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(new Date())
    .replace(/-/g, "");
  return `待辨識－${date}－${String(sequence).padStart(2, "0")}`;
}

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

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  const categoryId = formData?.get("categoryId");
  const imageHash = formData?.get("imageHash");
  const sequence = Number(formData?.get("sequence"));
  if (!(file instanceof File) || file.type !== "image/jpeg" || file.size <= 0) {
    return NextResponse.json({ error: "請先完成照片壓縮，再重新上傳。" }, { status: 400 });
  }
  if (file.size > MAX_NORMALIZED_IMAGE_BYTES) {
    return NextResponse.json({ error: "處理後的圖片不能超過 10 MB。" }, { status: 400 });
  }
  if (typeof categoryId !== "string" || !(await getCategoryById(categoryId))) {
    return NextResponse.json({ error: "請選擇既有的收藏分類。" }, { status: 400 });
  }
  if (typeof imageHash !== "string" || !/^[01]{64}$/.test(imageHash)) {
    return NextResponse.json({ error: "圖片比對資料無效，請重新選擇照片。" }, { status: 400 });
  }
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 20) {
    return NextResponse.json({ error: "批次照片序號無效。" }, { status: 400 });
  }

  let recognition: RecognitionResult | null = null;
  let recognitionError: string | null = null;
  let candidates = [] as Awaited<ReturnType<typeof checkDuplicateItem>>;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    try {
      recognition = await recognizeCollectionItem(file, {
        apiKey: env.OPENAI_API_KEY,
        baseUrl: env.OPENAI_BASE_URL,
        signal: controller.signal,
      });
      candidates = await checkDuplicateItem({
        inputName: recognition.name,
        categoryId,
        brand: recognition.brand,
        series: recognition.series,
        modelNo: recognition.modelNo,
        year: recognition.year,
        imageHash,
        tags: recognition.tags,
      });
    } catch (error) {
      recognitionError =
        error instanceof Error && error.name === "AbortError"
          ? "AI 辨識逾時，可稍後個別重試。"
          : error instanceof Error
            ? error.message
            : "AI 辨識失敗，可稍後個別重試。";
    }
  } finally {
    clearTimeout(timeout);
  }

  let uploadedImageUrl: string | null = null;
  try {
    uploadedImageUrl = await uploadItemImage(file, file.name);
    const item = await createItem({
      categoryId,
      name: recognition?.name || pendingName(sequence),
      brand: recognition?.brand,
      series: recognition?.series,
      modelNo: recognition?.modelNo,
      year: recognition?.year,
      description: recognition?.description,
      mainImageUrl: uploadedImageUrl,
      imageHash,
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      pendingDetails: true,
      recognitionStatus: recognition ? "recognized" : "failed",
      recognitionConfidence: recognition?.confidence,
      duplicateReviewStatus: candidates.length ? "pending" : "not_required",
      tags: recognition?.tags || [],
      images: [],
    });

    return NextResponse.json(
      { item, recognition, recognitionError, candidates: candidates.slice(0, 3) },
      { status: 201 },
    );
  } catch (error) {
    if (uploadedImageUrl) await deleteItemImage(uploadedImageUrl);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "收藏品儲存失敗。" },
      { status: 400 },
    );
  }
}
