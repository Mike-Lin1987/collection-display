import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { confirmAiRecognitionResult } from "@/lib/ai/runs";
import { aiConfirmResultRequestSchema } from "@/lib/ai/schemas";

export async function POST(request: Request) {
  const unauthorized = await assertAdminApi();
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL is not configured." }, { status: 503 });
  }

  try {
    const data = aiConfirmResultRequestSchema.parse(await request.json());
    if (data.decision === "create_new_item" || data.decision === "mark_duplicate") {
      return NextResponse.json(
        { error: "AI owned check cannot create or duplicate collection items." },
        { status: 400 },
      );
    }
    const result = await confirmAiRecognitionResult(data);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not confirm AI result." },
      { status: 400 },
    );
  }
}
