"use client";

import { useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Home,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { compressImageFile, type CompressedImage } from "@/lib/image";
import type { PinnedQuestionContext } from "./GeminiChatSidebar";
import {
  EXAMINER_TIPS,
  QUICK_STARTS,
  formatElapsed,
  pagesText,
  shortChapter,
} from "@/lib/data";
import type {
  ChapterNote,
  ChapterStat,
  Difficulty,
  Letter,
  MarkResult,
  McqQuestion,
  SubjectMeta,
  SubjectiveQuestion,
} from "@/lib/types";
import { NoteCard } from "./NoteCard";
import { ScoreRing } from "./ScoreRing";

const LETTERS: Letter[] = ["A", "B", "C", "D"];

const DIFF_BADGE: Record<string, string> = {
  All: "✨ Mixed",
  Easy: "🟢 Easy",
  Medium: "🟡 Medium",
  Hard: "🔴 Hard",
};

function levelChipStyle(level: string): string {
  const low = level.toLowerCase();
  if (low.includes("hots") || low.includes("kbat"))
    return "bg-pink-50 border-pink-200 text-pink-800";
  if (low.includes("knowledge") || low.includes("pengetahuan"))
    return "bg-sky-50 border-sky-200 text-sky-800";
  if (low.includes("understanding") || low.includes("kefahaman"))
    return "bg-lime-50 border-lime-200 text-lime-800";
  if (low.includes("application") || low.includes("aplikasi"))
    return "bg-amber-50 border-amber-200 text-amber-800";
  return "bg-slate-100 border-slate-200 text-slate-700";
}

export interface ActiveQuizSession {
  id: string;
  kind: "mcq" | "subjective";
  subject: SubjectMeta;
  form: string;
  chapter: string;
  difficulty: Difficulty;
  bookLabel: string;
  startedAt: number;
  questions?: McqQuestion[];
  subjective?: SubjectiveQuestion;
  cheatNote?: ChapterNote | null;
  retryMode?: boolean;
  aiGenerated?: boolean;
  aiModel?: string;
}

interface TutorTurn {
  role: "user" | "assistant";
  text: string;
}

interface TutorThreadState {
  open: boolean;
  loading: boolean;
  mode?: string;
  model?: string;
  turns: TutorTurn[];
  draft: string;
}

interface PracticeViewProps {
  subjects: SubjectMeta[];
  selectedSubject: SubjectMeta;
  chapterStats: Record<string, ChapterStat>;
  bestStreak: number;
  session: ActiveQuizSession | null;
  answers: Record<number, Letter>;
  elapsedDone: number | null;
  markResult: MarkResult | null;
  submittedAnswer: string;
  submittedImage?: string | null;
  grading: boolean;
  onSelectSubjectTile: (slug: string) => void;
  onQuickStart: (slug: string, form: string, chapter: string) => void;
  onAnswerMcq: (qIndex: number, letter: Letter) => void;
  onSubmitSubjective: (answerText: string, answerImage?: CompressedImage | null) => void;
  onLoadAnother: () => void;
  onGenerateFreshAi: () => void;
  generatingAi: boolean;
  onTryAnotherChapterEssay: () => void;
  onRetryMissed: (missed: McqQuestion[]) => void;
  onOpenNotesFor: (slug: string, form: string, chapter: string) => void;
  onBackHome: () => void;
  onAskChatbot?: (q: PinnedQuestionContext) => void;
  compactGrid?: boolean;
}

export function PracticeView({
  subjects,
  selectedSubject,
  chapterStats,
  bestStreak,
  session,
  answers,
  elapsedDone,
  markResult,
  submittedAnswer,
  submittedImage,
  grading,
  onSelectSubjectTile,
  onQuickStart,
  onAnswerMcq,
  onSubmitSubjective,
  onLoadAnother,
  onGenerateFreshAi,
  generatingAi,
  onTryAnotherChapterEssay,
  onRetryMissed,
  onOpenNotesFor,
  onBackHome,
  onAskChatbot,
  compactGrid = false,
}: PracticeViewProps) {
  const tipIdx =
    selectedSubject.slug.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
    EXAMINER_TIPS.length;
  const [cheatOpen, setCheatOpen] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState("");
  const [draftPhoto, setDraftPhoto] = useState<CompressedImage | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [schemeOpen, setSchemeOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [tutorThreads, setTutorThreads] = useState<Record<number, TutorThreadState>>({});

  // Compute per-subject mastery percentage from persistent chapterStats
  function subjectMastery(slug: string): { answered: number; pct: number } {
    let ans = 0;
    let cor = 0;
    for (const [key, stat] of Object.entries(chapterStats)) {
      if (key.startsWith(`${slug}|`)) {
        ans += stat.answered;
        cor += stat.correct;
      }
    }
    return { answered: ans, pct: ans > 0 ? Math.round((cor / ans) * 100) : 0 };
  }

  async function sendTutorMessage(qIndex: number, q: McqQuestion, chosen: Letter, followUp?: string) {
    if (!session) return;
    const prevThread = tutorThreads[qIndex] || { open: true, loading: false, turns: [], draft: "" };
    const cleanFollowUp = (followUp ?? "").trim();
    const nextTurns: TutorTurn[] = cleanFollowUp
      ? [...prevThread.turns, { role: "user", text: cleanFollowUp }]
      : prevThread.turns;

    setTutorThreads((prev) => ({
      ...prev,
      [qIndex]: { ...prevThread, open: true, loading: true, turns: nextTurns, draft: "" },
    }));

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: session.subject.name,
          form: session.form,
          chapter: q.chapter,
          language: session.subject.language,
          question: q.question,
          correctOption: `${q.answer}) ${q.options[q.answer]}`,
          chosenOption: `${chosen}) ${q.options[chosen]}`,
          explanation: q.explanation,
          followUp: cleanFollowUp || undefined,
          history: prevThread.turns,
        }),
      });
      const data = await res.json();
      const replyText = String(data.reply || data.error || q.explanation);
      setTutorThreads((prev) => ({
        ...prev,
        [qIndex]: {
          open: true,
          loading: false,
          mode: data.mode,
          model: data.model,
          turns: [...nextTurns, { role: "assistant", text: replyText }],
          draft: "",
        },
      }));
    } catch {
      setTutorThreads((prev) => ({
        ...prev,
        [qIndex]: {
          open: true,
          loading: false,
          mode: "offline",
          turns: [...nextTurns, { role: "assistant", text: q.explanation }],
          draft: "",
        },
      }));
    }
  }

  // ---------- LANDING DASHBOARD ----------
  if (!session) {
    return (
      <div className="space-y-5 animate-rise">
        {/* Quick-Start 2x2 Sprints */}
        <section>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900">
              ⚡ Quick-start challenges
            </h2>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
              1-tap 5-question sprint
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {QUICK_STARTS.map((qs) => (
              <button
                key={qs.title}
                type="button"
                onClick={() => onQuickStart(qs.slug, qs.form, qs.chapter)}
                className="group flex flex-col items-start rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-slate-50/70 hover:shadow-sm cursor-pointer"
              >
                <div className="text-[15px] font-bold text-slate-900 group-hover:text-indigo-700">
                  {qs.icon} {qs.title}
                </div>
                <div className="mt-0.5 text-xs font-medium text-slate-500">
                  {qs.form} · 5 MCQs · Instant explanations
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 16 Subject Cards Grid */}
        <section>
          <div className="mb-1 flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900">
              👆 Tap a subject to start
            </h2>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
              {subjects.length} KSSM subjects
            </span>
          </div>
          <p className="mb-3 text-sm text-slate-500">
            Pick any subject below, then press <strong className="text-slate-800">Load</strong> in
            the builder on the left.
          </p>
          <div className={`grid grid-cols-2 gap-2.5 ${compactGrid ? "sm:grid-cols-3 2xl:grid-cols-4" : "sm:grid-cols-4"}`}>
            {subjects.map((s) => {
              const selected = s.slug === selectedSubject.slug;
              const span = s.forms.length === 5 ? "F1–F5" : "F4–F5";
              const m = subjectMastery(s.slug);
              return (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => onSelectSubjectTile(s.slug)}
                  style={{
                    borderLeftColor: s.accent,
                    borderColor: selected ? s.accent : undefined,
                    backgroundColor: selected ? s.tint : "#ffffff",
                    boxShadow: selected ? `0 0 0 2px ${s.accent}33` : undefined,
                  }}
                  className="flex min-h-[88px] flex-col justify-between rounded-2xl border border-l-[5px] border-slate-200 p-3 text-left shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
                >
                  <div>
                    <div className="text-[13.5px] font-bold leading-snug text-slate-900">
                      {s.icon} {s.short}
                    </div>
                    <div className="mt-0.5 text-[11.5px] font-medium text-slate-500">
                      {s.counts.chapters} ch · {span}
                    </div>
                  </div>
                  {m.answered > 0 && (
                    <div className="mt-2 w-full">
                      <div className="flex justify-between text-[10px] font-bold text-slate-500">
                        <span>Mastery</span>
                        <span>{m.pct}%</span>
                      </div>
                      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${m.pct}%`, backgroundColor: s.accent }}
                        />
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* SPM Examiner Tip */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 border-l-4 border-l-indigo-600 bg-white p-4 shadow-2xs">
          <div className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-indigo-50 text-xl">
            💡
          </div>
          <div>
            <div className="text-[11px] font-extrabold tracking-wider text-indigo-700 uppercase">
              SPM Examiner Tip
            </div>
            <p className="mt-0.5 text-sm font-medium text-slate-700">{EXAMINER_TIPS[tipIdx]}</p>
          </div>
        </div>

        {/* How It Works */}
        <section>
          <h2 className="font-display mb-2.5 text-lg font-extrabold tracking-tight text-slate-900">
            ✨ How it works
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-xl">
                📖
              </div>
              <div className="mt-2.5 text-sm font-bold text-slate-900">1. Revise Notes</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Review chapter main points, key formulas, and SPM exam tips before starting a quiz.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-xl">
                🎯
              </div>
              <div className="mt-2.5 text-sm font-bold text-slate-900">2. Practise &amp; Mock</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Drill MCQs with instant explanations, tackle structured essays, or run a timed Kertas 1
                Mock Exam.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-xl">
                🏆
              </div>
              <div className="mt-2.5 text-sm font-bold text-slate-900">3. Master Weak Spots</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Your streaks, XP, mastery bars, and missed questions save automatically across sessions.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // ---------- ACTIVE MCQ QUIZ ----------
  if (session.kind === "mcq" && session.questions) {
    const qs = session.questions;
    const answeredCount = Object.keys(answers).length;
    const correctCount = qs.reduce((acc, q, i) => acc + (answers[i] === q.answer ? 1 : 0), 0);
    const pctDone = Math.round((answeredCount / Math.max(1, qs.length)) * 100);
    const allDone = answeredCount === qs.length && qs.length > 0;
    const scorePct = qs.length > 0 ? Math.round((correctCount / qs.length) * 100) : 0;
    const missedQs = qs.filter((q, i) => answers[i] && answers[i] !== q.answer);
    const objLabel = session.subject.papers.objective || "Extra practice";

    return (
      <div className="space-y-4 animate-rise">
        {/* Quiz Header */}
        <div
          className="flex flex-wrap items-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
          style={{ borderLeftWidth: 5, borderLeftColor: session.subject.accent }}
        >
          <div
            className="hidden h-14 w-14 flex-none place-items-center rounded-2xl border text-3xl sm:grid"
            style={{
              backgroundColor: session.subject.tint,
              borderColor: `${session.subject.accent}44`,
            }}
          >
            {session.subject.icon}
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="text-[11px] font-extrabold tracking-wider uppercase"
              style={{ color: session.subject.accent }}
            >
              Objective · {objLabel} · {session.form} · {session.subject.short}
            </div>
            <h2 className="font-display mt-0.5 text-xl font-extrabold tracking-tight text-slate-900">
              {session.retryMode ? "🔁 Retry Missed Questions" : session.chapter || "Mixed Chapters"}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                {DIFF_BADGE[session.difficulty] || session.difficulty}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                🗣️ {session.subject.language}
              </span>
              {session.aiGenerated ? (
                <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-bold text-violet-800">
                  ✨ Gemini AI Generated ({session.aiModel || "gemini"})
                </span>
              ) : session.bookLabel ? (
                <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-bold text-violet-800">
                  📖 {session.bookLabel}
                </span>
              ) : (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  🎓 KSSM Syllabus
                </span>
              )}
            </div>
          </div>
          <ScoreRing
            value={correctCount}
            total={qs.length}
            label={`${correctCount}/${qs.length} correct`}
          />
        </div>

        {/* Collapsible Formula Cheat Sheet */}
        {session.cheatNote && (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <button
              type="button"
              onClick={() => setCheatOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-sm font-bold text-slate-900 cursor-pointer"
            >
              <span>📖 Quick Formula &amp; Key Points Cheat Sheet</span>
              {cheatOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {cheatOpen && (
              <div className="border-t border-slate-100 p-4">
                <NoteCard note={session.cheatNote} accent={session.subject.accent} />
              </div>
            )}
          </div>
        )}

        {/* Progress Bar & Question Status Dots */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-700">
            <span>
              {answeredCount} of {qs.length} answered
            </span>
            <span>
              {correctCount} correct · {pctDone}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-indigo-400 transition-all duration-300"
              style={{ width: `${pctDone}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {qs.map((q, i) => {
              const ch = answers[i];
              const cls = !ch
                ? "border-slate-300 bg-slate-50 text-slate-600"
                : ch === q.answer
                  ? "border-emerald-300 bg-emerald-100 text-emerald-800"
                  : "border-rose-300 bg-rose-100 text-rose-800";
              return (
                <span
                  key={q.id}
                  className={`grid h-6 w-6 place-items-center rounded-md border text-xs font-bold ${cls}`}
                >
                  {!ch ? i + 1 : ch === q.answer ? "✓" : "✗"}
                </span>
              );
            })}
          </div>
        </div>

        {/* Question Cards */}
        {qs.map((q, i) => {
          const chosen = answers[i];
          const isRight = chosen === q.answer;
          const thread = tutorThreads[i];
          const isBm = session.subject.language === "Bahasa Melayu";
          const quickPrompts = isBm
            ? ["Terangkan dengan lebih mudah", "Mengapa pilihan saya salah?", "Beri contoh lain"]
            : ["Explain simply", "Why is my choice wrong?", "Give another example"];
          return (
            <article
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs animate-rise"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-display inline-grid h-8 min-w-8 place-items-center rounded-lg bg-indigo-600 px-2 text-sm font-bold text-white">
                  Q{i + 1}
                </span>
                {q.level && (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${levelChipStyle(q.level)}`}
                  >
                    {q.level}
                  </span>
                )}
                {q.difficulty && (
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                    {DIFF_BADGE[q.difficulty] || q.difficulty}
                  </span>
                )}
                {!session.chapter && q.chapter && (
                  <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-bold text-violet-800">
                    {shortChapter(q.chapter)}
                  </span>
                )}
                {q.source_pages?.length > 0 && (
                  <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-bold text-violet-800">
                    📖 Textbook {pagesText(q.source_pages)}
                  </span>
                )}
                {q.aiGenerated ? (
                  <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-bold text-violet-800">
                    ✨ Gemini AI
                  </span>
                ) : (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    ✓ KSSM Verified
                  </span>
                )}
                {onAskChatbot && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskChatbot({
                        label: `Q${i + 1}`,
                        kind: "mcq",
                        question: q.question,
                        options: q.options,
                        isAnswered: Boolean(chosen),
                      })
                    }
                    className="ml-auto inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-100 cursor-pointer"
                  >
                    <MessageSquare className="h-3 w-3" /> Ask AI
                  </button>
                )}
              </div>

              <div className="mt-3 whitespace-pre-wrap text-[16px] font-semibold leading-relaxed text-slate-900">
                {q.question}
              </div>

              <div className="mt-4 space-y-2">
                {LETTERS.map((letter) => {
                  const text = q.options[letter];
                  if (!chosen) {
                    return (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => onAnswerMcq(i, letter)}
                        className="group flex w-full items-start gap-3 rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-left transition hover:translate-x-0.5 hover:border-indigo-500 hover:bg-indigo-50/40 cursor-pointer"
                      >
                        <span className="grid h-7 w-7 flex-none place-items-center rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-extrabold text-indigo-700 transition group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white">
                          {letter}
                        </span>
                        <span className="pt-0.5 whitespace-pre-wrap text-[15px] font-medium text-slate-900">
                          {text}
                        </span>
                      </button>
                    );
                  }

                  const isAns = letter === q.answer;
                  const isPicked = letter === chosen;
                  const rowCls = isAns
                    ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                    : isPicked
                      ? "border-rose-500 bg-rose-50 text-rose-950"
                      : "border-slate-200 bg-slate-50 text-slate-500";
                  const badgeCls = isAns
                    ? "bg-emerald-600 text-white"
                    : isPicked
                      ? "bg-rose-600 text-white"
                      : "bg-slate-200 text-slate-600";

                  return (
                    <div
                      key={letter}
                      className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 ${rowCls}`}
                    >
                      <span
                        className={`grid h-7 w-7 flex-none place-items-center rounded-lg text-xs font-extrabold ${badgeCls}`}
                      >
                        {letter}
                      </span>
                      <span className="pt-0.5 whitespace-pre-wrap text-[15px] font-medium">
                        {text}
                        {isAns ? " ✓" : isPicked ? " ✗" : ""}
                      </span>
                    </div>
                  );
                })}
              </div>

              {chosen && (
                <div
                  className={`mt-3 rounded-xl border border-l-4 p-4 text-sm leading-relaxed ${
                    isRight
                      ? "border-emerald-200 border-l-emerald-600 bg-emerald-50/80 text-emerald-950"
                      : "border-rose-200 border-l-rose-600 bg-rose-50/80 text-rose-950"
                  }`}
                >
                  <div
                    className={`mb-1 text-base font-extrabold ${
                      isRight ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {isRight
                      ? "🎉 Correct! Well done. (+10 XP)"
                      : `💡 Not quite. The answer is ${q.answer}.`}
                  </div>
                  <p className="whitespace-pre-wrap">{q.explanation}</p>
                  {q.textbook_point && (
                    <div className="mt-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-900">
                      📖 From your textbook ({pagesText(q.source_pages)}): {q.textbook_point}
                    </div>
                  )}

                  <div className="mt-3">
                    {!thread ? (
                      <button
                        type="button"
                        onClick={() => void sendTutorMessage(i, q, chosen)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 shadow-2xs transition hover:bg-indigo-50 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {isRight ? "Ask Gemini AI Tutor" : "Step-by-step Gemini AI Tutor"}
                      </button>
                    ) : (
                      <div className="mt-2 space-y-2.5 rounded-2xl border border-indigo-200 bg-white p-3.5 text-slate-800 shadow-2xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-indigo-700 uppercase">
                            <Sparkles className="h-3.5 w-3.5" />
                            {thread.mode === "ai"
                              ? `Gemini AI Tutor${thread.model ? ` · ${thread.model}` : ""}`
                              : "Step-by-Step Study Tutor"}
                          </div>
                        </div>

                        <div className="space-y-2">
                          {thread.turns.map((turn, tIdx) => (
                            <div
                              key={tIdx}
                              className={`rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                                turn.role === "user"
                                  ? "ml-6 bg-indigo-600 font-semibold text-white"
                                  : "bg-slate-50 border border-slate-200 text-slate-800"
                              }`}
                            >
                              {turn.text}
                            </div>
                          ))}
                          {thread.loading && (
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Gemini Tutor is thinking...
                            </div>
                          )}
                        </div>

                        {!thread.loading && (
                          <>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {quickPrompts.map((qp) => (
                                <button
                                  key={qp}
                                  type="button"
                                  onClick={() => void sendTutorMessage(i, q, chosen, qp)}
                                  className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100 cursor-pointer"
                                >
                                  {qp}
                                </button>
                              ))}
                            </div>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (thread.draft.trim()) {
                                  void sendTutorMessage(i, q, chosen, thread.draft);
                                }
                              }}
                              className="flex gap-1.5 pt-1"
                            >
                              <input
                                type="text"
                                value={thread.draft}
                                onChange={(e) =>
                                  setTutorThreads((prev) => ({
                                    ...prev,
                                    [i]: { ...thread, draft: e.target.value },
                                  }))
                                }
                                placeholder={
                                  isBm
                                    ? "Tanya soalan susulan kepada Gemini..."
                                    : "Ask Gemini a follow-up question..."
                                }
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500"
                              />
                              <button
                                type="submit"
                                disabled={!thread.draft.trim()}
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
                              >
                                <Send className="h-3 w-3" /> Ask
                              </button>
                            </form>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </article>
          );
        })}

        {/* Finish Celebration Card */}
        {allDone && (
          <div className="space-y-3 animate-rise">
            <div
              className={`rounded-3xl p-6 text-center text-white shadow-lg ${
                scorePct >= 80
                  ? "bg-gradient-to-br from-emerald-800 to-teal-600"
                  : scorePct >= 60
                    ? "bg-gradient-to-br from-indigo-950 to-indigo-600"
                    : scorePct >= 40
                      ? "bg-gradient-to-br from-orange-800 to-amber-600"
                      : "bg-gradient-to-br from-slate-800 to-slate-600"
              }`}
            >
              <div className="text-4xl">
                {scorePct >= 80 ? "🏆" : scorePct >= 60 ? "👍" : scorePct >= 40 ? "💪" : "📚"}
              </div>
              <h3 className="font-display mt-2 text-2xl font-extrabold">
                {scorePct >= 80
                  ? "Cemerlang! Excellent work"
                  : scorePct >= 60
                    ? "Good job!"
                    : scorePct >= 40
                      ? "Keep going!"
                      : "Time to revise"}
                : {correctCount}/{qs.length} ({scorePct}%)
              </h3>
              <p className="mx-auto mt-1 max-w-md text-sm text-white/90">
                {scorePct >= 80
                  ? "You are ready for this chapter. Try a harder set or a Timed Mock Exam next!"
                  : "Review the explanations & Quick Notes for what you missed, then retry."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <span className="rounded-full border border-white/25 bg-slate-900/30 px-3 py-1 text-xs font-bold">
                  ✅ {correctCount}/{qs.length} Correct
                </span>
                {elapsedDone !== null && (
                  <span className="rounded-full border border-white/25 bg-slate-900/30 px-3 py-1 text-xs font-bold">
                    ⏱️ {formatElapsed(elapsedDone)}
                  </span>
                )}
                <span className="rounded-full border border-white/25 bg-slate-900/30 px-3 py-1 text-xs font-bold">
                  ⭐ +{correctCount * 10 + (scorePct >= 80 ? 25 : 0)} XP
                </span>
                <span className="rounded-full border border-white/25 bg-slate-900/30 px-3 py-1 text-xs font-bold">
                  🔥 Best Streak: {bestStreak}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={onLoadAnother}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition hover:brightness-105 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" /> Load another set
              </button>
              <button
                type="button"
                disabled={generatingAi}
                onClick={onGenerateFreshAi}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-3 text-sm font-bold text-violet-800 transition hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
              >
                {generatingAi ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {generatingAi ? "Generating..." : "5 Fresh AI Qs"}
              </button>
              {missedQs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onRetryMissed(missedQs)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-900 transition hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" /> Retry {missedQs.length} missed
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBackHome}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-900 transition hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer"
                >
                  <Home className="h-4 w-4" /> All subjects
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenNotesFor(session.subject.slug, session.form, session.chapter)}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-900 transition hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer"
              >
                <BookOpen className="h-4 w-4" /> Open Notes
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------- ACTIVE SUBJECTIVE WORKSPACE ----------
  if (session.kind === "subjective" && session.subjective) {
    const sq = session.subjective;
    const words = draftAnswer.trim() ? draftAnswer.trim().split(/\s+/).length : 0;

    return (
      <div className="space-y-4 animate-rise">
        <div
          className="flex flex-wrap items-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
          style={{ borderLeftWidth: 5, borderLeftColor: session.subject.accent }}
        >
          <div
            className="hidden h-14 w-14 flex-none place-items-center rounded-2xl border text-3xl sm:grid"
            style={{
              backgroundColor: session.subject.tint,
              borderColor: `${session.subject.accent}44`,
            }}
          >
            {session.subject.icon}
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="text-[11px] font-extrabold tracking-wider uppercase"
              style={{ color: session.subject.accent }}
            >
              Subjective · {session.subject.papers.written} · {session.form} ·{" "}
              {session.subject.short}
            </div>
            <h2 className="font-display mt-0.5 text-xl font-extrabold tracking-tight text-slate-900">
              {sq.chapter}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                📝 {sq.total_marks} marks
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                🗣️ {session.subject.language}
              </span>
              {sq.source_pages?.length > 0 && (
                <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-bold text-violet-800">
                  📖 Textbook {pagesText(sq.source_pages)}
                </span>
              )}
            </div>
          </div>
          <ScoreRing
            value={markResult ? markResult.score : 0}
            total={sq.total_marks}
            label={markResult ? `${markResult.score}/${sq.total_marks} marks` : `${sq.total_marks} marks`}
          />
        </div>

        {session.cheatNote && (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <button
              type="button"
              onClick={() => setCheatOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-sm font-bold text-slate-900 cursor-pointer"
            >
              <span>📖 Quick Formula &amp; Key Points Cheat Sheet</span>
              {cheatOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {cheatOpen && (
              <div className="border-t border-slate-100 p-4">
                <NoteCard note={session.cheatNote} accent={session.subject.accent} />
              </div>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          {onAskChatbot && (
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                Structured / Essay Question
              </span>
              <button
                type="button"
                onClick={() =>
                  onAskChatbot({
                    label: "Subjective",
                    kind: "subjective",
                    question: sq.question,
                    isAnswered: Boolean(markResult),
                  })
                }
                className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-100 cursor-pointer"
              >
                <MessageSquare className="h-3 w-3" /> Ask Gemini AI
              </button>
            </div>
          )}
          <div className="whitespace-pre-wrap text-[16px] font-semibold leading-relaxed text-slate-900">
            {sq.question}
          </div>

          {markResult ? (
            <div className="mt-4">
              <div className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                Your submitted answer
              </div>
              <div className="mt-1.5 space-y-2.5 rounded-xl border border-slate-200 border-l-4 border-l-indigo-500 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                {submittedImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={submittedImage}
                    alt="Your handwritten working"
                    className="max-h-64 rounded-xl border border-slate-200 bg-white object-contain"
                  />
                )}
                {submittedAnswer && <div className="whitespace-pre-wrap">{submittedAnswer}</div>}
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-bold text-slate-900">
                  ✍️ Your answer (type or snap handwritten paper)
                </label>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-100 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {draftPhoto ? "Change Handwritten Photo" : "📸 Upload Handwritten Photo"}
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    setPhotoErr(null);
                    try {
                      setDraftPhoto(await compressImageFile(f));
                    } catch {
                      setPhotoErr("Could not read photo. Please upload a JPG or PNG image.");
                    }
                  }}
                />
              </div>

              {draftPhoto && (
                <div className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={draftPhoto.dataUrl}
                      alt="Handwritten answer preview"
                      className="h-16 w-16 rounded-lg border border-indigo-200 bg-white object-cover"
                    />
                    <div>
                      <div className="text-xs font-extrabold text-indigo-900">
                        📸 Handwritten working attached
                      </div>
                      <div className="text-[11px] text-indigo-700">
                        Gemini Vision will read your steps, equations &amp; diagrams to mark against the KSSM scheme.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftPhoto(null)}
                    aria-label="Remove handwritten photo"
                    className="grid h-7 w-7 place-items-center rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {photoErr && (
                <div className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
                  {photoErr}
                </div>
              )}

              <textarea
                rows={7}
                maxLength={10000}
                value={draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                placeholder={"Write your answer here, labelled by part:\n(a) ...\n(b) ...\n(Or upload a photo of your handwritten working above!)"}
                className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                <span>
                  {words} word{words === 1 ? "" : "s"}
                  {draftPhoto ? " + 1 handwritten photo" : ""} · Tip: match your points to the marks
                </span>
              </div>
              <button
                type="button"
                disabled={grading || (!draftAnswer.trim() && !draftPhoto)}
                onClick={() => onSubmitSubjective(draftAnswer.trim(), draftPhoto)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                {grading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {grading
                  ? draftPhoto
                    ? "Gemini Vision is reading & marking your handwriting..."
                    : "Marking against SPM scheme..."
                  : draftPhoto
                    ? "Submit Handwritten Photo for Gemini Marking"
                    : "Submit for marking"}
              </button>
            </div>
          )}
        </div>

        {markResult && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs animate-rise">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <ScoreRing
                value={markResult.score}
                total={markResult.total_marks}
                label={`${markResult.score}/${markResult.total_marks}`}
              />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold tracking-wider text-indigo-700 uppercase">
                    Examiner&apos;s feedback
                  </span>
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                    {markResult.mode === "ai"
                      ? `✨ Gemini AI Examiner${markResult.model ? ` (${markResult.model})` : ""}`
                      : "⚡ Offline Rubric"}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800">
                  {markResult.feedback}
                </p>
                {markResult.part_scores?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {markResult.part_scores.map((ps, idx) => (
                      <span
                        key={idx}
                        className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700"
                      >
                        {ps}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4">
                <h4 className="text-sm font-bold text-emerald-900">✓ Points you got</h4>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-emerald-950">
                  {markResult.points_earned.length > 0 ? (
                    markResult.points_earned.map((p, idx) => <li key={idx}>{p}</li>)
                  ) : (
                    <li>–</li>
                  )}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4">
                <h4 className="text-sm font-bold text-amber-900">✗ Points you missed</h4>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-amber-950">
                  {markResult.points_missed.length > 0 ? (
                    markResult.points_missed.map((p, idx) => <li key={idx}>{p}</li>)
                  ) : (
                    <li>None — full points matched!</li>
                  )}
                </ul>
              </div>
            </div>

            <div className="space-y-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setSchemeOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-sm font-bold text-slate-900 cursor-pointer"
                >
                  <span>📋 Official SPM Marking Scheme</span>
                  {schemeOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {schemeOpen && (
                  <ul className="list-disc space-y-1 border-t border-slate-200 px-8 py-3 text-sm leading-relaxed text-slate-800">
                    {sq.marking_scheme.map((line, idx) => (
                      <li key={idx}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setModelOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-sm font-bold text-slate-900 cursor-pointer"
                >
                  <span>⭐ Model Answer</span>
                  {modelOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {modelOpen && (
                  <div className="whitespace-pre-wrap border-t border-slate-200 px-4 py-3 text-sm leading-relaxed text-slate-800">
                    {sq.model_answer}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setDraftAnswer("");
                  setSchemeOpen(false);
                  setModelOpen(false);
                  onTryAnotherChapterEssay();
                }}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition hover:brightness-105 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" /> Try another chapter&apos;s essay
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-900 transition hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer"
              >
                <Home className="h-4 w-4" /> All subjects
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
