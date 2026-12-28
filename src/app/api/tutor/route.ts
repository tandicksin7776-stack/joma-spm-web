import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";

interface TutorBody {
  subject: string;
  form: string;
  chapter: string;
  language: string;
  question: string;
  correctOption: string;
  chosenOption?: string;
  explanation: string;
  followUp?: string;
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "tutor", 30, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: `Too many tutor requests. Try again in ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
    const body = (await req.json()) as TutorBody;
    const geminiKey = process.env.GEMINI_API_KEY;
    const isBm = String(body.language || "").toLowerCase().startsWith("bahasa");

    if (geminiKey) {
      try {
        const prompt = [
          `You are a friendly Malaysian SPM KSSM tutor for ${body.subject} (${body.form}, ${body.chapter}).`,
          `Reply in ${isBm ? "Bahasa Melayu" : "English"} in plain text (use Unicode math like x², √, ÷, → — NO LaTeX).`,
          `Give a super clear 3-step explanation of why the correct answer works and how to avoid the student's mistake.`,
          `Question: ${body.question}`,
          `Correct Answer: ${body.correctOption}`,
          body.chosenOption ? `Student picked: ${body.chosenOption}` : "",
          `Official Explanation: ${body.explanation}`,
          body.followUp ? `Student question: ${body.followUp}` : "",
        ]
          .filter(Boolean)
          .join("\n");

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.3, maxOutputTokens: 450 },
            }),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) return NextResponse.json({ mode: "ai", reply: String(text).trim() });
        }
      } catch (err) {
        console.warn("Gemini tutor fallback:", err);
      }
    }

    // Zero-key smart local breakdown
    const reply = isBm
      ? `Panduan Pantas (${body.chapter}):\n1. Fokus kata kunci soalan dan kenal pasti konsep KSSM yang diuji.\n2. Jawapan tepat ialah: ${body.correctOption}.\n3. Huraian teras: ${body.explanation}\n\nTip: Buka tab Nota & Rumus untuk mengulang kaji rumus utama bab ini.`
      : `Quick Step-by-Step Guide (${body.chapter}):\n1. Identify the command word and KSSM concept tested in the stem.\n2. The correct answer is: ${body.correctOption}.\n3. Core reasoning: ${body.explanation}\n\nTip: Check the Quick Notes & Formulas cheat sheet above to lock in the rule for this chapter.`;

    return NextResponse.json({ mode: "offline", reply });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate guidance." },
      { status: 500 }
    );
  }
}
