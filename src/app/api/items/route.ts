import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { createItem, searchItems } from "@/lib/items";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL is not configured." }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const items = await searchItems(searchParams.get("q") || undefined);
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const unauthorized = await assertAdminApi();
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL is not configured." }, { status: 503 });
  }

  try {
    const item = await createItem(await request.json());
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create item." },
      { status: 400 },
    );
  }
}
