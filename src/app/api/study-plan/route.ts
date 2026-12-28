import { NextResponse } from "next/server";
import { z } from "zod";
import { geminiGenerateObject } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rateLimit";

export const maxDuration = 45;

export interface CandidateChapter {
  slug: string;
  subjectName: string;
  form: string;
  chapter: string;
  accuracyPct?: number;
  answered?: number;
}

interface StudyPlanBody {
  daysUntilSpm: number;
  targetGrade: string;
  dailyMinutes: number;
  overallAccuracyPct: number | null;
  totalAnswered: number;
  mistakeCount: number;
  weakChapters: CandidateChapter[];
  priorityChapters: CandidateChapter[];
}

const StudyPlanSchema = z.object({
  headline: z.string().min(5),
  predictedGrade: z.string().min(1),
  readinessSummary: z.string().min(15),
  dailyTips: z.array(z.string().min(5)).min(2).max(4),
  days: z
    .array(
      z.object({
        day: z.number().int().min(1).max(7),
        theme: z.string().min(3),
        durationMin: z.number().int().min(10).max(240),
        tasks: z
          .array(
            z.object({
              subjectSlug: z.string().min(1),
              subjectName: z.string().min(1),
              form: z.string().min(1),
              chapter: z.string().min(1),
              action: z.enum(["practice", "notes", "mock"]),
              focus: z.string().min(5),
            })
          )
          .min(1)
          .max(3),
      })
    )
    .min(5)
    .max(7),
});

export type GeneratedStudyPlan = z.infer<typeof StudyPlanSchema> & {
  mode: "ai" | "offline";
  model?: string;
  generatedAt: string;
};

