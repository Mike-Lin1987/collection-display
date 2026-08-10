import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/auth";
import { uploadMigrationImage } from "@/lib/migration";

export async function POST(request: Request) {
  const unauthorized = await assertAdminApi(request);
  if (unauthorized) return unauthorized;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const imageKey = formData.get("imageKey");
    const sha256 = formData.get("sha256");
    if (!(file instanceof File) || typeof imageKey !== "string" || typeof sha256 !== "string") {
      return NextResponse.json({ error: "搬移圖片資料不完整。" }, { status: 400 });
    }

    const url = await uploadMigrationImage(imageKey, file, sha256);
    return NextResponse.json({ url });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "搬移圖片無法上傳。" },
      { status: 400 },
    );
  }
}
