"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Lightbulb,
  Loader2,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { compressImageFile, type CompressedImage } from "@/lib/image";
import { spmGradeFromPct } from "@/lib/grader";
import { SubjectIcon } from "@/lib/subjectIcons";
import type { PinnedQuestionContext } from "./GeminiChatSidebar";
import { QUICK_STARTS, formatElapsed, pagesText, shortChapter } from "@/lib/data";
import type {
  ChapterNote,
  Difficulty,
  Letter,
  MarkResult,
  McqQuestion,
  ProgressState,
  SubjectMeta,
  SubjectiveQuestion,
} from "@/lib/types";
import { NoteCard } from "./NoteCard";
import { ScoreRing } from "./ScoreRing";

const LETTERS: Letter[] = ["A", "B", "C", "D"];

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
  progress: ProgressState;
  session: ActiveQuizSession | null;
  answers: Record<number, Letter>;
  elapsedDone: number | null;
  markResult: MarkResult | null;
  submittedAnswer: string;
  submittedImage?: string | null;
  grading: boolean;
  onSelectSubjectTile: (slug: string) => void;
  onQuickStart: (slug: string, form: string, chapter: string) => void;
  onStartSelected: () => void;
  onOpenMistakes: () => void;
  onOpenProgress: () => void;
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

function getLevelInfo(xp: number) {
  const step = 150;
  const level = Math.floor(xp / step) + 1;
  const inLevel = xp % step;
  const pct = Math.min(100, Math.round((inLevel / step) * 100));
  const titles = [
    "SPM Starter",
    "Active Learner",
    "Rising Scholar",
    "Credit Climber",
    "Distinction Hunter",
    "A+ Contender",
  ];
  const title = titles[Math.min(level - 1, titles.length - 1)];
  return { level, inLevel, step, pct, title };
}

