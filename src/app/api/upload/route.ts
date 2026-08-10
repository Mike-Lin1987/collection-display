import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/auth";
import { uploadItemImage } from "@/lib/blob";

export async function POST(request: Request) {
  const unauthorized = await assertAdminApi(request);
  if (unauthorized) return unauthorized;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file." }, { status: 400 });
    }

    const url = await uploadItemImage(file, file.name);
    return NextResponse.json({ url });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not upload file." },
      { status: 400 },
    );
  }
}
