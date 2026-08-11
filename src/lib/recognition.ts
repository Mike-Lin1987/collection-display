import "server-only";

import { z } from "zod";

const nullableText = z.string().trim().min(1).max(200).nullable();

export const recognitionResultSchema = z.object({
  name: z.string().trim().min(1).max(200),
  brand: nullableText,
  series: nullableText,
  modelNo: nullableText,
  year: z.number().int().min(0).max(3000).nullable(),
  description: z.string().trim().max(800),
  tags: z.array(z.string().trim().min(1).max(60)).max(12),
  uncertainFields: z.array(
    z.enum(["name", "brand", "series", "modelNo", "year", "description", "tags"]),
  ),
  confidence: z.number().min(0).max(1),
});

export type RecognitionResult = z.infer<typeof recognitionResultSchema>;

export function confirmedRecognitionValues(result: RecognitionResult) {
  const uncertain = new Set(result.uncertainFields);
  return {
    ...result,
    name: uncertain.has("name") ? null : result.name,
    brand: uncertain.has("brand") ? null : result.brand,
    series: uncertain.has("series") ? null : result.series,
    modelNo: uncertain.has("modelNo") ? null : result.modelNo,
    year: uncertain.has("year") ? null : result.year,
    description: uncertain.has("description") ? null : result.description || null,
    tags: uncertain.has("tags") ? [] : result.tags,
  };
}

const recognitionJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string", minLength: 1, maxLength: 200 },
    brand: { type: ["string", "null"], maxLength: 200 },
    series: { type: ["string", "null"], maxLength: 200 },
    modelNo: { type: ["string", "null"], maxLength: 200 },
    year: { type: ["integer", "null"], minimum: 0, maximum: 3000 },
    description: { type: "string", maxLength: 800 },
    tags: {
      type: "array",
      maxItems: 12,
      items: { type: "string", minLength: 1, maxLength: 60 },
    },
    uncertainFields: {
      type: "array",
      items: {
        type: "string",
        enum: ["name", "brand", "series", "modelNo", "year", "description", "tags"],
      },
    },
    confidence: { type: "number", minimum: 0, maximum: 1 },
  },
  required: [
    "name",
    "brand",
    "series",
    "modelNo",
    "year",
    "description",
    "tags",
    "uncertainFields",
    "confidence",
  ],
} as const;

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768));
  }
  return btoa(binary);
}

function outputText(payload: unknown) {
  if (!payload || typeof payload !== "object" || !("output" in payload)) return null;
  const output = payload.output;
  if (!Array.isArray(output)) return null;

  for (const item of output) {
    if (!item || typeof item !== "object" || !("content" in item) || !Array.isArray(item.content)) {
      continue;
    }
    for (const part of item.content) {
      if (
        part &&
        typeof part === "object" &&
        "type" in part &&
        part.type === "output_text" &&
        "text" in part &&
        typeof part.text === "string"
      ) {
        return part.text;
      }
    }
  }
  return null;
}

export type RecognitionOptions = {
  apiKey: string;
  baseUrl?: string;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
};

export async function recognizeCollectionItem(image: File | Blob, options: RecognitionOptions) {
  const bytes = new Uint8Array(await image.arrayBuffer());
  const dataUrl = `data:${image.type || "image/jpeg"};base64,${bytesToBase64(bytes)}`;
  const response = await (options.fetcher ?? fetch)(
    `${(options.baseUrl || "https://api.openai.com/v1").replace(/\/$/, "")}/responses`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${options.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5.6-luna",
        store: false,
        max_output_tokens: 600,
        reasoning: { effort: "low" },
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text:
                  "辨識照片中的收藏品。只填入照片可支持的資料；不確定的選填欄位請填 null，並列入 uncertainFields。名稱、描述與標籤使用繁體中文；品牌、系列與型號保留包裝上的正式寫法。",
              },
              { type: "input_image", image_url: dataUrl, detail: "original" },
            ],
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "collection_item_recognition",
            strict: true,
            schema: recognitionJsonSchema,
          },
        },
      }),
      signal: options.signal,
    },
  );

  if (!response.ok) {
    throw new Error("AI 辨識暫時無法使用，請稍後再試。");
  }

  const text = outputText(await response.json());
  if (!text) throw new Error("AI 沒有傳回可讀取的辨識結果，請再試一次。");

  try {
    return recognitionResultSchema.parse(JSON.parse(text));
  } catch {
    throw new Error("AI 辨識結果格式不完整，請再試一次。");
  }
}
