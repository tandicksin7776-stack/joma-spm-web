import { connection, NextResponse } from "next/server";
import { getAiStatus } from "@/lib/gemini";

export async function GET() {
  await connection();
  return NextResponse.json(getAiStatus(), {
    headers: { "Cache-Control": "no-store" },
  });
}
