import { NextResponse } from "next/server";
import { z } from "zod";
import { geminiGenerateObject } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rateLimit";

export const maxDuration = 45;

interface OralGradeBody {
  subject: "bm" | "english";
  paperCode: string;
  partLabel: string;
  maxMarks: number;
  title: string;
  stimulusPassage?: string;
  cuePoints?: string[];
  mindMapNodes?: string[];
  questions: string[];
  transcript: string;
  durationSec?: number;
}

const OralGradeSchema = z.object({
  totalScore: z.number().int().min(0),
  bandLabel: z.string().min(2),
  criteria: z
    .array(
      z.object({
        name: z.string().min(2),
        score: z.number().int().min(0),
        max: z.number().int().min(1),
        comment: z.string().min(5),
      })
    )
    .min(3)
    .max(5),
  strengths: z.array(z.string().min(3)).min(1).max(4),
  improvements: z.array(z.string().min(3)).min(1).max(4),
  sentenceUpgrades: z
    .array(
      z.object({
        original: z.string().min(2),
        upgraded: z.string().min(3),
      })
    )
    .max(3),
  modelAnswer: z.string().min(30),
  followUpQuestion: z.string().min(8),
});

export interface OralGradeResult extends z.infer<typeof OralGradeSchema> {
  maxMarks: number;
  wordCount: number;
  wpm: number | null;
  mode: "ai" | "offline";
  model?: string;
}

