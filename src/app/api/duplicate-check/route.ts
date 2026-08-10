import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { checkDuplicateItem } from "@/lib/duplicate";

export async function POST(request: Request) {
  const unauthorized = await assertAdminApi(request);
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Sites D1 is not configured." }, { status: 503 });
  }

  try {
    const input = await request.json();
    const candidates = await checkDuplicateItem(input);
    return NextResponse.json({ candidates });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not check duplicates." },
      { status: 400 },
    );
  }
}
