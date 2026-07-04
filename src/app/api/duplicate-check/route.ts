import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { checkDuplicateItem, saveDuplicateCheck } from "@/lib/duplicate";

export async function POST(request: Request) {
  const unauthorized = await assertAdminApi();
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL is not configured." }, { status: 503 });
  }

  try {
    const input = await request.json();
    const candidates = await checkDuplicateItem(input);
    const record = await saveDuplicateCheck(input, candidates);
    return NextResponse.json({ duplicateCheckId: record.id, candidates });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not check duplicates." },
      { status: 400 },
    );
  }
}
