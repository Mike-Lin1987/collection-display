import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { deleteItem, getItemById, updateItem } from "@/lib/items";

type Params = Promise<{ itemId: string }>;

export async function GET(_request: Request, segmentData: { params: Params }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Sites D1 is not configured." }, { status: 503 });
  }

  const { itemId } = await segmentData.params;
  const item = await getItemById(itemId);
  if (!item) return NextResponse.json({ error: "Item not found." }, { status: 404 });
  return NextResponse.json({ item });
}

export async function PUT(request: Request, segmentData: { params: Params }) {
  const unauthorized = await assertAdminApi(request);
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Sites D1 is not configured." }, { status: 503 });
  }

  try {
    const { itemId } = await segmentData.params;
    const item = await updateItem(itemId, await request.json());
    return NextResponse.json({ item });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update item." },
      { status: 400 },
    );
  }
}

export async function DELETE(request: Request, segmentData: { params: Params }) {
  const unauthorized = await assertAdminApi(request);
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Sites D1 is not configured." }, { status: 503 });
  }

  try {
    const { itemId } = await segmentData.params;
    await deleteItem(itemId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "刪除收藏品失敗。" },
      { status: 400 },
    );
  }
}
