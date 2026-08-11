import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { deleteItemImage, uploadItemImage } from "@/lib/blob";
import { getCategoryById } from "@/lib/categories";
import { checkDuplicateItem } from "@/lib/duplicate";
import { createItem, getItemByIntakeKey } from "@/lib/items";
import { hasValidManagementSession } from "@/lib/managementSession";
import {
  confirmedRecognitionValues,
  recognizeCollectionItem,
  type RecognitionResult,
} from "@/lib/recognition";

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

type ProgressType = "recognizing" | "uploading" | "saving";

async function performIntake(request: Request, onProgress: (type: ProgressType) => void) {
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
  const idempotencyKey = formData?.get("idempotencyKey");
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
  if (typeof idempotencyKey !== "string" || !/^[A-Za-z0-9_-]{16,120}$/.test(idempotencyKey)) {
    return NextResponse.json({ error: "批次照片識別碼無效。" }, { status: 400 });
  }

  const replayedItem = await getItemByIntakeKey(idempotencyKey);
  if (replayedItem) {
    return NextResponse.json({ item: replayedItem, candidates: [], replayed: true });
  }

  let recognition: RecognitionResult | null = null;
  let recognitionError: string | null = null;
  let candidates = [] as Awaited<ReturnType<typeof checkDuplicateItem>>;
  const controller = new AbortController();
  const abortFromRequest = () => controller.abort();
  if (request.signal.aborted) controller.abort();
  else request.signal.addEventListener("abort", abortFromRequest, { once: true });
  const timeout = setTimeout(() => controller.abort(), 30_000);
  onProgress("recognizing");
  try {
    try {
      recognition = await recognizeCollectionItem(file, {
        apiKey: env.OPENAI_API_KEY,
        baseUrl: env.OPENAI_BASE_URL,
        signal: controller.signal,
      });
    } catch (error) {
      if (request.signal.aborted) {
        return new Response(null, { status: 499 });
      }
      recognitionError =
        error instanceof Error && error.name === "AbortError"
          ? "AI 辨識逾時，可稍後個別重試。"
          : error instanceof Error
            ? error.message
            : "AI 辨識失敗，可稍後個別重試。";
    }
  } finally {
    clearTimeout(timeout);
    request.signal.removeEventListener("abort", abortFromRequest);
  }

  if (request.signal.aborted) return new Response(null, { status: 499 });

  const confirmed = recognition ? confirmedRecognitionValues(recognition) : null;
  if (confirmed) {
    candidates = await checkDuplicateItem({
      inputName: confirmed.name || undefined,
      categoryId,
      brand: confirmed.brand,
      series: confirmed.series,
      modelNo: confirmed.modelNo,
      year: confirmed.year,
      imageHash,
      tags: confirmed.tags,
    });
  }

  let uploadedImageUrl: string | null = null;
  try {
    onProgress("uploading");
    uploadedImageUrl = await uploadItemImage(file, file.name);
    if (request.signal.aborted) {
      await deleteItemImage(uploadedImageUrl);
      return new Response(null, { status: 499 });
    }
    onProgress("saving");
    const item = await createItem({
      categoryId,
      name: confirmed?.name || pendingName(sequence),
      brand: confirmed?.brand,
      series: confirmed?.series,
      modelNo: confirmed?.modelNo,
      year: confirmed?.year,
      description: confirmed?.description,
      mainImageUrl: uploadedImageUrl,
      imageHash,
      currency: "TWD",
      status: "收藏中",
      quantity: 1,
      pendingDetails: true,
      recognitionStatus: recognition ? "recognized" : "failed",
      recognitionConfidence: recognition?.confidence,
      duplicateReviewStatus: candidates.length ? "pending" : "not_required",
      intakeKey: idempotencyKey,
      tags: confirmed?.tags || [],
      images: [],
    });

    return NextResponse.json(
      {
        item,
        recognition: recognition
          ? { ...recognition, ...confirmed, name: confirmed?.name || pendingName(sequence) }
          : null,
        recognitionError,
        candidates: candidates.slice(0, 3),
      },
      { status: 201 },
    );
  } catch (error) {
    if (uploadedImageUrl) await deleteItemImage(uploadedImageUrl);
    const replayed = await getItemByIntakeKey(idempotencyKey);
    if (replayed) {
      return NextResponse.json({ item: replayed, candidates: [], replayed: true });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "收藏品儲存失敗。" },
      { status: 400 },
    );
  }
}

export async function POST(request: Request) {
  if (request.headers.get("accept") !== "application/x-ndjson") {
    return performIntake(request, () => undefined);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const emit = (event: unknown) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false;
        }
      };
      try {
        const response = await performIntake(request, (type) => emit({ type }));
        const text = await response.text();
        const payload = text ? JSON.parse(text) : null;
        emit({ type: "result", status: response.status, payload });
      } catch (error) {
        emit({
          type: "result",
          status: 500,
          payload: { error: error instanceof Error ? error.message : "收藏品處理失敗。" },
        });
      } finally {
        if (open) controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
