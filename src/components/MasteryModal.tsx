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
      setImportMsg("Backup restored.");
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : "Could not read backup file.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Progress and Mastery"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl animate-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-stone-200 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-stone-900">Progress &amp; Mastery</h2>
            <p className="text-xs text-stone-500">Chapter accuracy, estimated grade, and backups.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3">
              <div className="font-mono text-xl font-bold text-stone-900">{progress.answered}</div>
              <div className="mt-0.5 text-[11px] font-medium text-stone-500">Questions</div>
            </div>
            <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3">
              <div
                className="font-mono text-xl font-bold"
                style={{ color: progress.answered ? overallGrade.color : "#78716c" }}
              >
                {progress.answered ? overallGrade.grade : "—"}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-stone-500">
                Est. Grade ({progress.answered ? `${overallPct}%` : "0%"})
              </div>
            </div>
            <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3">
              <div className="font-mono text-xl font-bold text-stone-900">{progress.bestStreak}</div>
              <div className="mt-0.5 text-[11px] font-medium text-stone-500">Best Streak</div>
            </div>
            <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3">
              <div className="font-mono text-xl font-bold text-stone-900">
                {progress.examHistory.length}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-stone-500">Mock Exams</div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
              Weakest Chapters
            </h3>
            {chapterRows.length === 0 ? (
              <p className="mt-2 rounded-lg border border-stone-200 bg-[#FAF9F6] p-4 text-xs text-stone-500">
                Answer questions in Practice or Mock Exam to see weak chapters here.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-stone-100 rounded-lg border border-stone-200 bg-white">
                {chapterRows.slice(0, 6).map((row) => {
                  const barColor =
                    row.pct >= 80 ? "#059669" : row.pct >= 50 ? "#0f766e" : "#dc2626";
                  return (
                    <div
                      key={`${row.slug}|${row.form}|${row.chapter}`}
                      className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-stone-900">
                          {row.meta ? row.meta.short : row.slug} · {row.form} ·{" "}
                          {shortChapter(row.chapter, 34)}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-stone-100">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${row.pct}%`, backgroundColor: barColor }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-stone-500">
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
                          className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400 cursor-pointer"
                        >
                          <BookOpen className="h-3 w-3" /> Notes
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDrillChapter(row.slug, row.form, row.chapter);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-stone-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-stone-800 cursor-pointer"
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

          {subjectRows.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
                Practised Subjects
              </h3>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {subjectRows.map((row) => (
                  <div
                    key={row.meta.slug}
                    className="rounded-lg border border-stone-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-stone-900">{row.meta.short}</span>
                      <span className="font-mono text-stone-500">
                        {row.correct}/{row.answered} ({row.pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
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

          <div className="border-t border-stone-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={exportBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-400 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Export JSON
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-400">
                  <Upload className="h-3.5 w-3.5" /> Restore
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            {importMsg && <p className="mt-2 text-xs font-medium text-teal-700">{importMsg}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
