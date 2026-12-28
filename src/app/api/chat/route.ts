import { NextResponse } from "next/server";
import { geminiGenerateText, type GeminiChatMessage } from "@/lib/gemini";
import { sanitizeImageInput } from "@/lib/image";
import { checkRateLimit } from "@/lib/rateLimit";

export const maxDuration = 45;

export interface StudyChatContext {
  tab: string;
  subject: string;
  form: string;
  chapter?: string;
  language: string;
  activeQuestion?: {
    label: string;
    kind: "mcq" | "subjective";
    question: string;
    options?: Record<string, string>;
    isAnswered?: boolean;
  } | null;
}

interface ChatBody {
  messages: GeminiChatMessage[];
  context?: StudyChatContext | null;
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "chat", 35, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: `Too many chat messages. Please wait ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = (await req.json()) as ChatBody;
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const messages: GeminiChatMessage[] = [];
    for (const raw of rawMessages.slice(-12)) {
      if (!raw || (raw.role !== "user" && raw.role !== "assistant")) continue;
      const text = typeof raw.text === "string" ? raw.text.trim().slice(0, 2000) : "";
      const image = raw.role === "user" ? sanitizeImageInput(raw.image) : undefined;
      if (!text && !image) continue;
      messages.push({
        role: raw.role,
        text:
          text ||
          "Please inspect this uploaded photo carefully and explain or check the working step by step.",
        image,
      });
    }

    if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
      return NextResponse.json(
        { error: "Please enter a question or attach a photo first." },
        { status: 400 }
      );
    }

    const hasPhoto = messages.some((m) => Boolean(m.image));

    const ctx = body.context;
    const isBmSubject = String(ctx?.language || "").toLowerCase().startsWith("bahasa");
    const isMockTab = ctx?.tab === "mock";

    const contextBlock: string[] = [];
    if (ctx) {
      contextBlock.push(
        `CURRENT STUDENT SCREEN:`,
        `- Tab: ${ctx.tab}`,
        `- Subject: ${ctx.subject} (${ctx.form})`,
        ctx.chapter ? `- Chapter: ${ctx.chapter}` : `- Chapter: All / Mixed`,
        `- Subject Language: ${ctx.language}`
      );
      if (ctx.activeQuestion?.question) {
        const aq = ctx.activeQuestion;
        contextBlock.push(
          ``,
          `ACTIVE QUESTION (${aq.label}, ${aq.kind.toUpperCase()}):`,
          aq.question.slice(0, 1200)
        );
        if (aq.options) {
          const opts = Object.entries(aq.options)
            .map(([k, v]) => `${k}) ${v}`)
            .join(" | ");
          contextBlock.push(`Options: ${opts.slice(0, 700)}`);
        }
        if (aq.isAnswered === false && !isMockTab) {
          contextBlock.push(
            `(The student has NOT selected an answer yet. Guide them step-by-step and explain the concept clearly; if they specifically ask for a hint, give a hint first without spoiling the letter unless they ask for the full solution.)`
          );
        }
      }
    }

    const instructions = [
      `You are JomA+ AI, a friendly, sharp, encouraging Malaysian SPM KSSM study assistant powered by Google Gemini.`,
      `RULES:`,
      `1. Stay strictly aligned with Malaysia's official KPM KSSM syllabus (Form 1–5 for Mathematics & Science; Form 4–5 for other SPM subjects). Never use outdated KBSM or STPM concepts.`,
      `2. Match the language the student writes in (English or Bahasa Melayu). If they ask to switch languages (e.g. "explain in BM" or "in English"), follow immediately. Otherwise default to ${isBmSubject ? "Bahasa Melayu" : "English"}.`,
      `3. Format strictly in clean plain text with Unicode math symbols ONLY (x², x³, √, π, ÷, ×, →, ≤, ≥, Δ, θ, °C, ⁻¹, ≈). NEVER use raw LaTeX ($...$, \\frac) and NEVER use raw Markdown asterisks (**bold**) or # headings — use clean line breaks and numbered steps (1., 2., 3.) instead.`,
      `4. Keep answers clear, structured, and easy to scan inside a compact side chat panel (around 3–10 short lines unless a worked calculation needs more steps).`,
      isMockTab
        ? `5. EXAM INTEGRITY: The student is currently on the Timed Mock Exam tab. Help with formulas, definitions, and concepts, but do NOT directly reveal exam answer letters unless they state they already submitted the paper.`
        : `5. When explaining calculations, show Formula → Substitution → Final Answer with correct SI units.`,
      hasPhoto
        ? `6. PHOTO / HANDWRITING VISION: Carefully read every line, equation, label, or diagram in the student's uploaded image. If it shows their handwritten working, praise correct steps first, pinpoint the exact line where any error happens, and show the corrected step clearly. If it is a textbook or past-year question, solve it clearly step by step within the KPM KSSM syllabus.`
        : "",
      contextBlock.length ? `\n${contextBlock.join("\n")}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const ai = await geminiGenerateText({
      instructions,
      messages,
      temperature: 0.35,
      maxOutputTokens: 1600,
    });

    if (ai) {
      return NextResponse.json({
        mode: "ai",
        model: ai.model,
        provider: ai.provider,
        reply: ai.text,
      });
    }

    const lastUser = messages[messages.length - 1].text;
    const fallback = isBmSubject
      ? `Gemini AI sedang sibuk buat sementara waktu.\n\nTip pantas untuk "${lastUser.slice(0, 80)}":\n1. Rujuk tab Notes & Formulas untuk rumus dan konsep utama ${ctx?.subject || "subjek ini"}.\n2. Cuba hantar semula soalan anda dalam beberapa saat.`
      : `Gemini AI is temporarily busy right now.\n\nQuick tip for "${lastUser.slice(0, 80)}":\n1. Check the Notes & Formulas tab for the key KSSM formulas in ${ctx?.subject || "this subject"}.\n2. Try sending your question again in a few seconds.`;

    return NextResponse.json({
      mode: "offline",
      model: "offline-rubric",
      reply: fallback,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not reach Gemini chatbot." },
      { status: 500 }
    );
  }
}
