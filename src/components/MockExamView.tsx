"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Play,
  RotateCcw,
  Trophy,
} from "lucide-react";
import {
  fetchSubjectQuestions,
  formatCountdown,
  formatElapsed,
  makeMockExamSet,
  shortChapter,
} from "@/lib/data";
import { spmGradeFromPct } from "@/lib/grader";
import type { ExamRecord, Letter, McqQuestion, SubjectMeta } from "@/lib/types";
import { ScoreRing } from "./ScoreRing";

const LETTERS: Letter[] = ["A", "B", "C", "D"];
const Q_COUNTS = [10, 20, 40];
const TIME_MINS = [15, 30, 60, 75];

interface MockExamViewProps {
  subjects: SubjectMeta[];
  defaultSubject: SubjectMeta;
  seenKeys: string[];
  examHistory: ExamRecord[];
  onExamComplete: (record: ExamRecord, questions: McqQuestion[], answers: Record<number, Letter>) => void;
  onOpenNotesFor: (slug: string, form: string, chapter: string) => void;
}

export function MockExamView({
  subjects,
  defaultSubject,
  seenKeys,
  examHistory,
  onExamComplete,
  onOpenNotesFor,
}: MockExamViewProps) {
  const [selectedSlug, setSelectedSlug] = useState(defaultSubject.slug);
  const [formChoice, setFormChoice] = useState<string>("ALL");
  const [qCount, setQCount] = useState<number>(20);
  const [timeMin, setTimeMin] = useState<number>(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Live exam state
  const [stage, setStage] = useState<"setup" | "running" | "report">("setup");
  const [questions, setQuestions] = useState<McqQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, Letter>>({});
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [curIdx, setCurIdx] = useState(0);
  const [remainingSecs, setRemainingSecs] = useState(1800);
  const [totalBudgetSecs, setTotalBudgetSecs] = useState(1800);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const [reviewFilter, setReviewFilter] = useState<"all" | "wrong">("wrong");

  const finishedRef = useRef(false);
  const subject = subjects.find((s) => s.slug === selectedSlug) || subjects[0];

  const availableForms = formChoice === "ALL" ? subject.forms : [formChoice];
  const maxAvailableMcqs = availableForms.reduce(
    (sum, f) => sum + (subject.chapters[f]?.length || 0) * 10,
    0
  );

  // Countdown tick
  useEffect(() => {
    if (stage !== "running") return;
    const id = setInterval(() => {
      setRemainingSecs((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [stage]);

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (stage === "running" && remainingSecs === 0 && !finishedRef.current) {
      finishExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSecs, stage]);

  // Keyboard shortcuts during live mock exam: A/B/C/D answer, Left/Right nav, F flag
  useEffect(() => {
    if (stage !== "running" || !questions.length) return;
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const key = e.key.toUpperCase();
      if (key === "A" || key === "B" || key === "C" || key === "D") {
        setAnswers((prev) => ({ ...prev, [curIdx]: key as Letter }));
      } else if (e.key === "ArrowRight") {
        setCurIdx((i) => Math.min(questions.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setCurIdx((i) => Math.max(0, i - 1));
      } else if (key === "F") {
        toggleFlag(curIdx);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stage, curIdx, questions.length]);

  async function startExam() {
    setError(null);
    setLoading(true);
    try {
      const bank = await fetchSubjectQuestions(subject.slug);
      const actualCount = Math.min(qCount, maxAvailableMcqs);
      const picked = makeMockExamSet({
        bank,
        forms: availableForms,
        count: actualCount,
        excludeKeys: seenKeys,
      });
      if (!picked.length) throw new Error("No questions found for this selection.");
      finishedRef.current = false;
      setQuestions(picked);
      setAnswers({});
      setFlagged(new Set());
      setCurIdx(0);
      const secs = timeMin * 60;
      setTotalBudgetSecs(secs);
      setRemainingSecs(secs);
      setElapsedSecs(0);
      setStage("running");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start mock exam.");
    } finally {
      setLoading(false);
    }
  }

  function finishExam() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const used = Math.max(1, totalBudgetSecs - remainingSecs);
    setElapsedSecs(used);
    const correct = questions.reduce((acc, q, i) => acc + (answers[i] === q.answer ? 1 : 0), 0);
    const pct = questions.length ? Math.round((correct / questions.length) * 100) : 0;
    const { grade } = spmGradeFromPct(pct);
    const rec: ExamRecord = {
      id: `exam_${Date.now()}`,
      subject: subject.name,
      slug: subject.slug,
      form: formChoice === "ALL" ? `All (${subject.forms[0]}–${subject.forms[subject.forms.length - 1]})` : formChoice,
      score: correct,
      total: questions.length,
      pct,
      grade,
      elapsedSecs: used,
      date: Date.now(),
    };
    onExamComplete(rec, questions, answers);
    setReviewFilter(correct < questions.length ? "wrong" : "all");
    setStage("report");
  }

  function toggleFlag(idx: number) {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  // ---------- SETUP SCREEN ----------
  if (stage === "setup") {
    return (
      <div className="mx-auto max-w-4xl space-y-5 animate-rise">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold tracking-wider text-indigo-600 uppercase">
                Timed SPM Kertas 1 Simulator
              </div>
              <h2 className="font-display mt-0.5 text-2xl font-extrabold text-slate-900">
                ⏱️ Full Timed Mock Exam
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Real countdown timer, question navigator, flag-for-review, official SPM grade
                prediction (A+ to G), and chapter-by-chapter weakness report.
              </p>
            </div>
            <span className="rounded-2xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-800">
              {maxAvailableMcqs} MCQs ready
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Subject</label>
              <select
                value={selectedSlug}
                onChange={(e) => {
                  setSelectedSlug(e.target.value);
                  setFormChoice("ALL");
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900"
              >
                {subjects.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.icon}  {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Form coverage</label>
              <select
                value={formChoice}
                onChange={(e) => setFormChoice(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900"
              >
                <option value="ALL">
                  All Forms ({subject.forms[0]}–{subject.forms[subject.forms.length - 1]}) — Real SPM
                  Scope
                </option>
                {subject.forms.map((f) => (
                  <option key={f} value={f}>
                    {f} only
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600">
                Number of questions
              </label>
              <div className="grid grid-cols-3 gap-2">
                {Q_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setQCount(n);
                      setTimeMin(n === 40 ? 75 : n === 20 ? 30 : 15);
                    }}
                    className={`rounded-xl border py-2 text-sm font-bold transition cursor-pointer ${
                      qCount === n
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                        : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300"
                    }`}
                  >
                    {n} MCQs
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600">Time limit</label>
              <div className="grid grid-cols-4 gap-2">
                {TIME_MINS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTimeMin(m)}
                    className={`rounded-xl border py-2 text-xs font-bold transition cursor-pointer ${
                      timeMin === m
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                        : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300"
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 flex-none" /> {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void startExam()}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-3.5 text-base font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:-translate-y-0.5 hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            <Play className="h-5 w-5" />
            {loading
              ? "Preparing exam paper..."
              : `Start ${Math.min(qCount, maxAvailableMcqs)}-Question Mock Exam (${timeMin} min)`}
          </button>
        </div>

        {/* Saved Past Mock Exams */}
        {examHistory.length > 0 && (
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="font-display mb-3 flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Trophy className="h-5 w-5 text-amber-500" /> Past Mock Exam Results
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3">Scope</th>
                    <th className="py-2 pr-3">Score</th>
                    <th className="py-2 pr-3">SPM Grade</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...examHistory].reverse().slice(0, 8).map((rec) => {
                    const g = spmGradeFromPct(rec.pct);
                    return (
                      <tr key={rec.id} className="text-slate-700">
                        <td className="py-2.5 pr-3 font-bold text-slate-900">{rec.subject}</td>
                        <td className="py-2.5 pr-3 text-xs text-slate-500">{rec.form}</td>
                        <td className="py-2.5 pr-3 font-semibold">
                          {rec.score}/{rec.total} ({rec.pct}%)
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className="inline-block rounded-lg px-2.5 py-0.5 text-xs font-extrabold text-white"
                            style={{ backgroundColor: g.color }}
                          >
                            {rec.grade}
                          </span>
                        </td>
                        <td className="py-2.5 text-xs font-medium text-slate-500">
                          {formatElapsed(rec.elapsedSecs)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------- LIVE TIMED EXAM ----------
  if (stage === "running" && questions.length > 0) {
    const q = questions[curIdx];
    const answeredCount = Object.keys(answers).length;
    const isUrgent = remainingSecs < 60;
    const isWarn = remainingSecs < 300;

    return (
      <div className="mx-auto max-w-5xl space-y-4 animate-rise">
        {/* Sticky Exam Top Bar */}
        <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-md backdrop-blur">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">{subject.icon}</span>
            <div>
              <div className="text-sm font-extrabold text-slate-900">{subject.short} Mock Exam</div>
              <div className="text-xs font-medium text-slate-500">
                {answeredCount}/{questions.length} answered · {flagged.size} flagged
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`font-display flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-lg font-extrabold ${
                isUrgent
                  ? "animate-pulse border-rose-300 bg-rose-50 text-rose-700"
                  : isWarn
                    ? "border-amber-300 bg-amber-50 text-amber-800"
                    : "border-indigo-200 bg-indigo-50 text-indigo-800"
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatCountdown(remainingSecs)}
            </div>
            <button
              type="button"
              onClick={finishExam}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 cursor-pointer"
            >
              Finish &amp; Grade
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_260px]">
          {/* Active Question Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display inline-grid h-8 min-w-10 place-items-center rounded-lg bg-indigo-600 px-2.5 text-sm font-bold text-white">
                  Q{curIdx + 1} / {questions.length}
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                  {q.form}
                </span>
                <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-bold text-violet-800">
                  {shortChapter(q.chapter)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleFlag(curIdx)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  flagged.has(curIdx)
                    ? "border-amber-400 bg-amber-100 text-amber-900"
                    : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {flagged.has(curIdx) ? "Flagged" : "Flag"}
              </button>
            </div>

            <div className="mt-4 whitespace-pre-wrap text-[16.5px] font-semibold leading-relaxed text-slate-900">
              {q.question}
            </div>

            <div className="mt-5 space-y-2.5">
              {LETTERS.map((letter) => {
                const picked = answers[curIdx] === letter;
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [curIdx]: letter }))}
                    className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition cursor-pointer ${
                      picked
                        ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200"
                        : "border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`grid h-7 w-7 flex-none place-items-center rounded-lg text-xs font-extrabold ${
                        picked
                          ? "bg-indigo-600 text-white"
                          : "border border-slate-300 bg-slate-100 text-slate-700"
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="pt-0.5 whitespace-pre-wrap text-[15px] font-medium text-slate-900">
                      {q.options[letter]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={curIdx === 0}
                onClick={() => setCurIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              {curIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700 cursor-pointer"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={finishExam}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" /> Submit Paper
                </button>
              )}
            </div>
          </div>

          {/* Question Navigator Sidebar */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
            <h3 className="text-xs font-extrabold tracking-wider text-slate-500 uppercase">
              Question Navigator
            </h3>
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {questions.map((item, idx) => {
                const isCur = idx === curIdx;
                const isAns = Boolean(answers[idx]);
                const isFlg = flagged.has(idx);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurIdx(idx)}
                    className={`relative grid h-9 place-items-center rounded-lg border text-xs font-bold transition cursor-pointer ${
                      isCur
                        ? "border-indigo-600 bg-indigo-600 text-white ring-2 ring-indigo-200"
                        : isFlg
                          ? "border-amber-400 bg-amber-100 text-amber-900"
                          : isAns
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] font-semibold text-slate-600">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-indigo-600" /> Current
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-emerald-300 bg-emerald-100" /> Answered
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-amber-400 bg-amber-100" /> Flagged
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-slate-300 bg-slate-50" /> Unanswered
              </div>
              <div className="pt-2 text-[10.5px] font-medium text-slate-400">
                Keys: A–D pick · ←/→ move · F flag
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- EXAM REPORT & CHAPTER BREAKDOWN ----------
  const correct = questions.reduce((acc, q, i) => acc + (answers[i] === q.answer ? 1 : 0), 0);
  const pct = questions.length ? Math.round((correct / questions.length) * 100) : 0;
  const gradeInfo = spmGradeFromPct(pct);

  // Chapter weakness breakdown
  const byChapter = new Map<string, { form: string; chapter: string; total: number; correct: number }>();
  questions.forEach((q, idx) => {
    const key = `${q.form}|${q.chapter}`;
    const cur = byChapter.get(key) || { form: q.form, chapter: q.chapter, total: 0, correct: 0 };
    cur.total += 1;
    if (answers[idx] === q.answer) cur.correct += 1;
    byChapter.set(key, cur);
  });
  const chapterRows = [...byChapter.values()].sort(
    (a, b) => a.correct / a.total - b.correct / b.total
  );

  const reviewItems = questions
    .map((q, idx) => ({ q, idx, chosen: answers[idx] }))
    .filter((it) => reviewFilter === "all" || it.chosen !== it.q.answer);

  return (
    <div className="mx-auto max-w-4xl space-y-5 animate-rise">
      {/* Grade Banner */}
      <div className="flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div
            className="font-display grid h-20 w-20 flex-none place-items-center rounded-2xl text-4xl font-extrabold text-white shadow-md"
            style={{ backgroundColor: gradeInfo.color }}
          >
            {gradeInfo.grade}
          </div>
          <div>
            <div className="text-xs font-extrabold tracking-wider text-indigo-600 uppercase">
              SPM Mock Exam Report · {subject.short}
            </div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              {gradeInfo.label}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Scored <strong>{correct}/{questions.length}</strong> ({pct}%) in{" "}
              <strong>{formatElapsed(elapsedSecs)}</strong> · All missed questions were saved to{" "}
              <strong>📌 Mistakes</strong>.
            </p>
          </div>
        </div>
        <ScoreRing value={correct} total={questions.length} label={`${correct}/${questions.length}`} />
      </div>

      {/* Chapter Weakness Breakdown */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="font-display mb-3 text-lg font-extrabold text-slate-900">
          📊 Chapter-by-Chapter Breakdown (Weakest First)
        </h3>
        <div className="space-y-2.5">
          {chapterRows.map((row) => {
            const p = Math.round((row.correct / row.total) * 100);
            const barColor = p >= 80 ? "#16a34a" : p >= 50 ? "#4f46e5" : "#dc2626";
            return (
              <div
                key={`${row.form}-${row.chapter}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-slate-900">
                    {row.form} · {row.chapter}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-2 w-40 max-w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${p}%`, backgroundColor: barColor }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-600">
                      {row.correct}/{row.total} ({p}%)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNotesFor(subject.slug, row.form, row.chapter)}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Revise Notes
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Question Review */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold text-slate-900">
            📝 Answer Script Review
          </h3>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setReviewFilter("wrong")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                reviewFilter === "wrong"
                  ? "border-rose-600 bg-rose-600 text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              Missed only ({questions.length - correct})
            </button>
            <button
              type="button"
              onClick={() => setReviewFilter("all")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                reviewFilter === "all"
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              All ({questions.length})
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {reviewItems.length === 0 ? (
            <p className="rounded-xl bg-emerald-50 p-4 text-sm font-bold text-emerald-800">
              🎉 Perfect score! Zero missed questions on this exam paper.
            </p>
          ) : (
            reviewItems.map(({ q, idx, chosen }) => {
              const ok = chosen === q.answer;
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 ${
                    ok ? "border-emerald-200 bg-emerald-50/40" : "border-rose-200 bg-rose-50/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span
                      className={`rounded-md px-2 py-0.5 text-white ${
                        ok ? "bg-emerald-600" : "bg-rose-600"
                      }`}
                    >
                      Q{idx + 1} · {ok ? "✓ Correct" : chosen ? `✗ Picked ${chosen}` : "✗ Unanswered"}
                    </span>
                    <span className="text-slate-600">
                      {q.form} · {shortChapter(q.chapter)}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm font-semibold text-slate-900">
                    {q.question}
                  </p>
                  <p className="mt-2 text-xs font-bold text-emerald-800">
                    Correct Answer: {q.answer}) {q.options[q.answer]}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">{q.explanation}</p>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => setStage("setup")}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-3 text-sm font-bold text-white shadow-md cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" /> Take Another Mock Exam
        </button>
      </div>
    </div>
  );
}
