"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { compressImageFile, type CompressedImage } from "@/lib/image";
import type { PinnedQuestionContext } from "./GeminiChatSidebar";
import { QUICK_STARTS, formatElapsed, pagesText, shortChapter } from "@/lib/data";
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
  const [cheatOpen, setCheatOpen] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState("");
  const [draftPhoto, setDraftPhoto] = useState<CompressedImage | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [schemeOpen, setSchemeOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [tutorThreads, setTutorThreads] = useState<Record<number, TutorThreadState>>({});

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

  // ---------- LANDING WORKSPACE ----------
  if (!session) {
    return (
      <div className="space-y-6 animate-rise">
        {/* 16 Subjects Grid */}
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h1 className="font-display text-lg font-bold text-stone-900">Subjects</h1>
            <span className="text-xs text-stone-400">{subjects.length} KSSM subjects</span>
          </div>
          <div
            className={`grid grid-cols-2 gap-2.5 ${
              compactGrid ? "sm:grid-cols-3" : "sm:grid-cols-3 lg:grid-cols-4"
            }`}
          >
            {subjects.map((s) => {
              const selected = s.slug === selectedSubject.slug;
              const span = s.forms.length === 5 ? "F1–F5" : "F4–F5";
              const m = subjectMastery(s.slug);
              return (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => onSelectSubjectTile(s.slug)}
                  className={`flex min-h-[76px] flex-col justify-between rounded-xl border p-3.5 text-left transition cursor-pointer ${
                    selected
                      ? "border-stone-900 bg-white ring-1 ring-stone-900/10"
                      : "border-stone-200 bg-white hover:border-stone-300"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 flex-none rounded-full"
                        style={{ backgroundColor: s.accent }}
                      />
                      <span className="truncate text-[13.5px] font-semibold text-stone-900">
                        {s.short}
                      </span>
                    </div>
                    <div className="mt-1 pl-4 text-[11.5px] text-stone-500">
                      {s.counts.chapters} chapters · {span}
                    </div>
                  </div>
                  {m.answered > 0 && (
                    <div className="mt-2.5 pl-4">
                      <div className="flex items-center justify-between text-[10.5px] font-medium text-stone-500">
                        <span>Accuracy</span>
                        <span className="font-mono">{m.pct}%</span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-stone-100">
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

        {/* Quick 5-Question Sprints */}
        <section>
          <div className="mb-2.5 text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
            Quick sprints
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {QUICK_STARTS.map((qs) => (
              <button
                key={qs.title}
                type="button"
                onClick={() => onQuickStart(qs.slug, qs.form, qs.chapter)}
                className="group flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-left transition hover:border-stone-400 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-semibold text-stone-900">
                    {qs.title}
                  </div>
                  <div className="mt-0.5 text-xs text-stone-500">{qs.form} · 5 questions</div>
                </div>
                <ArrowRight className="h-4 w-4 flex-none text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-stone-700" />
              </button>
            ))}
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
        {/* Single Consolidated Session Bar */}
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          <div className="flex flex-wrap items-start justify-between gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex items-center gap-1 font-medium text-stone-500 hover:text-stone-900 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Subjects
                </button>
                <span className="text-stone-300">/</span>
                <span className="font-medium text-stone-700">{session.subject.short}</span>
                <span>·</span>
                <span>{session.form}</span>
                <span>·</span>
                <span>{objLabel}</span>
                {session.aiGenerated && (
                  <>
                    <span>·</span>
                    <span className="font-medium text-teal-700">AI generated</span>
                  </>
                )}
                {session.bookLabel && (
                  <>
                    <span>·</span>
                    <span className="truncate text-teal-700">{session.bookLabel}</span>
                  </>
                )}
              </div>
              <h2 className="font-display mt-1 text-lg font-bold text-stone-900">
                {session.retryMode ? "Retry Missed Questions" : session.chapter || "Mixed Chapters"}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="font-mono text-sm font-semibold text-stone-900">
                  {correctCount} / {qs.length}
                </div>
                <div className="text-[11px] text-stone-500">
                  {answeredCount} of {qs.length} answered
                </div>
              </div>
            </div>
          </div>

          {/* Slim Question Step Strip + Progress Line */}
          <div className="border-t border-stone-100 bg-[#FAF9F6] px-4 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {qs.map((q, i) => {
                  const ch = answers[i];
                  const cls = !ch
                    ? "border-stone-200 bg-white text-stone-500"
                    : ch === q.answer
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : "border-rose-300 bg-rose-50 text-rose-700";
                  return (
                    <span
                      key={q.id}
                      className={`grid h-6 w-6 place-items-center rounded border font-mono text-[11px] font-semibold ${cls}`}
                    >
                      {!ch ? i + 1 : ch === q.answer ? "✓" : "✗"}
                    </span>
                  );
                })}
              </div>
              <span className="font-mono text-xs font-medium text-stone-500">{pctDone}%</span>
            </div>
          </div>
          <div className="h-[3px] w-full bg-stone-100">
            <div
              className="h-full bg-teal-700 transition-all duration-300"
              style={{ width: `${pctDone}%` }}
            />
          </div>
        </div>

        {/* Optional Formula Cheat Sheet */}
        {session.cheatNote && (
          <div className="rounded-xl border border-stone-200 bg-white">
            <button
              type="button"
              onClick={() => setCheatOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-stone-700 hover:text-stone-900 cursor-pointer"
            >
              <span>Formula &amp; key points sheet</span>
              {cheatOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {cheatOpen && (
              <div className="border-t border-stone-100 p-4">
                <NoteCard note={session.cheatNote} accent={session.subject.accent} />
              </div>
            )}
          </div>
        )}

        {/* Question Cards */}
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
              className="rounded-xl border border-stone-200 bg-white p-5 animate-rise"
            >
              {/* Clean Single-Line Metadata Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-mono rounded bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-800">
                    Q{i + 1}
                  </span>
                  {metaParts.length > 0 && (
                    <span className="truncate text-xs text-stone-500">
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
                    className="inline-flex flex-none items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Ask AI
                  </button>
                )}
              </div>

              <div className="mt-3 whitespace-pre-wrap text-[15.5px] font-medium leading-relaxed text-stone-900">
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
                        className="group flex w-full items-start gap-3 rounded-lg border border-stone-200 bg-white px-3.5 py-2.5 text-left transition hover:border-stone-400 hover:bg-[#FAF9F6] cursor-pointer"
                      >
                        <span className="font-mono mt-0.5 grid h-6 w-6 flex-none place-items-center rounded border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 transition group-hover:border-stone-900 group-hover:bg-stone-900 group-hover:text-white">
                          {letter}
                        </span>
                        <span className="pt-0.5 whitespace-pre-wrap text-[14.5px] text-stone-800">
                          {text}
                        </span>
                      </button>
                    );
                  }

                  const isAns = letter === q.answer;
                  const isPicked = letter === chosen;
                  const rowCls = isAns
                    ? "border-emerald-500 bg-emerald-50/70 text-emerald-950"
                    : isPicked
                      ? "border-rose-400 bg-rose-50/70 text-rose-950"
                      : "border-stone-200/70 bg-stone-50/50 text-stone-400";
                  const badgeCls = isAns
                    ? "bg-emerald-600 text-white"
                    : isPicked
                      ? "bg-rose-600 text-white"
                      : "bg-stone-200/80 text-stone-500";

                  return (
                    <div
                      key={letter}
                      className={`flex items-start gap-3 rounded-lg border px-3.5 py-2.5 ${rowCls}`}
                    >
                      <span
                        className={`font-mono mt-0.5 grid h-6 w-6 flex-none place-items-center rounded text-xs font-semibold ${badgeCls}`}
                      >
                        {letter}
                      </span>
                      <span className="pt-0.5 whitespace-pre-wrap text-[14.5px]">
                        {text}
                        {isAns ? " ✓" : isPicked ? " ✗" : ""}
                      </span>
                    </div>
                  );
                })}
              </div>

              {chosen && (
                <div
                  className={`mt-4 rounded-lg border border-l-[3px] p-4 text-sm leading-relaxed ${
                    isRight
                      ? "border-emerald-200 border-l-emerald-600 bg-emerald-50/40 text-stone-800"
                      : "border-rose-200 border-l-rose-600 bg-rose-50/40 text-stone-800"
                  }`}
                >
                  <div
                    className={`mb-1 text-xs font-semibold tracking-wide uppercase ${
                      isRight ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {isRight ? "Correct · +10 XP" : `Answer: ${q.answer}`}
                  </div>
                  <p className="whitespace-pre-wrap text-[13.5px] text-stone-700">{q.explanation}</p>
                  {q.textbook_point && (
                    <div className="mt-2 rounded-md border border-stone-200 bg-white px-3 py-2 text-xs text-stone-600">
                      <strong className="font-semibold text-stone-800">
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
                        className="inline-flex items-center gap-1.5 rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-stone-900 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-teal-700" />
                        {isRight ? "Explain deeper" : "Walk me through step by step"}
                      </button>
                    ) : (
                      <div className="mt-2 space-y-2.5 rounded-lg border border-stone-200 bg-white p-3.5 text-stone-800">
                        <div className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                          AI Tutor
                        </div>

                        <div className="space-y-2">
                          {thread.turns.map((turn, tIdx) => (
                            <div
                              key={tIdx}
                              className={`rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                                turn.role === "user"
                                  ? "ml-6 bg-stone-900 text-white"
                                  : "border border-stone-200 bg-[#FAF9F6] text-stone-800"
                              }`}
                            >
                              {turn.text}
                            </div>
                          ))}
                          {thread.loading && (
                            <div className="inline-flex items-center gap-1.5 text-xs text-stone-500">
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
                                  className="rounded-md border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-600 transition hover:border-stone-400 hover:text-stone-900 cursor-pointer"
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
                                className="flex-1 rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 outline-none focus:border-stone-900"
                              />
                              <button
                                type="submit"
                                disabled={!thread.draft.trim()}
                                className="inline-flex items-center gap-1 rounded-md bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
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

        {/* Clean Editorial Completion Card */}
        {allDone && (
          <div className="rounded-xl border border-stone-200 bg-white p-6 animate-rise">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <ScoreRing
                  value={correctCount}
                  total={qs.length}
                  label={`${correctCount}/${qs.length}`}
                />
                <div>
                  <div className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
                    Session Complete
                  </div>
                  <h3 className="font-display mt-0.5 text-xl font-bold text-stone-900">
                    {scorePct >= 80
                      ? "Excellent work"
                      : scorePct >= 60
                        ? "Good progress"
                        : "Review and try again"}
                  </h3>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-stone-500">
                    <span>
                      {correctCount}/{qs.length} correct
                    </span>
                    {elapsedDone !== null && <span>{formatElapsed(elapsedDone)}</span>}
                    <span>+{correctCount * 10 + (scorePct >= 80 ? 25 : 0)} XP</span>
                    <span>Best streak {bestStreak}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button
                type="button"
                onClick={onLoadAnother}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
              >
                Next set
              </button>
              <button
                type="button"
                disabled={generatingAi}
                onClick={onGenerateFreshAi}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 disabled:opacity-50 cursor-pointer"
              >
                {generatingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-teal-700" />
                )}
                {generatingAi ? "Generating..." : "5 AI questions"}
              </button>
              {missedQs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onRetryMissed(missedQs)}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Retry {missedQs.length} missed
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBackHome}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 cursor-pointer"
                >
                  All subjects
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenNotesFor(session.subject.slug, session.form, session.chapter)}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" /> Notes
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
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1 font-medium text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Subjects
              </button>
              <span className="text-stone-300">/</span>
              <span className="font-medium text-stone-700">{session.subject.short}</span>
              <span>·</span>
              <span>{session.form}</span>
              <span>·</span>
              <span>{session.subject.papers.written}</span>
              {sq.source_pages?.length > 0 && (
                <>
                  <span>·</span>
                  <span>{pagesText(sq.source_pages)}</span>
                </>
              )}
            </div>
            <h2 className="font-display mt-1 text-lg font-bold text-stone-900">{sq.chapter}</h2>
          </div>
          <span className="font-mono rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-stone-700">
            {markResult ? `${markResult.score} / ${sq.total_marks} marks` : `${sq.total_marks} marks`}
          </span>
        </div>

        {session.cheatNote && (
          <div className="rounded-xl border border-stone-200 bg-white">
            <button
              type="button"
              onClick={() => setCheatOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-stone-700 hover:text-stone-900 cursor-pointer"
            >
              <span>Formula &amp; key points sheet</span>
              {cheatOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {cheatOpen && (
              <div className="border-t border-stone-100 p-4">
                <NoteCard note={session.cheatNote} accent={session.subject.accent} />
              </div>
            )}
          </div>
        )}

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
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
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Ask AI
              </button>
            )}
          </div>

          <div className="whitespace-pre-wrap text-[15.5px] font-medium leading-relaxed text-stone-900">
            {sq.question}
          </div>

          {markResult ? (
            <div className="mt-5">
              <div className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Your Answer
              </div>
              <div className="mt-1.5 space-y-2.5 rounded-lg border border-stone-200 bg-[#FAF9F6] p-4 text-sm leading-relaxed text-stone-800">
                {submittedImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={submittedImage}
                    alt="Your handwritten working"
                    className="max-h-64 rounded-lg border border-stone-200 bg-white object-contain"
                  />
                )}
                {submittedAnswer && <div className="whitespace-pre-wrap">{submittedAnswer}</div>}
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-stone-700">Your answer</label>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-stone-900 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {draftPhoto ? "Replace photo" : "Upload handwritten photo"}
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
                <div className="mb-2.5 flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FAF9F6] p-2.5">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={draftPhoto.dataUrl}
                      alt="Handwritten answer preview"
                      className="h-14 w-14 rounded-md border border-stone-200 bg-white object-cover"
                    />
                    <div>
                      <div className="text-xs font-semibold text-stone-800">
                        Handwritten photo attached
                      </div>
                      <div className="text-[11px] text-stone-500">
                        Will be read and marked against the KSSM scheme.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftPhoto(null)}
                    aria-label="Remove handwritten photo"
                    className="grid h-7 w-7 place-items-center rounded text-stone-400 hover:bg-stone-200 hover:text-stone-700 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {photoErr && (
                <div className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
                  {photoErr}
                </div>
              )}

              <textarea
                rows={7}
                maxLength={10000}
                value={draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                placeholder={"Label your answer by part:\n(a) ...\n(b) ..."}
                className="w-full rounded-lg border border-stone-200 bg-white p-3.5 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 outline-none focus:border-stone-900"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-stone-400">
                <span>
                  {words} word{words === 1 ? "" : "s"}
                  {draftPhoto ? " · 1 photo attached" : ""}
                </span>
              </div>
              <button
                type="button"
                disabled={grading || (!draftAnswer.trim() && !draftPhoto)}
                onClick={() => onSubmitSubjective(draftAnswer.trim(), draftPhoto)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
              >
                {grading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {grading ? "Marking against SPM scheme..." : "Submit for marking"}
              </button>
            </div>
          )}
        </div>

        {markResult && (
          <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 animate-rise">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <ScoreRing
                value={markResult.score}
                total={markResult.total_marks}
                label={`${markResult.score}/${markResult.total_marks}`}
              />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold tracking-wider text-stone-400 uppercase">
                    Examiner Feedback
                  </span>
                  <span className="text-stone-300">·</span>
                  <span className="font-medium text-teal-700">
                    {markResult.mode === "ai" ? "AI Examiner" : "Offline Rubric"}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-stone-800">{markResult.feedback}</p>
                {markResult.part_scores?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {markResult.part_scores.map((ps, idx) => (
                      <span
                        key={idx}
                        className="font-mono rounded border border-stone-200 bg-[#FAF9F6] px-2 py-0.5 text-xs font-medium text-stone-700"
                      >
                        {ps}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-4">
                <h4 className="text-xs font-semibold tracking-wider text-emerald-800 uppercase">
                  Points Earned
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-stone-800">
                  {markResult.points_earned.length > 0 ? (
                    markResult.points_earned.map((p, idx) => <li key={idx}>{p}</li>)
                  ) : (
                    <li>–</li>
                  )}
                </ul>
              </div>
              <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-4">
                <h4 className="text-xs font-semibold tracking-wider text-amber-900 uppercase">
                  Points Missed
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-stone-800">
                  {markResult.points_missed.length > 0 ? (
                    markResult.points_missed.map((p, idx) => <li key={idx}>{p}</li>)
                  ) : (
                    <li>None — all key points covered.</li>
                  )}
                </ul>
              </div>
            </div>

            <div className="space-y-2">
              <div className="rounded-lg border border-stone-200 bg-[#FAF9F6]">
                <button
                  type="button"
                  onClick={() => setSchemeOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-stone-800 cursor-pointer"
                >
                  <span>SPM Marking Scheme</span>
                  {schemeOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {schemeOpen && (
                  <ul className="list-disc space-y-1 border-t border-stone-200 px-8 py-3 text-sm leading-relaxed text-stone-700">
                    {sq.marking_scheme.map((line, idx) => (
                      <li key={idx}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-lg border border-stone-200 bg-[#FAF9F6]">
                <button
                  type="button"
                  onClick={() => setModelOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-stone-800 cursor-pointer"
                >
                  <span>Model Answer</span>
                  {modelOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {modelOpen && (
                  <div className="whitespace-pre-wrap border-t border-stone-200 px-4 py-3 text-sm leading-relaxed text-stone-700">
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
                className="flex items-center justify-center rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
              >
                Try another essay
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="flex items-center justify-center rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:border-stone-400 cursor-pointer"
              >
                All subjects
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
