import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/auth";
import { deleteCategory, updateCategory } from "@/lib/categories";
import { isDatabaseConfigured } from "@/lib/db";

type Params = Promise<{ categoryId: string }>;

export async function PUT(request: Request, segmentData: { params: Params }) {
  const unauthorized = await assertAdminApi(request);
  if (unauthorized) return unauthorized;
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Sites D1 is not configured." }, { status: 503 });
  }

  try {
    const { categoryId } = await segmentData.params;
    const category = await updateCategory(categoryId, await request.json());
    return NextResponse.json({ category });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update category." },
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
    const { categoryId } = await segmentData.params;
    await deleteCategory(categoryId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "刪除分類失敗。" },
      { status: 400 },
    );
  }
}
