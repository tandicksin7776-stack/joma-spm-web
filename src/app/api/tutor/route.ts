import { NextResponse } from "next/server";
import { geminiGenerateText } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rateLimit";

interface TutorTurn {
  role: "user" | "assistant";
  text: string;
}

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
  history?: TutorTurn[];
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
    const isBm = String(body.language || "").toLowerCase().startsWith("bahasa");
    const followUp = String(body.followUp || "").trim().slice(0, 400);
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

    const historyText = history.length
      ? `\n\nPREVIOUS CHAT:\n${history
          .map((t) => `${t.role === "user" ? "Student" : "Tutor"}: ${String(t.text).slice(0, 400)}`)
          .join("\n")}`
      : "";

    const ai = await geminiGenerateText({
      instructions:
        `You are a friendly, sharp Malaysian SPM KSSM tutor for ${body.subject} (${body.form}, ${body.chapter}). ` +
        `Reply in ${isBm ? "Bahasa Melayu" : "English"} in concise plain text (use Unicode math like x², √, π, ÷, ×, →, Δ — NEVER raw LaTeX or Markdown asterisks). ` +
        `Stay strictly aligned with the KPM KSSM syllabus.`,
      prompt: [
        `Question: ${body.question}`,
        `Correct Answer: ${body.correctOption}`,
        body.chosenOption ? `Student Picked: ${body.chosenOption}` : "",
        `Reference Explanation: ${body.explanation}`,
        historyText,
        followUp
          ? `\nStudent's Follow-up Question: ${followUp}\nAnswer clearly and directly in 2–5 short sentences.`
          : `\nGive a crystal-clear 3-step breakdown explaining why the correct answer works and how to avoid the trap in the chosen option.`,
      ]
        .filter(Boolean)
        .join("\n"),
      temperature: 0.3,
      maxOutputTokens: 500,
    });

    if (ai) {
      return NextResponse.json({ mode: "ai", model: ai.model, reply: ai.text });
    }

    // Zero-key offline fallback
    const reply = followUp
      ? isBm
        ? `Mod Luar Talian — Tip untuk "${followUp}":\nSemak jawapan tepat (${body.correctOption}) dan huraian: ${body.explanation}\n\n(Untuk sembang bebas AI Gemini, tambah GEMINI_API_KEY percuma dalam tetapan Vercel.)`
        : `Offline Mode — Guidance for "${followUp}":\nFocus on why ${body.correctOption} fits the KSSM rule: ${body.explanation}\n\n(Add a free GEMINI_API_KEY in Vercel Environment Variables to unlock interactive multi-turn Gemini AI tutoring.)`
      : isBm
        ? `Panduan Pantas (${body.chapter}):\n1. Fokus kata kunci soalan dan kenal pasti konsep KSSM yang diuji.\n2. Jawapan tepat ialah: ${body.correctOption}.\n3. Huraian teras: ${body.explanation}\n\nTip: Buka tab Notes & Formulas untuk mengulang kaji rumus utama bab ini.`
        : `Quick Step-by-Step Guide (${body.chapter}):\n1. Identify the command word and KSSM concept tested in the stem.\n2. The correct answer is: ${body.correctOption}.\n3. Core reasoning: ${body.explanation}\n\nTip: Check the Quick Notes & Formulas cheat sheet above to lock in the rule for this chapter.`;

    return NextResponse.json({ mode: "offline", reply });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate guidance." },
      { status: 500 }
    );
  }
}
