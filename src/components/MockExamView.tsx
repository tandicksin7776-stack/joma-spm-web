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
  Timer,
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
import { SubjectIcon } from "@/lib/subjectIcons";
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

  useEffect(() => {
    if (stage === "running" && remainingSecs === 0 && !finishedRef.current) {
      finishExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSecs, stage]);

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
      form:
        formChoice === "ALL"
          ? `${subject.forms[0]}–${subject.forms[subject.forms.length - 1]}`
          : formChoice,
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
      <div className="mx-auto max-w-3xl space-y-6 animate-rise">
        <div className="rounded-2xl border-2 border-slate-200/90 bg-white p-6 shadow-[0_3px_0_#e2e8f0]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-200">
                <Timer className="h-5 w-5" />
              </span>
              <div>
                <h1 className="font-display text-xl font-extrabold text-slate-900">
                  Timed Mock Exam
                </h1>
                <p className="text-xs font-medium text-slate-500">
                  Kertas 1 countdown with live SPM grade estimate &amp; weak-chapter breakdown.
                </p>
              </div>
            </div>
            <span className="font-mono rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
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
                className="w-full rounded-xl border-2 border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              >
                {subjects.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Form Scope</label>
              <select
                value={formChoice}
                onChange={(e) => setFormChoice(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              >
                <option value="ALL">
                  All Forms ({subject.forms[0]}–{subject.forms[subject.forms.length - 1]})
                </option>
                {subject.forms.map((f) => (
                  <option key={f} value={f}>
                    {f} only
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-slate-600">Questions</div>
              <div className="grid grid-cols-3 gap-2">
                {Q_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setQCount(n);
                      setTimeMin(n === 40 ? 75 : n === 20 ? 30 : 15);
                    }}
                    className={`rounded-xl border py-2 font-mono text-xs font-bold transition cursor-pointer ${
                      qCount === n
                        ? "border-blue-700 bg-blue-600 text-white shadow-[0_2px_0_#1d4ed8]"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300"
                    }`}
                  >
                    {n} MCQs
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-slate-600">Time Limit</div>
              <div className="grid grid-cols-4 gap-1.5">
                {TIME_MINS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTimeMin(m)}
                    className={`rounded-xl border py-2 font-mono text-xs font-bold transition cursor-pointer ${
                      timeMin === m
                        ? "border-blue-700 bg-blue-600 text-white shadow-[0_2px_0_#1d4ed8]"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 flex-none" /> {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void startExam()}
            className="font-display mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-500 active:translate-y-[1px] disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-white" />
            {loading
              ? "Preparing exam paper..."
              : `Start ${Math.min(qCount, maxAvailableMcqs)}-Question Exam (${timeMin} min)`}
          </button>
        </div>

        {examHistory.length > 0 && (
          <div className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0]">
            <h2 className="font-display mb-3 flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Trophy className="h-4 w-4 text-amber-500" /> Past Results
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-400 uppercase">
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3">Scope</th>
                    <th className="py-2 pr-3">Score</th>
                    <th className="py-2 pr-3">Grade</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...examHistory].reverse().slice(0, 8).map((rec) => {
                    const g = spmGradeFromPct(rec.pct);
                    return (
                      <tr key={rec.id} className="text-slate-700">
                        <td className="py-2.5 pr-3 font-bold text-slate-900">{rec.subject}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{rec.form}</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold">
                          {rec.score}/{rec.total} ({rec.pct}%)
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className="font-mono inline-block rounded-md px-2 py-0.5 text-[11px] font-bold text-white"
                            style={{ backgroundColor: g.color }}
                          >
                            {rec.grade}
                          </span>
                        </td>
                        <td className="py-2.5 font-mono text-slate-500">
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
        <div className="sticky top-[68px] z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
          <div className="flex items-center gap-2.5">
            <span
              className="grid h-9 w-9 place-items-center rounded-xl border"
              style={{
                backgroundColor: subject.tint,
                borderColor: `${subject.accent}35`,
                color: subject.accent,
              }}
            >
              <SubjectIcon slug={subject.slug} className="h-4.5 w-4.5" />
            </span>
            <div>
              <div className="font-display text-sm font-extrabold text-slate-900">
                {subject.short} Mock Exam
              </div>
              <div className="text-xs font-medium text-slate-500">
                {answeredCount}/{questions.length} answered · {flagged.size} flagged
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`font-mono flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-sm font-extrabold ${
                isUrgent
                  ? "animate-pulse border-rose-400 bg-rose-50 text-rose-700"
                  : isWarn
                    ? "border-amber-400 bg-amber-50 text-amber-800"
                    : "border-blue-200 bg-blue-50 text-blue-800"
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatCountdown(remainingSecs)}
            </div>
            <button
              type="button"
              onClick={finishExam}
              className="rounded-xl border-b-2 border-emerald-800 bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 cursor-pointer"
            >
              Finish &amp; Grade
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_248px]">
          <div className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="font-display rounded-lg bg-blue-600 px-2.5 py-0.5 font-extrabold text-white">
                  Q{curIdx + 1} / {questions.length}
                </span>
                <span>{q.form}</span>
                <span>·</span>
                <span>{shortChapter(q.chapter)}</span>
              </div>
              <button
                type="button"
                onClick={() => toggleFlag(curIdx)}
                className={`inline-flex items-center gap-1 rounded-lg border-2 px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                  flagged.has(curIdx)
                    ? "border-amber-400 bg-amber-50 text-amber-900"
                    : "border-slate-200 bg-white text-slate-600 hover:border-amber-300"
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {flagged.has(curIdx) ? "Flagged" : "Flag"}
              </button>
            </div>

            <div className="mt-4 whitespace-pre-wrap text-[16px] font-semibold leading-relaxed text-slate-900">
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
                    className={`flex w-full items-start gap-3 rounded-xl border-2 border-b-[3px] px-3.5 py-3 text-left transition active:translate-y-[1px] cursor-pointer ${
                      picked
                        ? "border-blue-600 bg-blue-50"
                        : "border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/30"
                    }`}
                  >
                    <span
                      className={`font-mono mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-lg text-xs font-extrabold ${
                        picked
                          ? "bg-blue-600 text-white"
                          : "border-2 border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="pt-0.5 whitespace-pre-wrap text-[15px] font-medium text-slate-800">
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
                className="inline-flex items-center gap-1 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-slate-300 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              {curIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 rounded-xl border-b-2 border-blue-800 bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-500 cursor-pointer"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={finishExam}
                  className="inline-flex items-center gap-1.5 rounded-xl border-b-2 border-emerald-800 bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" /> Submit Paper
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border-2 border-slate-200/90 bg-white p-4 shadow-[0_3px_0_#e2e8f0]">
            <h3 className="text-xs font-extrabold tracking-wider text-slate-400 uppercase">
              Navigator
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
                    className={`font-mono grid h-8 place-items-center rounded-lg border-2 text-xs font-bold transition cursor-pointer ${
                      isCur
                        ? "border-blue-600 bg-blue-600 text-white"
                        : isFlg
                          ? "border-amber-400 bg-amber-100 text-amber-900"
                          : isAns
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 bg-slate-50 text-slate-500 hover:border-blue-300"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-400">
              Shortcuts: A–D · ←/→ · F flag
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- EXAM REPORT ----------
  const correct = questions.reduce((acc, q, i) => acc + (answers[i] === q.answer ? 1 : 0), 0);
  const pct = questions.length ? Math.round((correct / questions.length) * 100) : 0;
  const gradeInfo = spmGradeFromPct(pct);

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
    <div className="mx-auto max-w-3xl space-y-5 animate-rise">
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-slate-200/90 bg-white p-6 shadow-[0_3px_0_#e2e8f0]"
        style={{ borderTopWidth: 5, borderTopColor: gradeInfo.color }}
      >
        <div className="flex items-center gap-4">
          <div
            className="font-display grid h-16 w-16 flex-none place-items-center rounded-2xl text-3xl font-extrabold text-white shadow-sm"
            style={{ backgroundColor: gradeInfo.color }}
          >
            {gradeInfo.grade}
          </div>
          <div>
            <div className="text-xs font-bold text-blue-600 uppercase">
              Mock Exam Report · {subject.short}
            </div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              {gradeInfo.label}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              {correct}/{questions.length} ({pct}%) in {formatElapsed(elapsedSecs)} · Missed
              questions saved to Mistakes.
            </p>
          </div>
        </div>
        <ScoreRing value={correct} total={questions.length} label={`${correct}/${questions.length}`} />
      </div>

      <div className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0]">
        <h3 className="font-display mb-3 text-base font-extrabold text-slate-900">
          Chapter Breakdown (Weakest First)
        </h3>
        <div className="space-y-2">
          {chapterRows.map((row) => {
            const p = Math.round((row.correct / row.total) * 100);
            const barColor = p >= 80 ? "#10b981" : p >= 50 ? "#2563eb" : "#ef4444";
            return (
              <div
                key={`${row.form}-${row.chapter}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-slate-900">
                    {row.form} · {row.chapter}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-2 w-36 max-w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${p}%`, backgroundColor: barColor }}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-bold text-slate-600">
                      {row.correct}/{row.total} ({p}%)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNotesFor(subject.slug, row.form, row.chapter)}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Notes
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-extrabold text-slate-900">Answer Review</h3>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setReviewFilter("wrong")}
              className={`rounded-lg border px-3 py-1 text-xs font-bold cursor-pointer ${
                reviewFilter === "wrong"
                  ? "border-rose-600 bg-rose-600 text-white"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              Missed ({questions.length - correct})
            </button>
            <button
              type="button"
              onClick={() => setReviewFilter("all")}
              className={`rounded-lg border px-3 py-1 text-xs font-bold cursor-pointer ${
                reviewFilter === "all"
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              All ({questions.length})
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {reviewItems.length === 0 ? (
            <p className="rounded-xl bg-emerald-50 p-4 text-xs font-bold text-emerald-800">
              Full marks! Zero missed questions on this paper.
            </p>
          ) : (
            reviewItems.map(({ q, idx, chosen }) => {
              const ok = chosen === q.answer;
              return (
                <div
                  key={q.id}
                  className={`rounded-xl border-2 p-4 ${
                    ok ? "border-emerald-200 bg-emerald-50/40" : "border-rose-200 bg-rose-50/40"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-mono rounded-md px-2 py-0.5 font-bold text-white ${
                        ok ? "bg-emerald-600" : "bg-rose-600"
                      }`}
                    >
                      Q{idx + 1} · {ok ? "Correct" : chosen ? `Picked ${chosen}` : "Skipped"}
                    </span>
                    <span className="font-semibold text-slate-500">
                      {q.form} · {shortChapter(q.chapter)}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm font-semibold text-slate-900">
                    {q.question}
                  </p>
                  <p className="mt-2 text-xs font-bold text-emerald-800">
                    Answer: {q.answer}) {q.options[q.answer]}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{q.explanation}</p>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => setStage("setup")}
          className="font-display mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-500 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" /> Take Another Mock Exam
        </button>
      </div>
    </div>
  );
}
