import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { buildSearchText } from "@/lib/search";
import { getDb } from "@/lib/db";
import { toItemView } from "@/lib/items";
import { normalizeRecognitionCandidate, type AiRecognitionCandidate } from "./schemas";

const runInclude = {
  category: true,
  confirmedItem: {
    select: { id: true, name: true, mainImageUrl: true },
  },
};

function asJsonArray(value: Prisma.JsonValue | null | undefined) {
  return Array.isArray(value) ? value : [];
}

export function toAiRecognitionRunView(
  run: Prisma.AiRecognitionRunGetPayload<{ include: typeof runInclude }>,
) {
  return {
    id: run.id,
    imageUrl: run.imageUrl,
    imageHash: run.imageHash,
    categoryId: run.categoryId,
    categoryName: run.category?.name ?? null,
    userHint: run.userHint,
    model: run.model,
    status: run.status,
    summary: run.summary,
    candidates: asJsonArray(run.candidates),
    matchedItems: asJsonArray(run.matchedItems),
    error: run.error,
    finalDecision: run.finalDecision,
    confirmedItemId: run.confirmedItemId,
    confirmedItem: run.confirmedItem,
    createdAt: run.createdAt.toISOString(),
    updatedAt: run.updatedAt.toISOString(),
  };
}

export type AiRecognitionRunView = ReturnType<typeof toAiRecognitionRunView>;

export async function getAiRecognitionRunById(id: string) {
  const run = await getDb().aiRecognitionRun.findUnique({
    where: { id },
    include: runInclude,
  });
  return run ? toAiRecognitionRunView(run) : null;
}

function candidateToItemInput(
  candidate: AiRecognitionCandidate,
  options: {
    categoryId: string;
    imageUrl: string;
    imageHash?: string | null;
    duplicateOfItemId?: string | null;
  },
) {
  const tags = candidate.tags ?? [];
  return {
    categoryId: options.categoryId,
    name: candidate.name,
    brand: candidate.brand || null,
    series: candidate.series || null,
    modelNo: candidate.modelNo || null,
    year: candidate.year || null,
    description: candidate.description || null,
    mainImageUrl: options.imageUrl,
    imageHash: options.imageHash || null,
    purchaseDate: null,
    purchaseLocation: null,
    price: null,
    currency: "TWD",
    status: "收藏中",
    quantity: 1,
    isDuplicate: Boolean(options.duplicateOfItemId),
    duplicateOfItemId: options.duplicateOfItemId || null,
    aiIdentified: true,
    aiIdentificationConfidence: candidate.confidence,
    aiLastCheckedAt: new Date(),
    searchText: buildSearchText({
      name: candidate.name,
      brand: candidate.brand,
      series: candidate.series,
      modelNo: candidate.modelNo,
      year: candidate.year,
      categoryId: options.categoryId,
      status: "收藏中",
      description: candidate.description,
      tags,
    }),
    images: {
      create: [],
    },
    itemTags: {
      create: tags.map((tagName) => ({
        tag: {
          connectOrCreate: {
            where: { name: tagName },
            create: { name: tagName },
          },
        },
      })),
    },
  };
}

export async function confirmAiRecognitionResult(input: {
  recognitionRunId: string;
  decision: "create_new_item" | "link_existing_item" | "mark_duplicate" | "discard";
  candidate?: unknown;
  existingItemId?: string | null;
  categoryId?: string | null;
}) {
  const db = getDb();
  const run = await db.aiRecognitionRun.findUnique({ where: { id: input.recognitionRunId } });
  if (!run) throw new Error("Recognition run not found.");

  if (input.decision === "discard") {
    const updated = await db.aiRecognitionRun.update({
      where: { id: run.id },
      data: { finalDecision: "discard" },
      include: runInclude,
    });
    return { run: toAiRecognitionRunView(updated), item: null };
  }

  if (input.decision === "link_existing_item") {
    if (!input.existingItemId) throw new Error("existingItemId is required.");
    const updated = await db.aiRecognitionRun.update({
      where: { id: run.id },
      data: { finalDecision: "link_existing_item", confirmedItemId: input.existingItemId },
      include: runInclude,
    });
    return { run: toAiRecognitionRunView(updated), item: null };
  }

  const candidate = normalizeRecognitionCandidate(input.candidate);
  const categoryId = input.categoryId || run.categoryId;
  if (!categoryId) throw new Error("categoryId is required to create an item.");

  const duplicateOfItemId =
    input.decision === "mark_duplicate" ? input.existingItemId || null : null;
  if (input.decision === "mark_duplicate" && !duplicateOfItemId) {
    throw new Error("existingItemId is required to mark a duplicate.");
  }

  const result = await db.$transaction(async (tx) => {
    const item = await tx.item.create({
      data: candidateToItemInput(candidate, {
        categoryId,
        imageUrl: run.imageUrl,
        imageHash: run.imageHash,
        duplicateOfItemId,
      }),
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
        duplicateOfItem: { select: { id: true, name: true, mainImageUrl: true } },
        itemTags: { include: { tag: true } },
      },
    });

    const updatedRun = await tx.aiRecognitionRun.update({
      where: { id: run.id },
      data: {
        finalDecision: input.decision,
        confirmedItemId: item.id,
      },
      include: runInclude,
    });

    return { item, run: updatedRun };
  });

  return {
    item: toItemView(result.item),
    run: toAiRecognitionRunView(result.run),
  };
}
