import { z } from "zod";

const optionalTextSchema = z.string().trim().optional().nullable();

export const aiRecognitionCandidateSchema = z.object({
  name: z.string().trim().min(1).max(180),
  brand: optionalTextSchema,
  series: optionalTextSchema,
  modelNo: optionalTextSchema,
  year: z.number().int().min(0).max(3000).optional().nullable(),
  description: optionalTextSchema,
  tags: z.array(z.string().trim().max(60)).max(12).default([]),
  confidence: z.number().min(0).max(100).default(0),
  reasoning: optionalTextSchema,
});

export const aiRecognitionResultSchema = z.object({
  summary: z.string().trim().max(800).default(""),
  candidates: z.array(aiRecognitionCandidateSchema).max(5).default([]),
});

export const aiIdentifyRequestSchema = z.object({
  imageUrl: z.string().trim().url(),
  imageHash: z.string().trim().optional().nullable(),
  categoryId: z.string().trim().optional().nullable(),
  userHint: z.string().trim().max(500).optional().nullable(),
});

export const aiMatchOwnedItemRequestSchema = z.object({
  recognitionRunId: z.string().trim().optional().nullable(),
  candidate: aiRecognitionCandidateSchema,
  categoryId: z.string().trim().optional().nullable(),
  imageHash: z.string().trim().optional().nullable(),
});

export const aiConfirmResultRequestSchema = z.object({
  recognitionRunId: z.string().trim().min(1),
  decision: z.enum(["create_new_item", "link_existing_item", "mark_duplicate", "discard"]),
  candidate: aiRecognitionCandidateSchema.optional().nullable(),
  existingItemId: z.string().trim().optional().nullable(),
  categoryId: z.string().trim().optional().nullable(),
});

export type AiRecognitionCandidate = z.infer<typeof aiRecognitionCandidateSchema>;
export type AiRecognitionResult = z.infer<typeof aiRecognitionResultSchema>;
export type AiIdentifyRequest = z.infer<typeof aiIdentifyRequestSchema>;
export type AiMatchOwnedItemRequest = z.infer<typeof aiMatchOwnedItemRequestSchema>;
export type AiConfirmResultRequest = z.infer<typeof aiConfirmResultRequestSchema>;

function cleanOptionalText(value: string | null | undefined) {
  const cleaned = value?.trim();
  return cleaned ? cleaned : undefined;
}

function cleanYear(value: unknown) {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(numeric) || numeric < 0 || numeric > 3000) return undefined;
  return numeric;
}

function cleanConfidence(value: unknown) {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.min(100, Math.round(numeric)));
}

function cleanTags(value: unknown) {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .map((tag) => String(tag ?? "").trim())
        .filter(Boolean)
        .map((tag) => tag.slice(0, 60)),
    ),
  ).slice(0, 12);
}

export function normalizeRecognitionCandidate(input: unknown): AiRecognitionCandidate {
  const record = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const name = cleanOptionalText(String(record.name ?? ""));
  if (!name) throw new Error("AI candidate name is required.");

  return {
    name,
    brand: cleanOptionalText(typeof record.brand === "string" ? record.brand : undefined),
    series: cleanOptionalText(typeof record.series === "string" ? record.series : undefined),
    modelNo: cleanOptionalText(typeof record.modelNo === "string" ? record.modelNo : undefined),
    year: cleanYear(record.year),
    description: cleanOptionalText(
      typeof record.description === "string" ? record.description : undefined,
    ),
    tags: cleanTags(record.tags),
    confidence: cleanConfidence(record.confidence),
    reasoning: cleanOptionalText(typeof record.reasoning === "string" ? record.reasoning : undefined),
  };
}

export function normalizeRecognitionResult(input: unknown): AiRecognitionResult {
  const record = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return {
    summary: cleanOptionalText(typeof record.summary === "string" ? record.summary : undefined) ?? "",
    candidates: (Array.isArray(record.candidates) ? record.candidates : [])
      .slice(0, 5)
      .map(normalizeRecognitionCandidate),
  };
}
