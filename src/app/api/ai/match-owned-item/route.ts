import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { assertAdminApi } from "@/lib/auth";
import { isDatabaseConfigured, getDb } from "@/lib/db";
import { matchOwnedItems } from "@/lib/ai/matchOwnedItem";
import { aiMatchOwnedItemRequestSchema } from "@/lib/ai/schemas";

function toInputJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function POST(request: Request) {
  const unauthorized = await assertAdminApi();
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL is not configured." }, { status: 503 });
  }

  try {
    const data = aiMatchOwnedItemRequestSchema.parse(await request.json());
    const matches = await matchOwnedItems(data.candidate, {
      categoryId: data.categoryId,
      imageHash: data.imageHash,
    });

    if (data.recognitionRunId) {
      await getDb().aiRecognitionRun.update({
        where: { id: data.recognitionRunId },
        data: { matchedItems: toInputJson(matches) },
      });
    }

    return NextResponse.json({ matches });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not match owned items." },
      { status: 400 },
    );
  }
}
