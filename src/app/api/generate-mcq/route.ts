import { NextResponse } from "next/server";
import { z } from "zod";
import { geminiGenerateObject, getAiStatus } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rateLimit";

export const maxDuration = 60;

interface GenMcqBody {
  subject: string;
  slug: string;
  form: string;
  chapter: string;
  language: string;
  difficulty?: string;
  count?: number;
  existingQuestions?: string[];
}

const McqSetSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(10),
        options: z.object({
          A: z.string().min(1),
          B: z.string().min(1),
          C: z.string().min(1),
          D: z.string().min(1),
        }),
        answer: z.enum(["A", "B", "C", "D"]),
        explanation: z.string().min(15),
        level: z.enum(["Knowledge", "Understanding", "Application", "HOTS"]),
        difficulty: z.enum(["Easy", "Medium", "Hard"]),
      })
    )
    .min(1)
    .max(5),
});

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "generate-mcq", 12, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: `Too many AI generation requests. Try again in ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = (await req.json()) as GenMcqBody;
    const count = Math.max(1, Math.min(5, Number(body.count || 5)));
    const isBm = String(body.language || "").toLowerCase().startsWith("bahasa");
    const chapterScope = body.chapter || `Mixed chapters from ${body.form}`;
    const diffReq =
      body.difficulty && body.difficulty !== "All"
        ? `Target difficulty: ${body.difficulty}.`
        : "Mix difficulties across Easy, Medium, and Hard (include at least 1 HOTS/KBAT question).";
    const avoidList = (body.existingQuestions || []).slice(0, 12);

    const ai = await geminiGenerateObject({
      instructions:
        `You are an expert Malaysian KPM SPM KSSM exam writer for ${body.subject} (${body.form}). ` +
        `Generate ${count} brand-new, high-accuracy, self-contained multiple-choice questions strictly within the official KPM KSSM syllabus (no KBSM/STPM content). ` +
        `Write strictly in ${isBm ? "Bahasa Melayu" : "English"}. ` +
        `Use plain text and Unicode math symbols ONLY (x², √, π, ÷, ×, →, ≤, ≥, Δ, θ, °C, ⁻¹) — NEVER raw LaTeX or Markdown asterisks. ` +
        `Every question must have 4 distinct, plausible options (A–D), exactly 1 unambiguously correct answer, and a concise 2–3 sentence explanation of why the right option is correct.`,
      prompt: [
        `Subject: ${body.subject}`,
        `Form: ${body.form}`,
        `Chapter: ${chapterScope}`,
        diffReq,
        avoidList.length
          ? `Do NOT repeat or closely paraphrase these existing questions:\n- ${avoidList.join("\n- ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
      schema: McqSetSchema,
      jsonFormatGuide: `Return JSON: {"questions": [{"question": "...", "options": {"A": "...", "B": "...", "C": "...", "D": "..."}, "answer": "A"|"B"|"C"|"D", "explanation": "...", "level": "Knowledge"|"Understanding"|"Application"|"HOTS", "difficulty": "Easy"|"Medium"|"Hard"}]}`,
      temperature: 0.55,
    });

    if (!ai) {
      const configured = getAiStatus().configured;
      return NextResponse.json(
        {
          needsKey: !configured,
          error: configured
            ? "Gemini AI is temporarily busy due to high demand — please click Generate again in a few seconds."
            : "Live Gemini AI is not active yet. Add a free GEMINI_API_KEY in Vercel Project Settings → Environment Variables (or add Vercel AI Gateway credits) to generate fresh unlimited AI questions.",
        },
        { status: 503 }
      );
    }

    const questions = ai.object.questions.map((q, i) => ({
      ...q,
      id: `ai-${body.slug}-${Date.now()}-${i}`,
      chapter: body.chapter || `${body.form} (AI Generated)`,
      form: body.form,
      source_pages: [],
      aiGenerated: true,
    }));

    return NextResponse.json({
      mode: "ai",
      model: ai.model,
      provider: ai.provider,
      questions,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate AI questions." },
      { status: 500 }
    );
  }
}