function buildOfflineFallback(
  body: StudyPlanBody,
  pool: CandidateChapter[]
): GeneratedStudyPlan {
  const acc = body.overallAccuracyPct;
  const predicted =
    acc === null
      ? "Not enough data yet (Start Day 1 diagnostic!)"
      : acc >= 90
        ? "A+ (Cemerlang Tertinggi)"
        : acc >= 80
          ? "A (Cemerlang Tinggi)"
          : acc >= 70
            ? "A- (Cemerlang)"
            : acc >= 65
              ? "B+ (Kepujian Tertinggi)"
              : acc >= 60
                ? "B (Kepujian Tinggi)"
                : acc >= 50
                  ? "C+ / C (Kepujian)"
                  : "D / E (Focus Weak Chapters First)";

  const safePool =
    pool.length > 0
      ? pool
      : [
          {
            slug: "mathematics",
            subjectName: "Mathematics",
            form: "Form 4",
            chapter: "1: Quadratic Functions and Equations in One Variable",
          },
        ];

  const days = Array.from({ length: 7 }, (_, i) => {
    const ch1 = safePool[i % safePool.length];
    const ch2 = safePool[(i + 1) % safePool.length];
    const isMockDay = i === 6;
    return {
      day: i + 1,
      theme: isMockDay
        ? "Timed SPM Mock & Mistake Sweep"
        : i < body.weakChapters.length
          ? `Repair Weak Spot: ${ch1.subjectName}`
          : `Core KSSM Sprint: ${ch1.subjectName}`,
      durationMin: body.dailyMinutes,
      tasks: isMockDay
        ? [
            {
              subjectSlug: ch1.slug,
              subjectName: ch1.subjectName,
              form: ch1.form,
              chapter: ch1.chapter,
              action: "mock" as const,
              focus: "Complete a timed 20-question Kertas 1 mock paper under exam timing.",
            },
            {
              subjectSlug: ch2.slug,
              subjectName: ch2.subjectName,
              form: ch2.form,
              chapter: ch2.chapter,
              action: "notes" as const,
              focus: "Review all formulas and exam tips for your weakest chapter.",
            },
          ]
        : [
            {
              subjectSlug: ch1.slug,
              subjectName: ch1.subjectName,
              form: ch1.form,
              chapter: ch1.chapter,
              action: "notes" as const,
              focus: "Lock in key KSSM formulas and examiner keywords before drilling.",
            },
            {
              subjectSlug: ch1.slug,
              subjectName: ch1.subjectName,
              form: ch1.form,
              chapter: ch1.chapter,
              action: "practice" as const,
              focus: "Complete a 5–10 MCQ sprint and clear any wrong answers immediately.",
            },
          ],
    };
  });

  return {
    headline: `${body.daysUntilSpm}-Day Road to ${body.targetGrade} · 7-Day Action Plan`,
    predictedGrade: predicted,
    readinessSummary:
      body.totalAnswered > 0
        ? `Based on ${body.totalAnswered} answered questions (${acc}% accuracy) and ${body.mistakeCount} saved mistakes, prioritize repairing your weakest chapters early in the week before locking in exam speed on Day 7.`
        : `You have ${body.daysUntilSpm} days until SPM targeting ${body.targetGrade}. Start with 10-minute formula revision followed by timed 5-question drills every day to build a mastery profile quickly.`,
    dailyTips: [
      "Revise Quick Notes & Formulas for 10 minutes before starting MCQs to boost retention.",
      "Always retry wrong questions in Review Mistakes within 24 hours (spaced repetition).",
      "Finish every week with at least one Timed Mock Exam under real SPM clock pressure.",
    ],
    days,
    mode: "offline",
    generatedAt: new Date().toISOString(),
  };
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "study-plan", 12, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: `Too many study plan requests. Try again in ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = (await req.json()) as StudyPlanBody;
    const daysUntilSpm = Math.max(1, Math.min(730, Number(body.daysUntilSpm || 60)));
    const dailyMinutes = Math.max(15, Math.min(240, Number(body.dailyMinutes || 60)));
    const targetGrade = String(body.targetGrade || "A").slice(0, 12);

    const weakList = Array.isArray(body.weakChapters) ? body.weakChapters.slice(0, 10) : [];
    const priorityList = Array.isArray(body.priorityChapters)
      ? body.priorityChapters.slice(0, 18)
      : [];

    const combinedMap = new Map<string, CandidateChapter>();
    for (const c of [...weakList, ...priorityList]) {
      if (!c?.slug || !c?.chapter) continue;
      const key = `${c.slug}|${c.form}|${c.chapter}`;
      if (!combinedMap.has(key)) combinedMap.set(key, c);
    }
    const pool = Array.from(combinedMap.values());

    const ai = await geminiGenerateObject({
      instructions:
        `You are an elite Malaysian SPM KSSM Academic Coach. ` +
        `Create a realistic, high-impact, personalized 7-day SPM revision plan tailored to the student's countdown, target grade, daily study budget, and actual weak chapters. ` +
        `CRITICAL: For every task in 'days', you MUST pick subjectSlug, subjectName, form, and chapter EXACTLY VERBATIM from the ALLOWED CHAPTERS list provided below so the app's 1-click drill buttons work. ` +
        `Use crisp plain text with Unicode math if needed — NO raw LaTeX or Markdown asterisks.`,
      prompt: [
        `STUDENT PROFILE:`,
        `- Days until SPM: ${daysUntilSpm}`,
        `- Target Grade: ${targetGrade}`,
        `- Daily Study Budget: ${dailyMinutes} minutes/day`,
        `- Questions Answered So Far: ${body.totalAnswered}`,
        `- Overall Accuracy: ${body.overallAccuracyPct !== null ? `${body.overallAccuracyPct}%` : "No attempts yet"}`,
        `- Unresolved Mistakes in Notebook: ${body.mistakeCount}`,
        "",
        weakList.length
          ? `WEAKEST CHAPTERS (PRIORITY REPAIR):\n${weakList
              .map(
                (w) =>
                  `- slug="${w.slug}" | subject="${w.subjectName}" | form="${w.form}" | chapter="${w.chapter}" (${w.accuracyPct ?? 0}% over ${w.answered ?? 0} Qs)`
              )
              .join("\n")}`
          : "WEAKEST CHAPTERS: None recorded yet — balance across priority SPM subjects.",
        "",
        `ALLOWED CHAPTERS (copy slug, subjectName, form, chapter verbatim):\n${pool
          .map(
            (c) =>
              `- slug="${c.slug}" | subjectName="${c.subjectName}" | form="${c.form}" | chapter="${c.chapter}"`
          )
          .join("\n")}`,
        "",
        `Generate a 7-day plan (Day 1 to Day 7). Include 2 focused tasks per day matching the ${dailyMinutes}-minute daily budget, mixing "notes", "practice", and at least 1 "mock" exam day (Day 6 or Day 7).`,
      ].join("\n"),
      schema: StudyPlanSchema,
      jsonFormatGuide:
        `Return JSON matching: {"headline": "...", "predictedGrade": "e.g. B+ (68%) → On track for A", "readinessSummary": "...", "dailyTips": ["...", "..."], "days": [{"day": 1, "theme": "...", "durationMin": 60, "tasks": [{"subjectSlug": "...", "subjectName": "...", "form": "...", "chapter": "...", "action": "practice"|"notes"|"mock", "focus": "..."}]}]}`,
      temperature: 0.35,
    });

    if (ai) {
      // Validate/snap every task to a real chapter in pool so 1-click drill never breaks
      const validLookup = new Map<string, CandidateChapter>();
      for (const c of pool) {
        validLookup.set(`${c.slug}|${c.chapter.toLowerCase()}`, c);
      }
      const sanitizedDays = ai.object.days.map((d, dIdx) => ({
        ...d,
        day: dIdx + 1,
        tasks: d.tasks.map((t, tIdx) => {
          const exact = validLookup.get(`${t.subjectSlug}|${t.chapter.toLowerCase()}`);
          if (exact) {
            return {
              ...t,
              subjectSlug: exact.slug,
              subjectName: exact.subjectName,
              form: exact.form,
              chapter: exact.chapter,
            };
          }
          const sameSubject = pool.find((c) => c.slug === t.subjectSlug);
          const fallback = sameSubject || pool[(dIdx + tIdx) % Math.max(1, pool.length)];
          return fallback
            ? {
                ...t,
                subjectSlug: fallback.slug,
                subjectName: fallback.subjectName,
                form: fallback.form,
                chapter: fallback.chapter,
              }
            : t;
        }),
      }));

      const plan: GeneratedStudyPlan = {
        ...ai.object,
        days: sanitizedDays,
        mode: "ai",
        model: ai.model,
        generatedAt: new Date().toISOString(),
      };
      return NextResponse.json(plan);
    }

    return NextResponse.json(buildOfflineFallback(body, pool));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate study plan." },
      { status: 500 }
    );
  }
}
