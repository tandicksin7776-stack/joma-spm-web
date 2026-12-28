import { NextResponse } from "next/server";
import { markSubjectiveOffline } from "@/lib/grader";
import { checkRateLimit } from "@/lib/rateLimit";
import type { MarkResult } from "@/lib/types";

interface GradeBody {
  subject: string;
  form: string;
  language: string;
  question: {
    question: string;
    total_marks: number;
    marking_scheme: string[];
    model_answer?: string;
  };
  studentAnswer: string;
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "grade", 25, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: `Too many marking requests. Try again in ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
    const body = (await req.json()) as GradeBody;
    const answer = String(body.studentAnswer || "").trim().slice(0, 10000);
    if (!answer) {
      return NextResponse.json({ error: "Please write an answer first." }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      try {
        const aiResult = await gradeWithGemini(geminiKey, body, answer);
        return NextResponse.json(aiResult);
      } catch (err) {
        console.warn("Gemini grading fallback to offline rubric:", err);
      }
    }

    const offline = markSubjectiveOffline(body.language || "English", body.question, answer);
    return NextResponse.json(offline);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not mark answer." },
      { status: 500 }
    );
  }
}

async function gradeWithGemini(apiKey: string, body: GradeBody, answer: string): Promise<MarkResult> {
  const total = Math.max(1, Number(body.question.total_marks || 10));
  const isBm = String(body.language || "").toLowerCase().startsWith("bahasa");
  const prompt = [
    `You are an official Malaysian SPM KSSM examiner for ${body.subject} (${body.form}).`,
    `Mark the student's answer strictly against the provided SPM marking scheme (maximum ${total} marks).`,
    `Respond in ${isBm ? "Bahasa Melayu" : "English"} ONLY as valid JSON with keys:`,
    `score (integer 0..${total}), total_marks (${total}), part_scores (string[] like "(a) 2/2"), points_earned (string[]), points_missed (string[]), feedback (concise constructive string).`,
    "",
    `QUESTION:\n${body.question.question}`,
    "",
    `MARKING SCHEME:\n${(body.question.marking_scheme || []).join("\n")}`,
    "",
    `STUDENT ANSWER:\n${answer}`,
  ].join("\n");

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty Gemini response");
  const parsed = JSON.parse(text) as Partial<MarkResult>;
  return {
    score: Math.max(0, Math.min(total, Math.round(Number(parsed.score ?? 0)))),
    total_marks: total,
    part_scores: Array.isArray(parsed.part_scores) ? parsed.part_scores.map(String) : [],
    points_earned: Array.isArray(parsed.points_earned) ? parsed.points_earned.map(String) : [],
    points_missed: Array.isArray(parsed.points_missed) ? parsed.points_missed.map(String) : [],
    feedback: String(parsed.feedback || ""),
    mode: "ai",
  };
}
