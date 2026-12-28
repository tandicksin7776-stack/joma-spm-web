import { NextResponse } from "next/server";
import { getAiStatus } from "@/lib/gemini";

export async function GET() {
  return NextResponse.json(getAiStatus());
}
