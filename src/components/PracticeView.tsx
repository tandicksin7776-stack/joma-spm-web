"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  FileText,
  Flame,
  Loader2,
  MessageSquare,
  Music2,
  Pause,
  PenLine,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Star,
  Timer,
  Upload,
  X,
  Zap,
} from "lucide-react";
import {
  BUDDY_QUOTES,
  getScholarRank,
  getSubjectStars,
  getTotalAcademyStars,
} from "@/lib/campusRank";
import { compressImageFile, type CompressedImage } from "@/lib/image";
import { parseTextbookPdf } from "@/lib/pdf";
import { chapterStatKey } from "@/lib/storage";
import {
  SubjectIcon,
  getSubjectTheme,
  type SubjectStream,
} from "@/lib/subjectIcons";
import type { PinnedQuestionContext } from "./GeminiChatSidebar";
import {
  QUICK_STARTS,
  formatCountdown,
  formatElapsed,
  pagesText,
  shortChapter,
} from "@/lib/data";
import type {
  ChapterNote,
  Difficulty,
  Letter,
  LoadedPdf,
  MarkResult,
  McqQuestion,
  ProgressState,
  SubjectMeta,
  SubjectiveQuestion,
} from "@/lib/types";
import { NoteCard } from "./NoteCard";
import { ScoreRing } from "./ScoreRing";

/**
 * Original Malaysian-uniform anime study buddy art ("Aina").
 * Replace `public/mascot-aina.webp` or change this path anytime to swap in your own character art.
 */
const MASCOT_AVATAR_URL = "/mascot-aina.webp";

const LETTERS: Letter[] = ["A", "B", "C", "D"];
const COUNTS = [5, 10, 20];
const DIFFICULTIES: Difficulty[] = ["All", "Easy", "Medium", "Hard"];
const FOCUS_PRESETS = [
  { label: "25m Focus", minutes: 25 },
  { label: "15m Sprint", minutes: 15 },
  { label: "5m Break", minutes: 5 },
];
const STREAM_TABS: Array<{ id: "All" | SubjectStream; label: string }> = [
  { id: "All", label: "All Subjects" },
  { id: "Core", label: "Core" },
  { id: "STEM", label: "STEM" },
  { id: "Commerce", label: "Commerce & Arts" },
];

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
  subjectStudioOpen: boolean;
  form: string;
  count: number;
  difficulty: Difficulty;
  source: "syllabus" | "textbook";
  topic: string;
  pdfMeta: LoadedPdf | null;
  pageFrom: number;
  pageTo: number;
  loadingQuiz: boolean;
  generatingAi: boolean;
  progress: ProgressState;
  focusDurationMin: number;
  focusRemaining: number;
  focusRunning: boolean;
  focusPlayBgm: boolean;
  onToggleFocusPlayBgm: () => void;
  onSelectFocusPreset: (minutes: number) => void;
  onToggleFocusTimer: () => void;
  onResetFocusTimer: () => void;
  session: ActiveQuizSession | null;
  answers: Record<number, Letter>;
  elapsedDone: number | null;
  markResult: MarkResult | null;
  submittedAnswer: string;
  submittedImage?: string | null;
  grading: boolean;
  onOpenSubjectStudio: (slug: string) => void;
  onCloseSubjectStudio: () => void;
  onFormChange: (form: string) => void;
  onCountChange: (count: number) => void;
  onDifficultyChange: (diff: Difficulty) => void;
  onSourceChange: (src: "syllabus" | "textbook") => void;
  onTopicChange: (topic: string) => void;
  onPdfLoaded: (file: File | null, meta: LoadedPdf | null, from: number, to: number) => void;
  onPageRangeChange: (from: number, to: number) => void;
  onStartChapterMcq: (chapter: string, qCount?: number) => void;
  onStartChapterEssay: (chapter: string) => void;
  onQuickStart: (slug: string, form: string, chapter: string) => void;
  onDailyQuest: () => void;
  onOpenMistakes: () => void;
  onOpenMock: () => void;
  onOpenProgress: () => void;
  onAnswerMcq: (qIndex: number, letter: Letter) => void;
  onSubmitSubjective: (answerText: string, answerImage?: CompressedImage | null) => void;
  onLoadAnother: () => void;
  onGenerateFreshAi: (chapter?: string) => void;
  onTryAnotherChapterEssay: () => void;
  onRetryMissed: (missed: McqQuestion[]) => void;
  onOpenNotesFor: (slug: string, form: string, chapter: string) => void;
  onBackToStudio: () => void;
  onBackHome: () => void;
  onAskChatbot?: (q: PinnedQuestionContext) => void;
  compactGrid?: boolean;
}