function buildOfflineOralResult(body: OralGradeBody, words: number, wpm: number | null): OralGradeResult {
  const isBm = body.subject === "bm";
  const max = Math.max(10, Number(body.maxMarks || (isBm ? 40 : 24)));
  const ratio = Math.min(0.78, Math.max(0.25, words / (isBm ? 140 : 120)));
  const totalScore = Math.round(max * ratio);
  const pct = Math.round((totalScore / max) * 100);

  if (isBm) {
    const eachMax = Math.round(max / 4);
    const eachScore = Math.min(eachMax, Math.round(eachMax * ratio));
    return {
      totalScore: eachScore * 4,
      maxMarks: eachMax * 4,
      bandLabel: pct >= 75 ? "Baik / Cemerlang (Anggaran Luar Talian)" : "Memuaskan (Anggaran Luar Talian)",
      criteria: [
        { name: "Tatabahasa & Kosa Kata", score: eachScore, max: eachMax, comment: "Pelbagaikan kosa kata luas dan ayat majmuk." },
        { name: "Sebutan, Intonasi & Nada", score: eachScore, max: eachMax, comment: "Pastikan sebutan baku jelas dan nada yakin." },
        { name: "Kefasihan", score: eachScore, max: eachMax, comment: "Gunakan penanda wacana untuk kelancaran idea." },
        { name: "Bermakna (Isi & KBAT)", score: eachScore, max: eachMax, comment: "Sertakan contoh konkrit dan peribahasa sesuai." },
      ],
      strengths: [`Anda telah menuturkan ${words} patah perkataan berkaitan tajuk "${body.title}".`],
      improvements: [
        "Pastikan setiap soalan (termasuk soalan KBAT) dijawab lengkap dengan isi, huraian, dan contoh.",
        "Masukkan sekurang-kurangnya satu peribahasa atau ungkapan menarik untuk mencapai tahap Cemerlang.",
      ],
      sentenceUpgrades: [],
      modelAnswer:
        "Pada hemat saya, isu ini amat penting untuk ditangani bersama. Hal ini dikatakan demikian kerana generasi muda merupakan pemangkin masa hadapan negara. Sebagai contoh, pihak sekolah dan keluarga perlu bekerjasama bak kata peribahasa 'berat sama dipikul, ringan sama dijinjing'. Kesimpulannya, amalan positif mesti dimulakan sejak bangku sekolah.",
      followUpQuestion: "Bolehkah anda berikan satu contoh pengalaman sebenar yang berkait dengan tajuk ini?",
      wordCount: words,
      wpm,
      mode: "offline",
    };
  }

  const eachScore = Math.min(6, Math.max(2, Math.round(6 * ratio)));
  return {
    totalScore: eachScore * 4,
    maxMarks: 24,
    bandLabel: pct >= 75 ? "CEFR B2 (Offline Estimate)" : "CEFR B1 (Offline Estimate)",
    criteria: [
      { name: "Grammar", score: eachScore, max: 6, comment: "Mix simple and complex sentences with accurate tenses." },
      { name: "Vocabulary", score: eachScore, max: 6, comment: "Use topic-specific B2/C1 words instead of basic adjectives." },
      { name: "Communicative Competence", score: eachScore, max: 6, comment: "Link ideas smoothly using discourse markers." },
      { name: "Task Fulfilment", score: eachScore, max: 6, comment: "Address all bullet points and give clear reasons." },
    ],
    strengths: [`You delivered a ${words}-word spoken response addressing "${body.title}".`],
    improvements: [
      "Extend every point with a clear reason and a real-life example.",
      "Use natural linking expressions like 'First and foremost', 'On the other hand', and 'Ultimately'.",
    ],
    sentenceUpgrades: [],
    modelAnswer:
      "I would like to share my thoughts on this topic. First and foremost, it plays a pivotal role in shaping teenagers' daily habits. For instance, taking small, consistent steps at school can build confidence and teamwork. On balance, I firmly believe that starting early brings lasting benefits for our future.",
    followUpQuestion: "What is one challenge students might face here, and how would you overcome it?",
    wordCount: words,
    wpm,
    mode: "offline",
  };
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "oral-grade", 20, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: `Too many oral marking requests. Try again in ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = (await req.json()) as OralGradeBody;
    const transcript = String(body.transcript || "").trim().slice(0, 8000);
    if (!transcript || transcript.split(/\s+/).length < 5) {
      return NextResponse.json(
        { error: "Please speak or type at least a full sentence (5+ words) before submitting for marking." },
        { status: 400 }
      );
    }

    const isBm = body.subject === "bm";
    const maxMarks = Math.max(10, Number(body.maxMarks || (isBm ? 40 : 24)));
    const words = transcript.split(/\s+/).filter(Boolean).length;
    const durationSec = Number(body.durationSec || 0);
    const wpm = durationSec >= 5 ? Math.round((words / durationSec) * 60) : null;

    const rubricGuide = isBm
      ? `Official KPM SPM Bahasa Melayu 1103/3 (${body.partLabel}, max ${maxMarks} marks). Use EXACTLY 4 criteria summing to ${maxMarks} marks:
1. Tatabahasa & Kosa Kata (max ${Math.round(maxMarks / 4)})
2. Sebutan, Intonasi & Penyampaian (max ${Math.round(maxMarks / 4)}) — infer clarity, phrasing & sentence flow from spoken transcript
3. Kefasihan & Kesinambungan Idea (max ${Math.round(maxMarks / 4)})
4. Bermakna: Ketepatan Isi, Huraian & KBAT (max ${maxMarks - 3 * Math.round(maxMarks / 4)})
Set bandLabel to the appropriate KPM SPM level (e.g., "Cemerlang (A+)", "Kepujian (A-/B+)", "Baik (B/C+)", "Memuaskan (C/D)", or "Penguasaan Minimum").
Write ALL feedback, strengths, improvements, sentenceUpgrades, modelAnswer, and followUpQuestion strictly in natural, polished Bahasa Melayu (plain text, NO Markdown asterisks).`
      : `Official KPM SPM English 1119/3 Speaking (${body.partLabel}, max 24 marks, CEFR-aligned). Use EXACTLY 4 criteria each out of 6 marks (sum = 24):
1. Grammar (max 6)
2. Vocabulary (max 6)
3. Communicative Competence (max 6) — coherence, fluency, discourse markers
4. Task Fulfilment & Idea Depth (max 6) — addressing all prompts/cue points with reasons & examples
Set bandLabel to the matching CEFR & SPM level (e.g., "CEFR C1 · Distinction (A+)", "CEFR B2 High · Credit (A)", "CEFR B2 · Credit (A-/B+)", "CEFR B1 · Pass (B/C)", or "CEFR A2 · Needs Practice").
Write ALL feedback, strengths, improvements, sentenceUpgrades, modelAnswer, and followUpQuestion in clear, natural English (plain text, NO Markdown asterisks).`;

    const ai = await geminiGenerateObject({
      instructions:
        `You are an official Malaysian KPM SPM Oral Examiner (${body.paperCode}). ` +
        `Evaluate the candidate's spoken transcript strictly, fairly, and constructively. ` +
        `Do NOT give inflated scores for short, off-topic, or one-sentence answers; reward complete answers that address every prompt with reasons, examples, and rich vocabulary/peribahasa. ` +
        `${rubricGuide}`,
      prompt: [
        `EXAM TASK: ${body.paperCode} · ${body.partLabel} · ${body.title}`,
        body.stimulusPassage ? `\nSTIMULUS PASSAGE:\n${body.stimulusPassage}` : "",
        body.cuePoints?.length ? `\nCUE CARD BULLETS:\n- ${body.cuePoints.join("\n- ")}` : "",
        body.mindMapNodes?.length ? `\nMIND-MAP POINTS:\n- ${body.mindMapNodes.join("\n- ")}` : "",
        `\nQUESTIONS / PROMPTS:\n${(body.questions || []).join("\n")}`,
        "",
        `CANDIDATE SPOKEN TRANSCRIPT (${words} words${wpm ? `, ~${wpm} WPM` : ""}):\n${transcript}`,
      ]
        .filter(Boolean)
        .join("\n"),
      schema: OralGradeSchema,
      jsonFormatGuide:
        `Return strict JSON matching: {"totalScore": int 0..${maxMarks}, "bandLabel": "...", "criteria": [{"name": "...", "score": int, "max": int, "comment": "..."}], "strengths": ["..."], "improvements": ["..."], "sentenceUpgrades": [{"original": "...", "upgraded": "..."}], "modelAnswer": "concise A+ spoken model response ~90-140 words", "followUpQuestion": "1 natural examiner follow-up question"}`,
      temperature: 0.2,
    });

    if (ai) {
      const clampedCriteria = ai.object.criteria.map((c) => ({
        ...c,
        score: Math.max(0, Math.min(c.max, c.score)),
      }));
      const computedSum = clampedCriteria.reduce((acc, c) => acc + c.score, 0);
      const computedMax = clampedCriteria.reduce((acc, c) => acc + c.max, 0) || maxMarks;
      const result: OralGradeResult = {
        ...ai.object,
        criteria: clampedCriteria,
        totalScore: Math.max(0, Math.min(computedMax, computedSum)),
        maxMarks: computedMax,
        wordCount: words,
        wpm,
        mode: "ai",
        model: ai.model,
      };
      return NextResponse.json(result);
    }

    return NextResponse.json(buildOfflineOralResult(body, words, wpm));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not mark oral response." },
      { status: 500 }
    );
  }
}
