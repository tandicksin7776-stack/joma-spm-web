import { connection, NextResponse } from "next/server";
import { getAiStatus } from "@/lib/gemini";

export async function GET(req: Request) {
  await connection();
  return NextResponse.json(getAiStatus(req.headers), {
    headers: { "Cache-Control": "no-store" },
  });
}