export function PracticeView({
  subjects,
  selectedSubject,
  subjectStudioOpen,
  form,
  count,
  difficulty,
  source,
  topic,
  pdfMeta,
  pageFrom,
  pageTo,
  loadingQuiz,
  generatingAi,
  progress,
  focusDurationMin,
  focusRemaining,
  focusRunning,
  focusPlayBgm,
  onToggleFocusPlayBgm,
  onSelectFocusPreset,
  onToggleFocusTimer,
  onResetFocusTimer,
  session,
  answers,
  elapsedDone,
  markResult,
  submittedAnswer,
  submittedImage,
  grading,
  onOpenSubjectStudio,
  onCloseSubjectStudio,
  onFormChange,
  onCountChange,
  onDifficultyChange,
  onSourceChange,
  onTopicChange,
  onPdfLoaded,
  onPageRangeChange,
  onStartChapterMcq,
  onStartChapterEssay,
  onQuickStart,
  onDailyQuest,
  onOpenMistakes,
  onOpenMock,
  onOpenProgress,
  onAnswerMcq,
  onSubmitSubjective,
  onLoadAnother,
  onGenerateFreshAi,
  onTryAnotherChapterEssay,
  onRetryMissed,
  onOpenNotesFor,
  onBackToStudio,
  onBackHome,
  onAskChatbot,
  compactGrid = false,
}: PracticeViewProps) {
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [streamFilter, setStreamFilter] = useState<"All" | SubjectStream>("All");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pdfReading, setPdfReading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState(0);

  const [cheatOpen, setCheatOpen] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState("");
  const [draftPhoto, setDraftPhoto] = useState<CompressedImage | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [schemeOpen, setSchemeOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [tutorThreads, setTutorThreads] = useState<Record<number, TutorThreadState>>({});

  const chapterStats = progress.chapterStats;

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfError(null);
    setPdfReading(true);
    try {
      const meta = await parseTextbookPdf(file);
      setSelectedSection(0);
      onSourceChange("textbook");
      onPdfLoaded(file, meta, 1, Math.min(meta.numPages, 10));
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Could not read that PDF file.");
    } finally {
      setPdfReading(false);
    }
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

  // =========================================================================
  // 1. ENGAGING OUTSIDE: LIGHT ANIME / MODERN CAMPUS HOME DASHBOARD
  // =========================================================================
  if (!session && !subjectStudioOpen) {
    const rankInfo = getScholarRank(progress.xp);
    const academyStars = getTotalAcademyStars(subjects, chapterStats);
    const currentQuote = BUDDY_QUOTES[quoteIdx % BUDDY_QUOTES.length];
    const visibleSubjects =
      streamFilter === "All"
        ? subjects
        : subjects.filter((s) => getSubjectTheme(s.slug).stream === streamFilter);

    return (
      <div className="space-y-8 animate-rise">
        {/* Scenic Anime Campus Sky Hero Stage (Visual Novel Buddy + Bounty + Focus Domain) */}
        <section className="relative overflow-hidden rounded-3xl border-2 border-slate-900 bg-sky-100 shadow-[5px_5px_0_#0F172A]">
          {/* Makoto Shinkai-Style Sunlit Anime Sky Backdrop */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/campus-sky.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/88 via-white/70 to-sky-900/10"
          />

          {/* Drifting Pink Sakura Petals */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <span
              className="sakura-petal absolute top-4 left-[14%] h-2.5 w-3.5 rounded-full bg-pink-300/90"
              style={{ animationDelay: "0s" }}
            />
            <span
              className="sakura-petal absolute top-2 left-[42%] h-2 w-3 rounded-full bg-pink-200/95"
              style={{ animationDelay: "1.8s" }}
            />
            <span
              className="sakura-petal absolute top-6 left-[64%] h-2.5 w-3.5 rounded-full bg-pink-300/85"
              style={{ animationDelay: "3.4s" }}
            />
            <span
              className="sakura-petal absolute top-1 left-[82%] h-2 w-3 rounded-full bg-rose-200/90"
              style={{ animationDelay: "5.1s" }}
            />
          </div>

          <div className="relative z-10 grid grid-cols-1 gap-5 p-5 sm:p-6 lg:grid-cols-12">
            {/* Left: Visual Novel Character Card (Aina) + SPM Bounty & Rank */}
            <div className="flex flex-col justify-between gap-4 lg:col-span-7">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                {/* Original Malaysian-Uniform Anime Character Portrait */}
                <div className="relative flex-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={MASCOT_AVATAR_URL}
                    alt="Aina — Jom A+ Study Buddy"
                    width={156}
                    height={156}
                    className="h-32 w-32 rounded-2xl border-2 border-slate-900 bg-sky-50 object-cover shadow-[4px_4px_0_#0F172A] sm:h-36 sm:w-36"
                  />
                  <span className="anime-tag absolute -top-2 -left-2 rounded-md border-[1.5px] border-slate-900 bg-pink-500 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-[2px_2px_0_#0F172A]">
                    <span>AINA</span>
                  </span>
                  <span className="absolute -right-2 -bottom-2 rounded-lg border-2 border-slate-900 bg-amber-400 px-2 py-0.5 font-mono text-[11px] font-extrabold text-slate-950 shadow-[2px_2px_0_#0F172A]">
                    A+
                  </span>
                </div>

                {/* Visual Novel Speech Box */}
                <div className="w-full min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="anime-tag rounded-md border-[1.5px] border-slate-900 bg-indigo-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-[2px_2px_0_#0F172A]">
                        <span>A+ Study Buddy</span>
                      </span>
                      <span className="anime-tag rounded-md border-[1.5px] border-slate-900 bg-amber-300 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-slate-950 uppercase">
                        <span>{currentQuote.tag}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuoteIdx((n) => (n + 1) % BUDDY_QUOTES.length)}
                      title="Next anime quote"
                      className="cel-btn-sm inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-slate-900 cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3 text-indigo-600" /> Next Line
                    </button>
                  </div>

                  <div className="mt-2.5 rounded-2xl border-2 border-slate-900 bg-white/95 px-4 py-3 text-sm font-bold leading-relaxed text-slate-900 shadow-[3px_3px_0_#0F172A]">
                    &ldquo;{currentQuote.line}&rdquo;
                  </div>
                </div>
              </div>

              {/* Shonen-Style SPM Bounty & Scholar Rank HUD */}
              <div className="rounded-2xl border-2 border-slate-900 bg-white/95 p-4 shadow-[3px_3px_0_#0F172A]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onOpenProgress}
                      style={{
                        backgroundColor: rankInfo.rank.badgeBg,
                        color: rankInfo.rank.badgeColor,
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-slate-900 px-3 py-1 text-xs font-extrabold transition hover:-translate-y-0.5 cursor-pointer"
                    >
                      <Award className="h-3.5 w-3.5" />
                      Rank {rankInfo.rank.level} · {rankInfo.rank.title}
                    </button>
                    <button
                      type="button"
                      onClick={onOpenProgress}
                      className="inline-flex items-center gap-1 rounded-xl border-[1.5px] border-slate-900 bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-950 transition hover:-translate-y-0.5 cursor-pointer"
                    >
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-600" />
                      {academyStars.earned}/{academyStars.total} Stars
                    </button>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-extrabold tracking-widest text-indigo-600 uppercase">
                      SPM BOUNTY
                    </span>
                    <div className="font-mono text-xl font-extrabold leading-none text-slate-900">
                      {rankInfo.bounty.toLocaleString()}{" "}
                      <span className="text-xs text-amber-600">PT</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="h-3 w-full overflow-hidden rounded-full border-[1.5px] border-slate-900 bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-400 transition-all duration-500"
                      style={{ width: `${Math.max(8, rankInfo.pct)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-slate-600">
                    <span>
                      {rankInfo.nextRank
                        ? `Next rank: ${rankInfo.nextRank.title}`
                        : "Max Scholar Rank achieved!"}
                    </span>
                    {rankInfo.nextRank && (
                      <span className="font-mono font-extrabold text-indigo-700">
                        {rankInfo.remaining.toLocaleString()} PT to go
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Focus Domain (25m) + Auto Anime BGM Deck */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-slate-900 bg-white/95 p-5 shadow-[4px_4px_0_#0F172A] backdrop-blur lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="anime-tag inline-flex items-center gap-1 rounded-md border-[1.5px] border-slate-900 bg-slate-900 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300 uppercase">
                    <span className="inline-flex items-center gap-1">
                      <Timer className="h-3 w-3" /> Focus Domain
                    </span>
                  </span>
                  <div className="flex items-center gap-1">
                    {FOCUS_PRESETS.map((p) => (
                      <button
                        key={p.minutes}
                        type="button"
                        onClick={() => onSelectFocusPreset(p.minutes)}
                        className={`rounded-lg border px-2 py-0.5 font-mono text-[11px] font-extrabold transition cursor-pointer ${
                          focusDurationMin === p.minutes
                            ? "border-slate-900 bg-indigo-600 text-white"
                            : "border-slate-200 bg-slate-100 text-slate-600 hover:border-slate-900"
                        }`}
                      >
                        {p.minutes}m
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border-[1.5px] border-slate-900/20 bg-gradient-to-br from-indigo-50/80 to-sky-50/60 px-4 py-3">
                  <div>
                    <div className="font-mono text-3xl font-extrabold tracking-tight text-slate-900">
                      {formatCountdown(focusRemaining)}
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold text-indigo-700">
                      {focusRunning
                        ? "Domain expanded — zero distraction!"
                        : focusRemaining === 0
                          ? "Domain cleared! Claim your rest."
                          : "Timed study block with anime BGM"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onResetFocusTimer}
                    title="Reset timer"
                    aria-label="Reset Focus Domain timer"
                    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:border-slate-900 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>

                <label className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                  <span className="inline-flex items-center gap-1.5">
                    <Music2 className="h-3.5 w-3.5 text-pink-500" />
                    Auto-play Anime Piano BGM
                  </span>
                  <input
                    type="checkbox"
                    checked={focusPlayBgm}
                    onChange={onToggleFocusPlayBgm}
                    className="h-3.5 w-3.5 rounded accent-indigo-600 cursor-pointer"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onToggleFocusTimer}
                  className={`font-display cel-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white cursor-pointer ${
                    focusRunning ? "bg-emerald-600" : "bg-indigo-600"
                  }`}
                >
                  {focusRunning ? (
                    <>
                      <Pause className="h-4 w-4" /> Pause Focus Domain
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 fill-amber-300 text-amber-300" /> Enter Focus Domain (
                      {focusDurationMin}m)
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={loadingQuiz}
                    onClick={onDailyQuest}
                    className="cel-btn-sm flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                  >
                    {loadingQuiz ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-slate-950" />
                    )}
                    Daily 5-Q Quest
                  </button>

                  {progress.mistakes.length > 0 ? (
                    <button
                      type="button"
                      onClick={onOpenMistakes}
                      className="cel-btn-sm flex items-center justify-center gap-1 rounded-xl bg-pink-100 px-3 py-2 text-xs font-extrabold text-rose-900 cursor-pointer"
                    >
                      Fix {progress.mistakes.length} Mistakes
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenMock}
                      className="cel-btn-sm flex items-center justify-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-slate-900 cursor-pointer"
                    >
                      <Timer className="h-3.5 w-3.5 text-indigo-600" /> Mock Paper
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Vibrant Cel-Shaded Campus Subjects Grid with Collectible A+ Mastery Stars */}
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-extrabold text-slate-900">
                SPM Subjects &amp; A+ Stars
              </h1>
              <p className="text-xs font-semibold text-slate-500">
                Select any subject to open chapters, quizzes, essays &amp; minimalist study notes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STREAM_TABS.map((t) => {
                const active = streamFilter === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStreamFilter(t.id)}
                    className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white shadow-[2px_2px_0_#4F46E5]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-900 hover:text-slate-900"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`grid grid-cols-2 gap-3.5 ${
              compactGrid ? "sm:grid-cols-3" : "sm:grid-cols-3 lg:grid-cols-4"
            }`}
          >
            {visibleSubjects.map((s) => {
              const theme = getSubjectTheme(s.slug);
              const isFullSpan = s.forms.length === 5;
              const span = isFullSpan ? "F1–F5" : "F4–F5";
              const st = getSubjectStars(s.slug, chapterStats);
              const isMastered = st.stars === 3;

              return (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => onOpenSubjectStudio(s.slug)}
                  style={{
                    backgroundImage: `linear-gradient(145deg, ${theme.paper} 0%, #FFFFFF 58%)`,
                  }}
                  className={`campus-card-interactive group relative flex min-h-[132px] flex-col justify-between overflow-hidden rounded-2xl p-4 text-left cursor-pointer ${
                    isMastered ? "!border-emerald-600" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="grid h-10 w-10 flex-none place-items-center rounded-xl border-2 border-slate-900 bg-white shadow-[2px_2px_0_#0F172A] transition group-hover:scale-105"
                      style={{ color: theme.spine }}
                    >
                      <SubjectIcon slug={s.slug} className="h-5 w-5" />
                    </span>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`anime-tag rounded-md border border-slate-900/25 px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                          isFullSpan
                            ? "bg-indigo-600 text-white"
                            : "bg-white/90 text-slate-700"
                        }`}
                      >
                        <span>{span}</span>
                      </span>
                      <div
                        className="flex items-center gap-0.5 rounded-md bg-white/85 px-1.5 py-0.5"
                        aria-label={`${st.stars} of 3 A+ mastery stars`}
                      >
                        {[1, 2, 3].map((idx) => (
                          <Star
                            key={idx}
                            className={`h-3.5 w-3.5 ${
                              idx <= st.stars
                                ? "fill-amber-400 text-amber-500"
                                : "fill-slate-100 text-slate-300"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display truncate text-[15.5px] font-extrabold text-slate-900 group-hover:text-indigo-700">
                        {s.short}
                      </span>
                      {isMastered && (
                        <span className="rounded-md border border-slate-900 bg-emerald-400 px-1.5 py-0.5 text-[9.5px] font-extrabold text-slate-950">
                          A+
                        </span>
                      )}
                    </div>

                    {st.answered > 0 ? (
                      <div className="mt-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                          <span>{s.counts.chapters} ch</span>
                          <span
                            className={`font-mono font-extrabold ${
                              isMastered ? "text-emerald-700" : "text-indigo-700"
                            }`}
                          >
                            {st.pct}%
                          </span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-slate-900/30 bg-white">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${st.pct}%`,
                              backgroundColor: isMastered ? "#10B981" : theme.spine,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1 flex items-center justify-between text-xs font-bold text-slate-600">
                        <span>{s.counts.chapters} chapters</span>
                        <ArrowRight className="h-4 w-4 text-slate-900 transition group-hover:translate-x-1" />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Quick 5-Question Sprints */}
        <section>
          <div className="mb-3 flex items-center gap-2">
            <Flame className="h-4 w-4 fill-amber-400 text-amber-500" />
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Quick Training Sprints
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {QUICK_STARTS.map((qs) => {
              const theme = getSubjectTheme(qs.slug);
              const meta = subjects.find((s) => s.slug === qs.slug);
              return (
                <button
                  key={qs.title}
                  type="button"
                  onClick={() => onQuickStart(qs.slug, qs.form, qs.chapter)}
                  className="campus-card-interactive group flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 text-left cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="grid h-10 w-10 flex-none place-items-center rounded-xl border-[1.5px]"
                      style={{
                        backgroundColor: meta?.tint || "#EEF2FF",
                        borderColor: `${theme.spine}45`,
                        color: theme.spine,
                      }}
                    >
                      <SubjectIcon slug={qs.slug} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display truncate text-sm font-extrabold text-slate-900 group-hover:text-indigo-700">
                        {qs.title}
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-slate-500">
                        {qs.form} · 5 MCQs · +5,000 Bounty PT
                      </div>
                    </div>
                  </div>
                  <span className="grid h-8 w-8 flex-none place-items-center rounded-xl bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-600 group-hover:text-white">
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

  // =========================================================================
  // 2. SUBJECT CHAPTER PICKER (Transition Gate Into Minimalist Quiz / Notes)
  // =========================================================================
  if (!session && subjectStudioOpen) {
    const theme = getSubjectTheme(selectedSubject.slug);
    const chapters = selectedSubject.chapters[form] || [];
    const st = getSubjectStars(selectedSubject.slug, chapterStats);
    const hasFilterActive =
      difficulty !== "All" || source === "textbook" || Boolean(topic.trim());

    return (
      <div className="space-y-6 animate-rise">
        <section className="campus-card rounded-2xl bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span
                className="grid h-12 w-12 flex-none place-items-center rounded-2xl border-[1.5px]"
                style={{
                  backgroundColor: selectedSubject.tint,
                  borderColor: `${theme.spine}45`,
                  color: theme.spine,
                }}
              >
                <SubjectIcon slug={selectedSubject.slug} className="h-6 w-6" />
              </span>
              <div>
                <button
                  type="button"
                  onClick={onCloseSubjectStudio}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-indigo-700 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Campus
                </button>
                <h1 className="font-display mt-1 text-2xl font-extrabold text-slate-900">
                  {selectedSubject.name}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                  <span>
                    {chapters.length} chapters in {form}
                  </span>
                  <span>·</span>
                  <span>{selectedSubject.language}</span>
                  {selectedSubject.papers.objective === null && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                      Written-only ({selectedSubject.papers.written}) · MCQs are extra drill
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3].map((idx) => (
                  <Star
                    key={idx}
                    className={`h-4 w-4 ${
                      idx <= st.stars
                        ? "fill-amber-400 text-amber-500"
                        : "fill-white text-amber-200"
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-xs font-extrabold text-amber-900">
                {st.answered > 0 ? `${st.pct}%` : "0/3 Stars"}
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedSubject.forms.map((f) => {
                const active = f === form;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onFormChange(f)}
                    className={`rounded-xl border-[1.5px] px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                      active
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                    }`}
                  >
                    {f}
                  </button>
                );
              })}

              <div className="ml-1 flex items-center rounded-xl border-[1.5px] border-slate-200 bg-slate-50 p-0.5">
                {COUNTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onCountChange(c)}
                    className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition cursor-pointer ${
                      count === c ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {c}Q
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loadingQuiz || generatingAi}
                onClick={() => onStartChapterMcq("")}
                className="font-display cel-btn-sm inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
              >
                {loadingQuiz ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-white" />
                )}
                Start {count} Mixed MCQs
              </button>

              <button
                type="button"
                disabled={loadingQuiz || generatingAi}
                onClick={() => onGenerateFreshAi("")}
                className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
              >
                {generatingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {generatingAi ? "Generating..." : "5 Fresh AI Qs"}
              </button>

              <button
                type="button"
                disabled={loadingQuiz || generatingAi}
                onClick={() => onStartChapterEssay("")}
                className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-slate-400 cursor-pointer"
              >
                <PenLine className="h-3.5 w-3.5" /> Essay
              </button>

              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border-[1.5px] px-3 py-2 text-xs font-bold transition cursor-pointer ${
                  filtersOpen || hasFilterActive
                    ? "border-indigo-400 bg-indigo-50 text-indigo-800"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {hasFilterActive ? "Filters · On" : "PDF & Filters"}
              </button>
            </div>
          </div>

          {filtersOpen && (
            <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <div className="mb-1.5 text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                  Difficulty
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onDifficultyChange(d)}
                      className={`rounded-lg border py-1.5 text-[11px] font-bold transition cursor-pointer ${
                        difficulty === d
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="studio-subtopic"
                  className="mb-1.5 block text-[11px] font-extrabold tracking-wider text-slate-500 uppercase"
                >
                  Subtopic Keyword
                </label>
                <input
                  id="studio-subtopic"
                  type="text"
                  maxLength={150}
                  value={topic}
                  onChange={(e) => onTopicChange(e.target.value)}
                  placeholder="e.g. Newton's Law, Rumusan"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                  <span>DELIMa Textbook PDF</span>
                  {pdfMeta && (
                    <button
                      type="button"
                      onClick={() => {
                        onPdfLoaded(null, null, 1, 10);
                        onSourceChange("syllabus");
                      }}
                      className="text-[11px] font-bold text-rose-600 underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {!pdfMeta ? (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-400">
                    {pdfReading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                    ) : (
                      <Upload className="h-3.5 w-3.5 text-indigo-600" />
                    )}
                    <span>{pdfReading ? "Reading PDF..." : "Upload Textbook PDF"}</span>
                    <input
                      type="file"
                      accept="application/pdf"
                      onChange={handlePdfUpload}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 truncate text-xs font-bold text-slate-900">
                      <FileText className="h-3.5 w-3.5 flex-none text-indigo-600" />
                      <span className="truncate">{pdfMeta.name}</span>
                    </div>
                    {pdfMeta.sections.length > 0 && (
                      <select
                        aria-label="Chapter in PDF"
                        value={selectedSection}
                        onChange={(e) => {
                          const idx = Number(e.target.value);
                          setSelectedSection(idx);
                          if (idx > 0) {
                            const sec = pdfMeta.sections[idx - 1];
                            if (sec) onPageRangeChange(sec.start, sec.end);
                          }
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value={0}>Custom page range</option>
                        {pdfMeta.sections.map((sec, i) => (
                          <option key={i} value={i + 1}>
                            {sec.title} (p. {sec.start}–{sec.end})
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-bold text-slate-500">p.</span>
                      <input
                        type="number"
                        min={1}
                        max={pdfMeta.numPages}
                        value={pageFrom}
                        onChange={(e) =>
                          onPageRangeChange(Math.max(1, Number(e.target.value) || 1), pageTo)
                        }
                        className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono font-bold"
                      />
                      <span>–</span>
                      <input
                        type="number"
                        min={1}
                        max={pdfMeta.numPages}
                        value={pageTo}
                        onChange={(e) =>
                          onPageRangeChange(
                            pageFrom,
                            Math.min(
                              pdfMeta.numPages,
                              Math.max(1, Number(e.target.value) || 1)
                            )
                          )
                        }
                        className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono font-bold"
                      />
                    </div>
                  </div>
                )}
                {pdfError && <p className="mt-1 text-xs font-semibold text-rose-600">{pdfError}</p>}
              </div>
            </div>
          )}
        </section>

        {/* Chapter List */}
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              {form} Chapters ({chapters.length})
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              Choose Quiz, Essay, or clean Notes
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {chapters.map((ch, idx) => {
              const stat = chapterStats[chapterStatKey(selectedSubject.slug, form, ch)];
              const pct =
                stat && stat.answered > 0 ? Math.round((stat.correct / stat.answered) * 100) : null;
              return (
                <div
                  key={ch}
                  className="campus-card-interactive flex flex-col justify-between gap-3 rounded-2xl bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="font-mono mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-600">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <h3 className="text-[14.5px] font-bold leading-snug text-slate-900">{ch}</h3>
                    </div>
                    {pct !== null && (
                      <span
                        className={`font-mono flex-none rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                          pct >= 80
                            ? "bg-emerald-50 text-emerald-700"
                            : pct >= 50
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {pct}%
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pl-8">
                    <button
                      type="button"
                      disabled={loadingQuiz}
                      onClick={() => onStartChapterMcq(ch, count)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-700 cursor-pointer"
                    >
                      <Play className="h-3 w-3 fill-white" /> Quiz ({count})
                    </button>
                    <button
                      type="button"
                      disabled={loadingQuiz}
                      onClick={() => onStartChapterEssay(ch)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-slate-400 cursor-pointer"
                    >
                      <PenLine className="h-3 w-3" /> Essay
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenNotesFor(selectedSubject.slug, form, ch)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-slate-400 cursor-pointer"
                    >
                      <BookOpen className="h-3 w-3" /> Notes
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // 3. STRICT MINIMALIST ZONE: OBJECTIVE MCQ QUIZ (Zero Distraction)
  // =========================================================================
  if (session?.kind === "mcq" && session.questions) {
    const qs = session.questions;
    const answeredCount = Object.keys(answers).length;
    const correctCount = qs.reduce((acc, q, i) => acc + (answers[i] === q.answer ? 1 : 0), 0);
    const pctDone = Math.round((answeredCount / Math.max(1, qs.length)) * 100);
    const allDone = answeredCount === qs.length && qs.length > 0;
    const scorePct = qs.length > 0 ? Math.round((correctCount / qs.length) * 100) : 0;
    const missedQs = qs.filter((q, i) => answers[i] && answers[i] !== q.answer);
    const objLabel = session.subject.papers.objective || "Extra practice";

    return (
      <div className="mx-auto max-w-[740px] space-y-5 animate-rise">
        {/* Minimalist Academic Header */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={onBackToStudio}
                  className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> {session.subject.short}
                </button>
                <span className="text-slate-300">/</span>
                <span>{session.form}</span>
                <span>·</span>
                <span>{objLabel}</span>
                {session.aiGenerated && <span>· AI Generated</span>}
                {session.bookLabel && <span className="truncate">· {session.bookLabel}</span>}
              </div>
              <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
                {session.retryMode ? "Retry Missed Questions" : session.chapter || "Mixed Chapters"}
              </h1>
            </div>

            <div className="text-right">
              <div className="font-mono text-sm font-semibold text-slate-900">
                {correctCount} / {qs.length}
              </div>
              <div className="text-[11px] text-slate-500">
                {answeredCount} of {qs.length} answered
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-2">
            <div className="flex flex-wrap gap-1">
              {qs.map((q, i) => {
                const ch = answers[i];
                const cls = !ch
                  ? "border-slate-200 bg-white text-slate-500"
                  : ch === q.answer
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-rose-300 bg-rose-50 text-rose-700";
                return (
                  <span
                    key={q.id}
                    className={`grid h-6 w-6 place-items-center rounded border font-mono text-[11px] font-medium ${cls}`}
                  >
                    {!ch ? i + 1 : ch === q.answer ? "✓" : "✗"}
                  </span>
                );
              })}
            </div>
            <span className="font-mono text-xs text-slate-500">{pctDone}%</span>
          </div>
          <div className="h-[2px] w-full bg-slate-100">
            <div
              className="h-full bg-slate-900 transition-all duration-300"
              style={{ width: `${pctDone}%` }}
            />
          </div>
        </div>

        {/* Optional Formula Reference */}
        {session.cheatNote && (
          <div className="rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setCheatOpen((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-3 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <span>Formula &amp; Reference Sheet</span>
              {cheatOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {cheatOpen && (
              <div className="border-t border-slate-100 p-5">
                <NoteCard note={session.cheatNote} />
              </div>
            )}
          </div>
        )}

        {/* Clean High-Contrast Question Papers */}
        {qs.map((q, i) => {
          const chosen = answers[i];
          const isRight = chosen === q.answer;
          const thread = tutorThreads[i];
          const isBm = session.subject.language === "Bahasa Melayu";
          const quickPrompts = isBm
            ? ["Terangkan lebih mudah", "Mengapa pilihan saya salah?", "Beri contoh lain"]
            : ["Explain simply", "Why is my choice wrong?", "Give another example"];

          const metaParts = [
            !session.chapter && q.chapter ? shortChapter(q.chapter, 44) : null,
            q.difficulty || null,
            q.level || null,
            q.source_pages?.length ? pagesText(q.source_pages) : null,
          ].filter(Boolean);

          return (
            <article key={q.id} className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-800">
                    Q{i + 1}
                  </span>
                  {metaParts.length > 0 && (
                    <span className="truncate">{metaParts.join(" · ")}</span>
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
                    className="inline-flex flex-none items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Ask AI
                  </button>
                )}
              </div>

              <div className="mt-4 whitespace-pre-wrap text-[16px] font-medium leading-[1.68] text-slate-900">
                {q.question}
              </div>

              <div className="mt-5 space-y-2">
                {LETTERS.map((letter) => {
                  const text = q.options[letter];
                  if (!chosen) {
                    return (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => onAnswerMcq(i, letter)}
                        className="group flex w-full items-start gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-slate-400 hover:bg-slate-50/70 cursor-pointer"
                      >
                        <span className="font-mono mt-0.5 grid h-6 w-6 flex-none place-items-center rounded border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 transition group-hover:border-slate-900 group-hover:bg-slate-900 group-hover:text-white">
                          {letter}
                        </span>
                        <span className="pt-0.5 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">
                          {text}
                        </span>
                      </button>
                    );
                  }

                  const isAns = letter === q.answer;
                  const isPicked = letter === chosen;
                  const rowCls = isAns
                    ? "border-emerald-500 bg-emerald-50/60 text-slate-900"
                    : isPicked
                      ? "border-rose-400 bg-rose-50/60 text-slate-900"
                      : "border-slate-100 bg-slate-50/40 text-slate-400";
                  const badgeCls = isAns
                    ? "bg-emerald-600 text-white"
                    : isPicked
                      ? "bg-rose-600 text-white"
                      : "bg-slate-200 text-slate-500";

                  return (
                    <div
                      key={letter}
                      className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${rowCls}`}
                    >
                      <span
                        className={`font-mono mt-0.5 grid h-6 w-6 flex-none place-items-center rounded text-xs font-semibold ${badgeCls}`}
                      >
                        {letter}
                      </span>
                      <span className="pt-0.5 whitespace-pre-wrap text-[15px] leading-relaxed">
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
                      ? "border-emerald-200 border-l-emerald-600 bg-emerald-50/35"
                      : "border-rose-200 border-l-rose-500 bg-rose-50/35"
                  }`}
                >
                  <div
                    className={`mb-1 text-xs font-semibold tracking-wide uppercase ${
                      isRight ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {isRight ? "Correct" : `Correct answer: ${q.answer}`}
                  </div>
                  <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-slate-700">
                    {q.explanation}
                  </p>
                  {q.textbook_point && (
                    <div className="mt-2.5 rounded border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                      <strong className="font-semibold text-slate-800">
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
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-400 hover:text-slate-900 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                        {isRight ? "Explain further" : "Step-by-step explanation"}
                      </button>
                    ) : (
                      <div className="mt-2 space-y-2.5 rounded-lg border border-slate-200 bg-white p-3.5 text-slate-800">
                        <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                          AI Tutor
                        </div>

                        <div className="space-y-2">
                          {thread.turns.map((turn, tIdx) => (
                            <div
                              key={tIdx}
                              className={`rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                                turn.role === "user"
                                  ? "ml-6 bg-slate-900 text-white"
                                  : "border border-slate-200 bg-slate-50 text-slate-800"
                              }`}
                            >
                              {turn.text}
                            </div>
                          ))}
                          {thread.loading && (
                            <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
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
                                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-slate-400 hover:text-slate-900 cursor-pointer"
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
                                className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900"
                              />
                              <button
                                type="submit"
                                disabled={!thread.draft.trim()}
                                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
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

        {/* Clean Completion Summary */}
        {allDone && (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <ScoreRing
                  value={correctCount}
                  total={qs.length}
                  label={`${correctCount}/${qs.length}`}
                />
                <div>
                  <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                    Session Complete
                  </div>
                  <h3 className="mt-0.5 text-xl font-bold text-slate-900">
                    {scorePct >= 80
                      ? "Excellent result"
                      : scorePct >= 60
                        ? "Good progress"
                        : "Review and retry"}
                  </h3>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-slate-500">
                    <span>
                      {correctCount}/{qs.length} ({scorePct}%)
                    </span>
                    {elapsedDone !== null && <span>{formatElapsed(elapsedDone)}</span>}
                    <span>
                      +{((correctCount * 10 + (scorePct >= 80 ? 25 : 0)) * 100).toLocaleString()} PT
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button
                type="button"
                onClick={onLoadAnother}
                className="flex items-center justify-center rounded-lg bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 cursor-pointer"
              >
                Next set
              </button>
              <button
                type="button"
                disabled={generatingAi}
                onClick={() => onGenerateFreshAi()}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:border-slate-400 disabled:opacity-50 cursor-pointer"
              >
                {generatingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                )}
                {generatingAi ? "Generating..." : "5 AI questions"}
              </button>
              {missedQs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onRetryMissed(missedQs)}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Retry {missedQs.length}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBackHome}
                  className="flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
                >
                  Campus Home
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenNotesFor(session.subject.slug, session.form, session.chapter)}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" /> Notes
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 4. STRICT MINIMALIST ZONE: SUBJECTIVE / ESSAY PAPER (Zero Distraction)
  // =========================================================================
  if (session?.kind === "subjective" && session.subjective) {
    const sq = session.subjective;
    const words = draftAnswer.trim() ? draftAnswer.trim().split(/\s+/).length : 0;

    return (
      <div className="mx-auto max-w-[740px] space-y-5 animate-rise">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={onBackToStudio}
                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> {session.subject.short}
              </button>
              <span className="text-slate-300">/</span>
              <span>{session.form}</span>
              <span>·</span>
              <span>{session.subject.papers.written}</span>
            </div>
            <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">{sq.chapter}</h1>
          </div>
          <span className="font-mono rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
            {markResult ? `${markResult.score}/${sq.total_marks} marks` : `${sq.total_marks} marks`}
          </span>
        </div>

        {session.cheatNote && (
          <div className="rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setCheatOpen((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-3 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <span>Formula &amp; Reference Sheet</span>
              {cheatOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {cheatOpen && (
              <div className="border-t border-slate-100 p-5">
                <NoteCard note={session.cheatNote} />
              </div>
            )}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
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
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Ask AI
              </button>
            )}
          </div>

          <div className="whitespace-pre-wrap text-[16px] font-medium leading-[1.7] text-slate-900">
            {sq.question}
          </div>

          {markResult ? (
            <div className="mt-5">
              <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Your Submitted Answer
              </div>
              <div className="mt-1.5 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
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
                <label className="text-xs font-semibold text-slate-700">Your answer</label>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 cursor-pointer"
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
                <div className="mb-2.5 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={draftPhoto.dataUrl}
                      alt="Handwritten answer preview"
                      className="h-14 w-14 rounded-md border border-slate-200 bg-white object-cover"
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-800">
                        Handwritten photo attached
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Will be marked against the KSSM marking scheme.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraftPhoto(null)}
                    aria-label="Remove handwritten photo"
                    className="grid h-7 w-7 place-items-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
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
                className="w-full rounded-lg border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900"
              />
              <div className="mt-1.5 text-xs text-slate-400">
                {words} word{words === 1 ? "" : "s"}
                {draftPhoto ? " · 1 photo attached" : ""}
              </div>
              <button
                type="button"
                disabled={grading || (!draftAnswer.trim() && !draftPhoto)}
                onClick={() => onSubmitSubjective(draftAnswer.trim(), draftPhoto)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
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
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <ScoreRing
                value={markResult.score}
                total={markResult.total_marks}
                label={`${markResult.score}/${markResult.total_marks}`}
              />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold tracking-wider text-slate-400 uppercase">
                    Examiner Feedback
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="font-medium text-indigo-700">
                    {markResult.mode === "ai" ? "AI Examiner" : "Offline Rubric"}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-800">{markResult.feedback}</p>
                {markResult.part_scores?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {markResult.part_scores.map((ps, idx) => (
                      <span
                        key={idx}
                        className="font-mono rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
                      >
                        {ps}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                <h4 className="text-xs font-semibold tracking-wider text-emerald-800 uppercase">
                  Points Earned
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-700">
                  {markResult.points_earned.length > 0 ? (
                    markResult.points_earned.map((p, idx) => <li key={idx}>{p}</li>)
                  ) : (
                    <li>–</li>
                  )}
                </ul>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4">
                <h4 className="text-xs font-semibold tracking-wider text-amber-900 uppercase">
                  Points Missed
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-700">
                  {markResult.points_missed.length > 0 ? (
                    markResult.points_missed.map((p, idx) => <li key={idx}>{p}</li>)
                  ) : (
                    <li>None — all key points covered.</li>
                  )}
                </ul>
              </div>
            </div>

            <div className="space-y-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70">
                <button
                  type="button"
                  onClick={() => setSchemeOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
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

              <div className="rounded-lg border border-slate-200 bg-slate-50/70">
                <button
                  type="button"
                  onClick={() => setModelOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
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
                className="flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Try another essay
              </button>
              <button
                type="button"
                onClick={onBackToStudio}
                className="flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
              >
                Back to {session.subject.short}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
