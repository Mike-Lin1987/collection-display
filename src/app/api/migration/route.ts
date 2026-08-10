import { NextResponse } from "next/server";
import { getMigrationSummary, importMigrationRecords, verifyMigration } from "@/lib/migration";

export async function GET() {
  return NextResponse.json({ summary: await getMigrationSummary() });
}

export async function POST(request: Request) {
  try {
    const expected = await importMigrationRecords(await request.json());
    return NextResponse.json({ expected });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "搬移資料無法匯入。" },
      { status: 400 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    return NextResponse.json({ report: await verifyMigration(await request.json()) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "搬移資料無法對帳。" },
      { status: 400 },
    );
  }
}
