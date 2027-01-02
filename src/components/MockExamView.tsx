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
        <div className="rounded-xl border border-stone-200 bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h1 className="font-display text-lg font-bold text-stone-900">Timed Mock Exam</h1>
              <p className="mt-0.5 text-xs text-stone-500">
                Kertas 1 simulator with countdown timer, SPM grade estimate, and chapter breakdown.
              </p>
            </div>
            <span className="font-mono text-xs text-stone-400">{maxAvailableMcqs} MCQs ready</span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">Subject</label>
              <select
                value={selectedSlug}
                onChange={(e) => {
                  setSelectedSlug(e.target.value);
                  setFormChoice("ALL");
                }}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-stone-900 outline-none focus:border-stone-900"
              >
                {subjects.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600">Scope</label>
              <select
                value={formChoice}
                onChange={(e) => setFormChoice(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-stone-900 outline-none focus:border-stone-900"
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
              <div className="mb-1.5 text-xs font-medium text-stone-600">Questions</div>
              <div className="grid grid-cols-3 gap-1.5">
                {Q_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setQCount(n);
                      setTimeMin(n === 40 ? 75 : n === 20 ? 30 : 15);
                    }}
                    className={`rounded-lg border py-2 font-mono text-xs font-semibold transition cursor-pointer ${
                      qCount === n
                        ? "border-stone-900 bg-stone-900 text-white"
                        : "border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300"
                    }`}
                  >
                    {n} MCQs
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-stone-600">Time limit</div>
              <div className="grid grid-cols-4 gap-1.5">
                {TIME_MINS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTimeMin(m)}
                    className={`rounded-lg border py-2 font-mono text-xs font-semibold transition cursor-pointer ${
                      timeMin === m
                        ? "border-stone-900 bg-stone-900 text-white"
                        : "border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 flex-none" /> {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void startExam()}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-4 w-4" />
            {loading
              ? "Preparing paper..."
              : `Start ${Math.min(qCount, maxAvailableMcqs)}-question exam (${timeMin} min)`}
          </button>
        </div>

        {examHistory.length > 0 && (
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="mb-3 text-xs font-semibold tracking-wider text-stone-400 uppercase">
              Past Results
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-[11px] font-semibold text-stone-400 uppercase">
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3">Scope</th>
                    <th className="py-2 pr-3">Score</th>
                    <th className="py-2 pr-3">Grade</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {[...examHistory].reverse().slice(0, 8).map((rec) => {
                    const g = spmGradeFromPct(rec.pct);
                    return (
                      <tr key={rec.id} className="text-stone-700">
                        <td className="py-2.5 pr-3 font-semibold text-stone-900">{rec.subject}</td>
                        <td className="py-2.5 pr-3 text-stone-500">{rec.form}</td>
                        <td className="py-2.5 pr-3 font-mono font-medium">
                          {rec.score}/{rec.total} ({rec.pct}%)
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className="font-mono inline-block rounded px-2 py-0.5 text-[11px] font-bold text-white"
                            style={{ backgroundColor: g.color }}
                          >
                            {rec.grade}
                          </span>
                        </td>
                        <td className="py-2.5 font-mono text-stone-500">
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
        <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white/95 px-4 py-3 backdrop-blur">
          <div>
            <div className="text-sm font-semibold text-stone-900">{subject.short} Mock Exam</div>
            <div className="text-xs text-stone-500">
              {answeredCount}/{questions.length} answered · {flagged.size} flagged
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`font-mono flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold ${
                isUrgent
                  ? "animate-pulse border-rose-300 bg-rose-50 text-rose-700"
                  : isWarn
                    ? "border-amber-300 bg-amber-50 text-amber-800"
                    : "border-stone-200 bg-[#FAF9F6] text-stone-900"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {formatCountdown(remainingSecs)}
            </div>
            <button
              type="button"
              onClick={finishExam}
              className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
            >
              Finish &amp; Grade
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_240px]">
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                <span className="font-mono rounded bg-stone-100 px-2 py-0.5 font-semibold text-stone-900">
                  Q{curIdx + 1} / {questions.length}
                </span>
                <span>{q.form}</span>
                <span>·</span>
                <span>{shortChapter(q.chapter)}</span>
              </div>
              <button
                type="button"
                onClick={() => toggleFlag(curIdx)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                  flagged.has(curIdx)
                    ? "border-amber-400 bg-amber-50 text-amber-900"
                    : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                }`}
              >
                <Flag className="h-3 w-3" />
                {flagged.has(curIdx) ? "Flagged" : "Flag"}
              </button>
            </div>

            <div className="mt-4 whitespace-pre-wrap text-[15.5px] font-medium leading-relaxed text-stone-900">
              {q.question}
            </div>

            <div className="mt-5 space-y-2">
              {LETTERS.map((letter) => {
                const picked = answers[curIdx] === letter;
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [curIdx]: letter }))}
                    className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition cursor-pointer ${
                      picked
                        ? "border-stone-900 bg-stone-50 ring-1 ring-stone-900/10"
                        : "border-stone-200 bg-white hover:border-stone-400"
                    }`}
                  >
                    <span
                      className={`font-mono mt-0.5 grid h-6 w-6 flex-none place-items-center rounded text-xs font-semibold ${
                        picked
                          ? "bg-stone-900 text-white"
                          : "border border-stone-200 bg-stone-50 text-stone-600"
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="pt-0.5 whitespace-pre-wrap text-[14.5px] text-stone-800">
                      {q.options[letter]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between gap-2 border-t border-stone-100 pt-4">
              <button
                type="button"
                disabled={curIdx === 0}
                onClick={() => setCurIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-400 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              {curIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={finishExam}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" /> Submit Paper
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <h3 className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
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
                    className={`font-mono grid h-8 place-items-center rounded-md border text-xs font-semibold transition cursor-pointer ${
                      isCur
                        ? "border-stone-900 bg-stone-900 text-white"
                        : isFlg
                          ? "border-amber-400 bg-amber-50 text-amber-900"
                          : isAns
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-stone-200 bg-stone-50 text-stone-500 hover:border-stone-400"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 border-t border-stone-100 pt-3 text-[11px] text-stone-400">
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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-6">
        <div className="flex items-center gap-4">
          <div
            className="font-mono grid h-16 w-16 flex-none place-items-center rounded-xl text-2xl font-bold text-white"
            style={{ backgroundColor: gradeInfo.color }}
          >
            {gradeInfo.grade}
          </div>
          <div>
            <div className="text-xs font-medium text-stone-500">
              Mock Exam Report · {subject.short}
            </div>
            <h2 className="font-display text-xl font-bold text-stone-900">{gradeInfo.label}</h2>
            <p className="mt-0.5 text-xs text-stone-600">
              {correct}/{questions.length} ({pct}%) in {formatElapsed(elapsedSecs)} · Missed
              questions saved to Mistakes.
            </p>
          </div>
        </div>
        <ScoreRing value={correct} total={questions.length} label={`${correct}/${questions.length}`} />
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <h3 className="mb-3 text-xs font-semibold tracking-wider text-stone-400 uppercase">
          Chapter Breakdown (Weakest First)
        </h3>
        <div className="divide-y divide-stone-100">
          {chapterRows.map((row) => {
            const p = Math.round((row.correct / row.total) * 100);
            const barColor = p >= 80 ? "#059669" : p >= 50 ? "#0f766e" : "#dc2626";
            return (
              <div
                key={`${row.form}-${row.chapter}`}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-stone-900">
                    {row.form} · {row.chapter}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1.5 w-36 max-w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${p}%`, backgroundColor: barColor }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-stone-500">
                      {row.correct}/{row.total} ({p}%)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNotesFor(subject.slug, row.form, row.chapter)}
                  className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:border-stone-400 cursor-pointer"
                >
                  <BookOpen className="h-3 w-3" /> Notes
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
            Answer Review
          </h3>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setReviewFilter("wrong")}
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                reviewFilter === "wrong"
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-200 bg-white text-stone-600"
              }`}
            >
              Missed ({questions.length - correct})
            </button>
            <button
              type="button"
              onClick={() => setReviewFilter("all")}
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                reviewFilter === "all"
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-200 bg-white text-stone-600"
              }`}
            >
              All ({questions.length})
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {reviewItems.length === 0 ? (
            <p className="rounded-lg bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
              Full marks — zero missed questions.
            </p>
          ) : (
            reviewItems.map(({ q, idx, chosen }) => {
              const ok = chosen === q.answer;
              return (
                <div
                  key={q.id}
                  className={`rounded-lg border p-4 ${
                    ok ? "border-emerald-200 bg-emerald-50/30" : "border-rose-200 bg-rose-50/30"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-mono rounded px-1.5 py-0.5 font-semibold text-white ${
                        ok ? "bg-emerald-600" : "bg-rose-600"
                      }`}
                    >
                      Q{idx + 1} · {ok ? "Correct" : chosen ? `Picked ${chosen}` : "Skipped"}
                    </span>
                    <span className="text-stone-500">
                      {q.form} · {shortChapter(q.chapter)}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm font-medium text-stone-900">
                    {q.question}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-emerald-800">
                    Answer: {q.answer}) {q.options[q.answer]}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">{q.explanation}</p>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => setStage("setup")}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" /> Take another mock exam
        </button>
      </div>
    </div>
  );
}
