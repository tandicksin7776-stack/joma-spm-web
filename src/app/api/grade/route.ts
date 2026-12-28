import { NextResponse } from "next/server";
import { z } from "zod";
import { geminiGenerateObject, type GeminiImageInput } from "@/lib/gemini";
import { markSubjectiveOffline } from "@/lib/grader";
import { sanitizeImageInput } from "@/lib/image";
import { checkRateLimit } from "@/lib/rateLimit";
import type { MarkResult } from "@/lib/types";

export const maxDuration = 45;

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
  answerImage?: GeminiImageInput | null;
}

const GradeSchema = z.object({
  score: z.number().int().min(0),
  part_scores: z.array(z.string()),
  points_earned: z.array(z.string()),
  points_missed: z.array(z.string()),
  feedback: z.string().min(1),
});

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
    const answerImage = sanitizeImageInput(body.answerImage);
    if (!answer && !answerImage) {
      return NextResponse.json(
        { error: "Please write an answer or upload a photo of your handwritten working first." },
        { status: 400 }
      );
    }

    const total = Math.max(1, Number(body.question?.total_marks || 10));
    const isBm = String(body.language || "").toLowerCase().startsWith("bahasa");

    const ai = await geminiGenerateObject({
      instructions:
        `You are an official Malaysian SPM KSSM examiner for ${body.subject} (${body.form}). ` +
        `Mark the student's answer strictly and semantically against the official marking scheme (maximum ${total} marks). ` +
        (answerImage
          ? `The student attached a photo of their handwritten answer / working / diagram. Read the handwritten photo thoroughly (plus any typed text) and award marks for every valid step, formula, diagram label, and final answer shown in the photo. `
          : "") +
        `Award marks for valid paraphrasing/synonyms of scheme points, and do NOT award marks for random keyword stuffing without correct meaning. ` +
        `Write all feedback in ${isBm ? "Bahasa Melayu" : "English"} using plain text and Unicode math symbols (NO LaTeX).`,
      prompt: [
        `QUESTION (${total} marks):\n${body.question.question}`,
        "",
        `OFFICIAL MARKING SCHEME:\n${(body.question.marking_scheme || []).join("\n")}`,
        body.question.model_answer ? `\nMODEL ANSWER:\n${body.question.model_answer}` : "",
        "",
        answer
          ? `STUDENT TYPED ANSWER:\n${answer}`
          : "STUDENT ANSWER: See attached handwritten working photo.",
      ].join("\n"),
      image: answerImage,
      schema: GradeSchema,
      jsonFormatGuide: `Return JSON matching: {"score": integer 0..${total}, "part_scores": ["(a) 2/2", ...], "points_earned": ["..."], "points_missed": ["..."], "feedback": "concise examiner feedback"}`,
      temperature: 0.1,
    });

    if (ai) {
      const cleanList = (arr: string[]) =>
        arr.map((s) => s.trim()).filter((s) => s && s !== "-" && s.toLowerCase() !== "none");
      const result: MarkResult = {
        score: Math.max(0, Math.min(total, ai.object.score)),
        total_marks: total,
        part_scores: ai.object.part_scores,
        points_earned: cleanList(ai.object.points_earned),
        points_missed: cleanList(ai.object.points_missed),
        feedback: ai.object.feedback,
        mode: "ai",
        model: ai.model,
      };
      return NextResponse.json(result);
    }

    if (!answer && answerImage) {
      return NextResponse.json(
        {
          error:
            "Gemini Vision is temporarily busy and could not read your handwritten photo. Please try submitting again in a few seconds.",
        },
        { status: 503 }
      );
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
