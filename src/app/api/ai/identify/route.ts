import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { assertAdminApi } from "@/lib/auth";
import { isDatabaseConfigured, getDb } from "@/lib/db";
import { getOpenAIConfigStatus, getOpenAIModel } from "@/lib/ai/openai";
import { identifyItemFromImage } from "@/lib/ai/identifyItem";
import { matchOwnedItems } from "@/lib/ai/matchOwnedItem";
import { getOwnedCheckVerdict } from "@/lib/ai/ownedCheck";
import { aiIdentifyRequestSchema } from "@/lib/ai/schemas";
import { toAiRecognitionRunView } from "@/lib/ai/runs";

function toInputJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function POST(request: Request) {
  const unauthorized = await assertAdminApi();
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL is not configured." }, { status: 503 });
  }

  const config = getOpenAIConfigStatus();
  if (!config.configured) {
    return NextResponse.json(
      {
        error: config.message,
        code: "OPENAI_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  try {
    const data = aiIdentifyRequestSchema.parse(await request.json());
    const db = getDb();
    const category = data.categoryId
      ? await db.category.findUnique({ where: { id: data.categoryId } })
      : null;

    if (data.categoryId && !category) {
      return NextResponse.json({ error: "Category not found." }, { status: 400 });
    }

    const run = await db.aiRecognitionRun.create({
      data: {
        imageUrl: data.imageUrl,
        imageHash: data.imageHash || null,
        categoryId: data.categoryId || null,
        userHint: data.userHint || null,
        model: getOpenAIModel(),
        status: "pending",
        candidates: [],
      },
      include: {
        category: true,
        confirmedItem: { select: { id: true, name: true, mainImageUrl: true } },
      },
    });

    try {
      const result = await identifyItemFromImage({
        imageUrl: data.imageUrl,
        categoryName: category?.name,
        userHint: data.userHint,
      });
      const matchedItems = await Promise.all(
        result.candidates.map(async (candidate, index) => ({
          candidateIndex: index,
          candidateName: candidate.name,
          matches: await matchOwnedItems(candidate, {
            categoryId: data.categoryId,
            imageHash: data.imageHash,
          }),
        })),
      );
      const verdict = getOwnedCheckVerdict(matchedItems);

      const updatedRun = await db.aiRecognitionRun.update({
        where: { id: run.id },
        data: {
          status: "completed",
          summary: result.summary,
          candidates: toInputJson(result.candidates),
          matchedItems: toInputJson(matchedItems),
          rawResponse: toInputJson(result.rawResponse),
          finalDecision: verdict.status,
          confirmedItemId: verdict.bestItemId,
        },
        include: {
          category: true,
          confirmedItem: { select: { id: true, name: true, mainImageUrl: true } },
        },
      });

      return NextResponse.json({ run: toAiRecognitionRunView(updatedRun) }, { status: 201 });
    } catch (error) {
      const updatedRun = await db.aiRecognitionRun.update({
        where: { id: run.id },
        data: {
          status: "failed",
          error: error instanceof Error ? error.message : "AI identification failed.",
        },
        include: {
          category: true,
          confirmedItem: { select: { id: true, name: true, mainImageUrl: true } },
        },
      });

      return NextResponse.json(
        {
          error: updatedRun.error,
          run: toAiRecognitionRunView(updatedRun),
        },
        { status: 502 },
      );
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid identify request." },
      { status: 400 },
    );
  }
}