export function PracticeView({
  subjects,
  selectedSubject,
  progress,
  session,
  answers,
  elapsedDone,
  markResult,
  submittedAnswer,
  submittedImage,
  grading,
  onSelectSubjectTile,
  onQuickStart,
  onStartSelected,
  onOpenMistakes,
  onOpenProgress,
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
  const [cheatOpen, setCheatOpen] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState("");
  const [draftPhoto, setDraftPhoto] = useState<CompressedImage | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [schemeOpen, setSchemeOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [tutorThreads, setTutorThreads] = useState<Record<number, TutorThreadState>>({});

  const subjBySlug = new Map(subjects.map((s) => [s.slug, s]));
  const chapterStats = progress.chapterStats;
  const bestStreak = progress.bestStreak;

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

  // ---------- ENERGETIC STUDENT HOME ----------
  if (!session) {
    const lvl = getLevelInfo(progress.xp);
    const overallPct =
      progress.answered > 0 ? Math.round((progress.correct / progress.answered) * 100) : null;
    const estGrade = overallPct !== null ? spmGradeFromPct(overallPct) : null;

    return (
      <div className="space-y-6 animate-rise">
        {/* Compact Energetic Level & Momentum Card */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-slate-200/90 bg-white px-5 py-4 shadow-[0_3px_0_#e2e8f0]">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <button
              type="button"
              onClick={onOpenProgress}
              className="grid h-12 w-12 flex-none place-items-center rounded-2xl border-2 border-amber-300 bg-amber-50 text-amber-600 transition hover:scale-105 cursor-pointer"
              title="Open progress breakdown"
            >
              <span className="font-display text-base font-extrabold leading-none">
                L{lvl.level}
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-base font-extrabold text-slate-900">
                  Jom berlatih! · {lvl.title}
                </h1>
                {estGrade && (
                  <span
                    className="font-mono rounded-lg px-2 py-0.5 text-[11px] font-bold text-white"
                    style={{ backgroundColor: estGrade.color }}
                  >
                    Est. {estGrade.grade} ({overallPct}%)
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2.5">
                <div className="h-2.5 w-full max-w-[260px] overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200/80">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-500"
                    style={{ width: `${Math.max(8, lvl.pct)}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] font-bold text-slate-500">
                  {lvl.inLevel}/{lvl.step} XP to Lv.{lvl.level + 1}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {progress.mistakes.length > 0 && (
              <button
                type="button"
                onClick={onOpenMistakes}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 cursor-pointer"
              >
                Fix {progress.mistakes.length} mistake{progress.mistakes.length > 1 ? "s" : ""}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onStartSelected}
              className="font-display inline-flex items-center gap-1.5 rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-500 active:translate-y-[1px] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              Jump into {selectedSubject.short}
            </button>
          </div>
        </section>

        {/* 16 Colorful Tactile Subject Cards */}
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Choose a Subject
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              {subjects.length} KSSM subjects · Math &amp; Science F1–F5
            </span>
          </div>
          <div
            className={`grid grid-cols-2 gap-3 ${
              compactGrid ? "sm:grid-cols-3" : "sm:grid-cols-3 lg:grid-cols-4"
            }`}
          >
            {subjects.map((s) => {
              const selected = s.slug === selectedSubject.slug;
              const isFullSpan = s.forms.length === 5;
              const span = isFullSpan ? "F1–F5" : "F4–F5";
              const m = subjectMastery(s.slug);
              return (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => onSelectSubjectTile(s.slug)}
                  style={{
                    borderColor: selected ? s.accent : undefined,
                    boxShadow: selected ? `0 3px 0 ${s.accent}` : undefined,
                    backgroundColor: selected ? s.tint : "#ffffff",
                  }}
                  className={`group flex min-h-[104px] flex-col justify-between rounded-2xl border-2 p-3.5 text-left transition hover:-translate-y-0.5 active:translate-y-0 cursor-pointer ${
                    selected
                      ? ""
                      : "border-slate-200/90 shadow-[0_3px_0_#e2e8f0] hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="grid h-9 w-9 flex-none place-items-center rounded-xl border transition group-hover:scale-105"
                      style={{
                        backgroundColor: selected ? "#ffffff" : s.tint,
                        borderColor: `${s.accent}35`,
                        color: s.accent,
                      }}
                    >
                      <SubjectIcon slug={s.slug} className="h-4.5 w-4.5" />
                    </span>
                    <span
                      className={`font-mono rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        isFullSpan
                          ? "bg-blue-50 text-blue-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {span}
                    </span>
                  </div>

                  <div className="mt-2.5">
                    <div className="font-display truncate text-[14.5px] font-extrabold text-slate-900">
                      {s.short}
                    </div>
                    {m.answered > 0 ? (
                      <div className="mt-1.5">
                        <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-500">
                          <span>{s.counts.chapters} ch</span>
                          <span className="font-mono" style={{ color: s.accent }}>
                            {m.pct}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${m.pct}%`, backgroundColor: s.accent }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="mt-0.5 flex items-center justify-between text-[11.5px] font-medium text-slate-500">
                        <span>{s.counts.chapters} chapters</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100"
                          style={{ color: s.accent }}
                        />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4 Energetic 1-Tap Quick Sprints */}
        <section>
          <div className="mb-2.5 flex items-center gap-1.5">
            <Zap className="h-4 w-4 fill-amber-400 text-amber-500" />
            <h2 className="font-display text-base font-extrabold text-slate-900">
              Quick 5-Question Sprints
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {QUICK_STARTS.map((qs) => {
              const meta = subjBySlug.get(qs.slug);
              const accent = meta?.accent || "#2563eb";
              const tint = meta?.tint || "#eff6ff";
              return (
                <button
                  key={qs.title}
                  type="button"
                  onClick={() => onQuickStart(qs.slug, qs.form, qs.chapter)}
                  className="group flex items-center justify-between gap-3 rounded-2xl border-2 border-slate-200/90 bg-white px-4 py-3 text-left shadow-[0_3px_0_#e2e8f0] transition hover:-translate-y-0.5 hover:border-blue-300 active:translate-y-0 cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="grid h-10 w-10 flex-none place-items-center rounded-xl border"
                      style={{
                        backgroundColor: tint,
                        borderColor: `${accent}35`,
                        color: accent,
                      }}
                    >
                      <SubjectIcon slug={qs.slug} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display truncate text-sm font-extrabold text-slate-900 group-hover:text-blue-700">
                        {qs.title}
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-slate-500">
                        {qs.form} · 5 MCQs · +50 XP
                      </div>
                    </div>
                  </div>
                  <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-slate-100 text-slate-600 transition group-hover:bg-blue-600 group-hover:text-white">
                    <Play className="h-3.5 w-3.5 fill-current" />
                  </span>
                </button>
              );
            })}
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
    const objLabel = session.subject.papers.objective || "Extra drill";

    return (
      <div className="space-y-4 animate-rise">
        {/* Consolidated Energetic Session Header */}
        <div
          className="overflow-hidden rounded-2xl border-2 border-slate-200/90 bg-white shadow-[0_3px_0_#e2e8f0]"
          style={{ borderTopWidth: 4, borderTopColor: session.subject.accent }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span
                className="hidden h-11 w-11 flex-none place-items-center rounded-xl border sm:grid"
                style={{
                  backgroundColor: session.subject.tint,
                  borderColor: `${session.subject.accent}35`,
                  color: session.subject.accent,
                }}
              >
                <SubjectIcon slug={session.subject.slug} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <button
                    type="button"
                    onClick={onBackHome}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-700 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Subjects
                  </button>
                  <span className="text-slate-300">/</span>
                  <span style={{ color: session.subject.accent }} className="font-bold">
                    {session.subject.short}
                  </span>
                  <span>·</span>
                  <span>{session.form}</span>
                  <span>·</span>
                  <span>{objLabel}</span>
                  {session.aiGenerated && (
                    <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[11px] font-bold text-teal-700">
                      AI Set
                    </span>
                  )}
                  {session.bookLabel && (
                    <span className="truncate rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-bold text-blue-700">
                      {session.bookLabel}
                    </span>
                  )}
                </div>
                <h2 className="font-display mt-0.5 text-lg font-extrabold text-slate-900">
                  {session.retryMode ? "Retry Missed Questions" : session.chapter || "Mixed Chapters"}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <span className="font-display text-lg font-extrabold text-slate-900">
                {correctCount}/{qs.length}
              </span>
              <span className="text-[11px] font-bold text-slate-500">correct</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
            <div className="flex flex-wrap gap-1.5">
              {qs.map((q, i) => {
                const ch = answers[i];
                const cls = !ch
                  ? "border-slate-200 bg-white text-slate-500"
                  : ch === q.answer
                    ? "border-emerald-400 bg-emerald-500 text-white"
                    : "border-rose-400 bg-rose-500 text-white";
                return (
                  <span
                    key={q.id}
                    className={`grid h-6 w-6 place-items-center rounded-md border font-mono text-[11px] font-bold ${cls}`}
                  >
                    {!ch ? i + 1 : ch === q.answer ? "✓" : "✗"}
                  </span>
                );
              })}
            </div>
            <span className="font-mono text-xs font-bold text-slate-500">{pctDone}% done</span>
          </div>
          <div className="h-1.5 w-full bg-slate-100">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${pctDone}%` }}
            />
          </div>
        </div>

        {/* Optional Formula Cheat Sheet */}
        {session.cheatNote && (
          <div className="rounded-2xl border-2 border-slate-200/90 bg-white">
            <button
              type="button"
              onClick={() => setCheatOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-slate-700 hover:text-blue-700 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blue-600" />
                Quick Formula &amp; Key Points Sheet
              </span>
              {cheatOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {cheatOpen && (
              <div className="border-t border-slate-100 p-4">
                <NoteCard note={session.cheatNote} accent={session.subject.accent} />
              </div>
            )}
          </div>
        )}

        {/* Tactile Question Cards */}
        {qs.map((q, i) => {
          const chosen = answers[i];
          const isRight = chosen === q.answer;
          const thread = tutorThreads[i];
          const isBm = session.subject.language === "Bahasa Melayu";
          const quickPrompts = isBm
            ? ["Terangkan lebih mudah", "Mengapa pilihan saya salah?", "Beri contoh lain"]
            : ["Explain simply", "Why is my choice wrong?", "Give another example"];

          const metaParts = [
            !session.chapter && q.chapter ? shortChapter(q.chapter, 42) : null,
            q.difficulty || null,
            q.level || null,
            q.source_pages?.length ? pagesText(q.source_pages) : null,
          ].filter(Boolean);

          return (
            <article
              key={q.id}
              className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0] animate-rise"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="font-display rounded-lg px-2.5 py-0.5 text-xs font-extrabold text-white"
                    style={{ backgroundColor: session.subject.accent }}
                  >
                    Q{i + 1}
                  </span>
                  {metaParts.length > 0 && (
                    <span className="truncate text-xs font-semibold text-slate-500">
                      {metaParts.join(" · ")}
                    </span>
                  )}
                </div>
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
                    className="inline-flex flex-none items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700 transition hover:bg-teal-100 cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Ask AI
                  </button>
                )}
              </div>

              <div className="mt-3 whitespace-pre-wrap text-[16px] font-semibold leading-relaxed text-slate-900">
                {q.question}
              </div>

              <div className="mt-4 space-y-2.5">
                {LETTERS.map((letter) => {
                  const text = q.options[letter];
                  if (!chosen) {
                    return (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => onAnswerMcq(i, letter)}
                        className="group flex w-full items-start gap-3 rounded-xl border-2 border-slate-200 border-b-[3px] bg-white px-3.5 py-3 text-left transition hover:border-blue-400 hover:bg-blue-50/40 active:translate-y-[1px] active:border-b-2 cursor-pointer"
                      >
                        <span className="font-mono mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-lg border-2 border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-600 transition group-hover:border-blue-600 group-hover:bg-blue-600 group-hover:text-white">
                          {letter}
                        </span>
                        <span className="pt-0.5 whitespace-pre-wrap text-[15px] font-medium text-slate-800">
                          {text}
                        </span>
                      </button>
                    );
                  }

                  const isAns = letter === q.answer;
                  const isPicked = letter === chosen;
                  const rowCls = isAns
                    ? "border-emerald-500 bg-emerald-50 text-emerald-950 animate-pop"
                    : isPicked
                      ? "border-rose-400 bg-rose-50 text-rose-950"
                      : "border-slate-200/70 bg-slate-50/50 text-slate-400";
                  const badgeCls = isAns
                    ? "bg-emerald-500 text-white"
                    : isPicked
                      ? "bg-rose-500 text-white"
                      : "bg-slate-200/80 text-slate-500";

                  return (
                    <div
                      key={letter}
                      className={`flex items-start gap-3 rounded-xl border-2 px-3.5 py-3 ${rowCls}`}
                    >
                      <span
                        className={`font-mono mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-lg text-xs font-extrabold ${badgeCls}`}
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
                  className={`mt-4 rounded-xl border-2 p-4 text-sm leading-relaxed animate-pop ${
                    isRight
                      ? "border-emerald-200 bg-emerald-50/70 text-slate-800"
                      : "border-amber-200 bg-amber-50/70 text-slate-800"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div
                      className={`inline-flex items-center gap-1.5 text-sm font-extrabold ${
                        isRight ? "text-emerald-700" : "text-amber-800"
                      }`}
                    >
                      {isRight ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          Mantap! Correct
                        </>
                      ) : (
                        <>
                          <Lightbulb className="h-4 w-4 text-amber-600" />
                          Not quite — answer is {q.answer}
                        </>
                      )}
                    </div>
                    {isRight && (
                      <span className="font-mono rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        +10 XP
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-[14px] text-slate-700">{q.explanation}</p>
                  {q.textbook_point && (
                    <div className="mt-2 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs text-slate-700">
                      <strong className="font-bold text-blue-700">
                        Textbook ({pagesText(q.source_pages)}):
                      </strong>{" "}
                      {q.textbook_point}
                    </div>
                  )}

                  <div className="mt-3">
                    {!thread ? (
                      <button
                        type="button"
                        onClick={() => void sendTutorMessage(i, q, chosen)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-bold text-teal-700 transition hover:bg-teal-50 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {isRight ? "Explain deeper" : "Step-by-step AI Tutor"}
                      </button>
                    ) : (
                      <div className="mt-2 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-slate-800">
                        <div className="text-[11px] font-extrabold tracking-wider text-teal-700 uppercase">
                          AI Tutor
                        </div>

                        <div className="space-y-2">
                          {thread.turns.map((turn, tIdx) => (
                            <div
                              key={tIdx}
                              className={`rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                                turn.role === "user"
                                  ? "ml-6 bg-blue-600 font-medium text-white"
                                  : "border border-slate-200 bg-slate-50 text-slate-800"
                              }`}
                            >
                              {turn.text}
                            </div>
                          ))}
                          {thread.loading && (
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Thinking...
                            </div>
                          )}
                        </div>

                        {!thread.loading && (
                          <>
                            <div className="flex flex-wrap gap-1.5">
                              {quickPrompts.map((qp) => (
                                <button
                                  key={qp}
                                  type="button"
                                  onClick={() => void sendTutorMessage(i, q, chosen, qp)}
                                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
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
                              className="flex gap-1.5"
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
                                  isBm ? "Tanya soalan susulan..." : "Ask a follow-up..."
                                }
                                className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                              />
                              <button
                                type="submit"
                                disabled={!thread.draft.trim()}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-40 cursor-pointer"
                              >
                                <Send className="h-3 w-3" /> Send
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

        {/* Upbeat Finish Summary Card */}
        {allDone && (
          <div
            className="rounded-2xl border-2 border-slate-200/90 bg-white p-6 shadow-[0_3px_0_#e2e8f0] animate-pop"
            style={{
              borderTopWidth: 5,
              borderTopColor: scorePct >= 80 ? "#10b981" : scorePct >= 60 ? "#2563eb" : "#f59e0b",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <ScoreRing
                  value={correctCount}
                  total={qs.length}
                  label={`${correctCount}/${qs.length}`}
                />
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-emerald-600 uppercase">
                    <Award className="h-4 w-4" /> Set Complete
                  </div>
                  <h3 className="font-display mt-0.5 text-2xl font-extrabold text-slate-900">
                    {scorePct >= 80
                      ? "Cemerlang! A+ Pace"
                      : scorePct >= 60
                        ? "Steady! Good Progress"
                        : "Nice Try — Review & Retry"}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 font-mono text-xs font-bold text-amber-700">
                      <Zap className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />+
                      {correctCount * 10 + (scorePct >= 80 ? 25 : 0)} XP
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1 font-mono text-xs font-bold text-orange-600">
                      <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
                      Best streak {bestStreak}
                    </span>
                    {elapsedDone !== null && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-600">
                        {formatElapsed(elapsedDone)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                type="button"
                onClick={onLoadAnother}
                className="font-display flex items-center justify-center gap-1.5 rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-blue-500 active:translate-y-[1px] cursor-pointer"
              >
                Next Set <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={generatingAi}
                onClick={onGenerateFreshAi}
                className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-teal-200 bg-teal-50 px-3 py-2.5 text-xs font-bold text-teal-800 transition hover:bg-teal-100 disabled:opacity-50 cursor-pointer"
              >
                {generatingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                )}
                {generatingAi ? "Generating..." : "5 Fresh AI Qs"}
              </button>
              {missedQs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onRetryMissed(missedQs)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Retry {missedQs.length} Missed
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBackHome}
                  className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-slate-300 cursor-pointer"
                >
                  All Subjects
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenNotesFor(session.subject.slug, session.form, session.chapter)}
                className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-slate-300 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-blue-600" /> Open Notes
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
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-slate-200/90 bg-white p-4 shadow-[0_3px_0_#e2e8f0]"
          style={{ borderTopWidth: 4, borderTopColor: session.subject.accent }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span
              className="hidden h-11 w-11 flex-none place-items-center rounded-xl border sm:grid"
              style={{
                backgroundColor: session.subject.tint,
                borderColor: `${session.subject.accent}35`,
                color: session.subject.accent,
              }}
            >
              <SubjectIcon slug={session.subject.slug} className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-700 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Subjects
                </button>
                <span className="text-slate-300">/</span>
                <span style={{ color: session.subject.accent }} className="font-bold">
                  {session.subject.short}
                </span>
                <span>·</span>
                <span>{session.form}</span>
                <span>·</span>
                <span>{session.subject.papers.written}</span>
              </div>
              <h2 className="font-display mt-0.5 text-lg font-extrabold text-slate-900">
                {sq.chapter}
              </h2>
            </div>
          </div>
          <span className="font-mono rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
            {markResult ? `${markResult.score}/${sq.total_marks} marks` : `${sq.total_marks} marks`}
          </span>
        </div>

        {session.cheatNote && (
          <div className="rounded-2xl border-2 border-slate-200/90 bg-white">
            <button
              type="button"
              onClick={() => setCheatOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-slate-700 hover:text-blue-700 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blue-600" />
                Quick Formula &amp; Key Points Sheet
              </span>
              {cheatOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {cheatOpen && (
              <div className="border-t border-slate-100 p-4">
                <NoteCard note={session.cheatNote} accent={session.subject.accent} />
              </div>
            )}
          </div>
        )}

        <div className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-wider text-slate-400 uppercase">
              Structured / Essay Question
            </span>
            {onAskChatbot && (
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
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700 transition hover:bg-teal-100 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Ask AI
              </button>
            )}
          </div>

          <div className="whitespace-pre-wrap text-[16px] font-semibold leading-relaxed text-slate-900">
            {sq.question}
          </div>

          {markResult ? (
            <div className="mt-5">
              <div className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                Your Answer
              </div>
              <div className="mt-1.5 space-y-2.5 rounded-xl border-2 border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                {submittedImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={submittedImage}
                    alt="Your handwritten working"
                    className="max-h-64 rounded-lg border border-slate-200 bg-white object-contain"
                  />
                )}
                {submittedAnswer && <div className="whitespace-pre-wrap">{submittedAnswer}</div>}
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">Your answer</label>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {draftPhoto ? "Replace Photo" : "Snap / Upload Handwritten Work"}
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
                <div className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border-2 border-blue-200 bg-blue-50/70 p-2.5">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={draftPhoto.dataUrl}
                      alt="Handwritten answer preview"
                      className="h-14 w-14 rounded-lg border border-blue-200 bg-white object-cover"
                    />
                    <div>
                      <div className="text-xs font-bold text-blue-900">
                        Handwritten photo ready
                      </div>
                      <div className="text-[11px] text-blue-700">
                        AI will read your working &amp; grade against the KSSM marking scheme.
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
                placeholder={"Label your answer by part:\n(a) ...\n(b) ..."}
                className="w-full rounded-xl border-2 border-slate-200 bg-slate-50/60 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:bg-white"
              />
              <div className="mt-1.5 text-xs font-medium text-slate-400">
                {words} word{words === 1 ? "" : "s"}
                {draftPhoto ? " · 1 photo attached" : ""}
              </div>
              <button
                type="button"
                disabled={grading || (!draftAnswer.trim() && !draftPhoto)}
                onClick={() => onSubmitSubjective(draftAnswer.trim(), draftPhoto)}
                className="font-display mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-500 active:translate-y-[1px] disabled:opacity-45 cursor-pointer"
              >
                {grading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {grading ? "Marking against SPM scheme..." : "Submit for Marking"}
              </button>
            </div>
          )}
        </div>

        {markResult && (
          <div className="space-y-4 rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0] animate-pop">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <ScoreRing
                value={markResult.score}
                total={markResult.total_marks}
                label={`${markResult.score}/${markResult.total_marks}`}
              />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-extrabold tracking-wider text-slate-400 uppercase">
                    Examiner Feedback
                  </span>
                  <span className="rounded-md bg-teal-50 px-2 py-0.5 font-bold text-teal-700">
                    {markResult.mode === "ai" ? "AI Examiner" : "Offline Rubric"}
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
                        className="font-mono rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-700"
                      >
                        {ps}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/60 p-4">
                <h4 className="text-xs font-extrabold tracking-wider text-emerald-800 uppercase">
                  Points Earned
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs font-medium leading-relaxed text-slate-800">
                  {markResult.points_earned.length > 0 ? (
                    markResult.points_earned.map((p, idx) => <li key={idx}>{p}</li>)
                  ) : (
                    <li>–</li>
                  )}
                </ul>
              </div>
              <div className="rounded-xl border-2 border-amber-200 bg-amber-50/60 p-4">
                <h4 className="text-xs font-extrabold tracking-wider text-amber-900 uppercase">
                  Points Missed
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs font-medium leading-relaxed text-slate-800">
                  {markResult.points_missed.length > 0 ? (
                    markResult.points_missed.map((p, idx) => <li key={idx}>{p}</li>)
                  ) : (
                    <li>None — all key points covered!</li>
                  )}
                </ul>
              </div>
            </div>

            <div className="space-y-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setSchemeOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  <span>SPM Marking Scheme</span>
                  {schemeOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {schemeOpen && (
                  <ul className="list-disc space-y-1 border-t border-slate-200 px-8 py-3 text-sm leading-relaxed text-slate-700">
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
                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  <span>Model Answer</span>
                  {modelOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {modelOpen && (
                  <div className="whitespace-pre-wrap border-t border-slate-200 px-4 py-3 text-sm leading-relaxed text-slate-700">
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
                className="font-display flex items-center justify-center rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-500 cursor-pointer"
              >
                Try Another Essay
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="flex items-center justify-center rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-slate-300 cursor-pointer"
              >
                All Subjects
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
