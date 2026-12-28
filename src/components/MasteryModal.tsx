"use client";

import { useState } from "react";
import { BookOpen, Download, RotateCcw, Target, Upload, X } from "lucide-react";
import { shortChapter } from "@/lib/data";
import { spmGradeFromPct } from "@/lib/grader";
import type { ProgressState, SubjectMeta } from "@/lib/types";

interface MasteryModalProps {
  open: boolean;
  progress: ProgressState;
  subjects: SubjectMeta[];
  onClose: () => void;
  onOpenNotes: (slug: string, form: string, chapter: string) => void;
  onDrillChapter: (slug: string, form: string, chapter: string) => void;
  onImportProgress: (next: ProgressState) => void;
  onResetProgress: () => void;
}

export function MasteryModal({
  open,
  progress,
  subjects,
  onClose,
  onOpenNotes,
  onDrillChapter,
  onImportProgress,
  onResetProgress,
}: MasteryModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  if (!open) return null;

  const subjBySlug = new Map(subjects.map((s) => [s.slug, s]));
  const overallPct =
    progress.answered > 0 ? Math.round((progress.correct / progress.answered) * 100) : 0;
  const overallGrade = spmGradeFromPct(overallPct);

  // Compute chapter breakdown sorted weakest-first
  const chapterRows = Object.entries(progress.chapterStats)
    .map(([key, stat]) => {
      const [slug, form, ...rest] = key.split("|");
      const chapter = rest.join("|");
      const meta = subjBySlug.get(slug);
      const pct = stat.answered > 0 ? Math.round((stat.correct / stat.answered) * 100) : 0;
      return { slug, form, chapter, meta, ...stat, pct };
    })
    .filter((r) => r.answered > 0)
    .sort((a, b) => a.pct - b.pct || b.answered - a.answered);

  // Per-subject breakdown
  const subjectRows = subjects
    .map((s) => {
      let ans = 0;
      let cor = 0;
      for (const [key, stat] of Object.entries(progress.chapterStats)) {
        if (key.startsWith(`${s.slug}|`)) {
          ans += stat.answered;
          cor += stat.correct;
        }
      }
      return { meta: s, answered: ans, correct: cor, pct: ans ? Math.round((cor / ans) * 100) : 0 };
    })
    .filter((r) => r.answered > 0)
    .sort((a, b) => a.pct - b.pct);

  function exportBackup() {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `joma-spm-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<ProgressState>;
      if (typeof parsed.xp !== "number" || typeof parsed.answered !== "number") {
        throw new Error("Invalid JomA+ backup file.");
      }
      onImportProgress({
        xp: parsed.xp,
        streak: Number(parsed.streak || 0),
        bestStreak: Number(parsed.bestStreak || 0),
        answered: parsed.answered,
        correct: Number(parsed.correct || 0),
        mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
        seenKeys: Array.isArray(parsed.seenKeys) ? parsed.seenKeys : [],
        chapterStats: parsed.chapterStats || {},
        examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
      });
      setImportMsg("Backup restored successfully!");
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : "Could not read backup file.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mastery Analytics and Progress Settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl animate-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold tracking-wider text-indigo-600 uppercase">
              Personal Study Analytics
            </div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              📊 My Mastery &amp; Progress
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Top KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
            <div className="font-display text-2xl font-extrabold text-slate-900">
              {progress.answered}
            </div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Questions Done</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
            <div
              className="font-display text-2xl font-extrabold"
              style={{ color: progress.answered ? overallGrade.color : "#64748b" }}
            >
              {progress.answered ? overallGrade.grade : "—"}
            </div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">
              Est. Grade ({progress.answered ? `${overallPct}%` : "0%"})
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
            <div className="font-display text-2xl font-extrabold text-amber-600">
              🔥 {progress.bestStreak}
            </div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Best Streak</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
            <div className="font-display text-2xl font-extrabold text-indigo-600">
              {progress.examHistory.length}
            </div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">Mock Exams</div>
          </div>
        </div>

        {/* Weakest Chapters Recommender */}
        <div className="mt-5">
          <h3 className="font-display text-base font-extrabold text-slate-900">
            🎯 Recommended Chapters to Revise Next (Weakest First)
          </h3>
          {chapterRows.length === 0 ? (
            <p className="mt-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
              Answer a few questions in Practice Quiz or Timed Mock Exam to unlock personalized
              chapter mastery recommendations!
            </p>
          ) : (
            <div className="mt-2.5 space-y-2">
              {chapterRows.slice(0, 6).map((row) => {
                const barColor =
                  row.pct >= 80 ? "#16a34a" : row.pct >= 50 ? "#4f46e5" : "#dc2626";
                return (
                  <div
                    key={`${row.slug}|${row.form}|${row.chapter}`}
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-slate-900">
                        {row.meta ? `${row.meta.icon} ${row.meta.short}` : row.slug} · {row.form} ·{" "}
                        {shortChapter(row.chapter, 34)}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${row.pct}%`, backgroundColor: barColor }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-slate-600">
                          {row.correct}/{row.answered} ({row.pct}%)
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenNotes(row.slug, row.form, row.chapter);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
                      >
                        <BookOpen className="h-3 w-3" /> Notes
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDrillChapter(row.slug, row.form, row.chapter);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        <Target className="h-3 w-3" /> Drill 5
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Subject Mastery Overview */}
        {subjectRows.length > 0 && (
          <div className="mt-5">
            <h3 className="font-display text-base font-extrabold text-slate-900">
              📚 Practised Subjects
            </h3>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {subjectRows.map((row) => (
                <div
                  key={row.meta.slug}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-900">
                      {row.meta.icon} {row.meta.short}
                    </span>
                    <span className="text-slate-600">
                      {row.correct}/{row.answered} ({row.pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${row.pct}%`, backgroundColor: row.meta.accent }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Backup, Restore & Reset */}
        <div className="mt-6 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportBackup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export Backup (.json)
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" /> Restore Backup
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleImport}
                  className="hidden"
                />
              </label>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Progress
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
          {importMsg && (
            <p className="mt-2 text-xs font-semibold text-indigo-700">{importMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
}
