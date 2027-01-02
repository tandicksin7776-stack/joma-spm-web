"use client";

import { useState } from "react";
import {
  Award,
  BookOpen,
  Download,
  Flame,
  RotateCcw,
  Star,
  Target,
  Upload,
  X,
} from "lucide-react";
import {
  getScholarRank,
  getSubjectStars,
  getTotalAcademyStars,
} from "@/lib/campusRank";
import { shortChapter } from "@/lib/data";
import { spmGradeFromPct } from "@/lib/grader";
import { SubjectIcon } from "@/lib/subjectIcons";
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
  const rankInfo = getScholarRank(progress.xp);
  const academyStars = getTotalAcademyStars(subjects, progress.chapterStats);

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
        throw new Error("Invalid Jom A+ backup file.");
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
      aria-label="Scholar Profile, SPM Bounty and Mastery Stars"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-slate-900 bg-white shadow-[5px_5px_0_#0F172A] animate-rise"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Scholar Profile Header */}
        <div className="campus-stripes flex items-center justify-between gap-4 border-b border-slate-200 bg-indigo-50/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="cel-btn-sm grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-white">
              <Award className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                Scholar Profile &amp; SPM Bounty
              </h2>
              <p className="text-xs font-semibold text-slate-500">
                Rank {rankInfo.rank.level} · {rankInfo.rank.title} · {academyStars.earned}/
                {academyStars.total} A+ Stars
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* SPM Bounty Progression Banner */}
          <div className="rounded-xl border-[1.5px] border-amber-300 bg-amber-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[10.5px] font-extrabold tracking-wider text-amber-800 uppercase">
                  Current SPM Bounty
                </div>
                <div className="font-mono text-2xl font-extrabold text-slate-900">
                  {rankInfo.bounty.toLocaleString()}{" "}
                  <span className="text-sm text-amber-700">PT</span>
                </div>
              </div>
              <span
                style={{
                  backgroundColor: rankInfo.rank.badgeBg,
                  color: rankInfo.rank.badgeColor,
                  borderColor: `${rankInfo.rank.badgeColor}45`,
                }}
                className="rounded-xl border-[1.5px] px-3 py-1 text-xs font-extrabold"
              >
                {rankInfo.rank.title}
              </span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-amber-300 bg-white">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-emerald-500"
                style={{ width: `${Math.max(6, rankInfo.pct)}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span>
                {rankInfo.nextRank
                  ? `Next Rank: ${rankInfo.nextRank.title}`
                  : "Maximum Rank Reached!"}
              </span>
              {rankInfo.nextRank && (
                <span className="font-mono font-bold text-indigo-700">
                  {rankInfo.remaining.toLocaleString()} PT remaining
                </span>
              )}
            </div>
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="font-mono text-xl font-extrabold text-indigo-700">
                {progress.answered}
              </div>
              <div className="text-[11px] font-bold text-slate-500">Questions</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div
                className="font-mono text-xl font-extrabold"
                style={{ color: progress.answered ? overallGrade.color : "#64748b" }}
              >
                {progress.answered ? overallGrade.grade : "—"}
              </div>
              <div className="text-[11px] font-bold text-slate-500">
                Est. ({progress.answered ? `${overallPct}%` : "0%"})
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="font-mono inline-flex items-center gap-1 text-xl font-extrabold text-orange-600">
                <Flame className="h-4 w-4 fill-orange-500" />
                {progress.bestStreak}
              </div>
              <div className="text-[11px] font-bold text-slate-500">Best Streak</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="font-mono inline-flex items-center gap-1 text-xl font-extrabold text-amber-600">
                <Star className="h-4 w-4 fill-amber-400" />
                {academyStars.earned}/{academyStars.total}
              </div>
              <div className="text-[11px] font-bold text-slate-500">A+ Stars</div>
            </div>
          </div>

          {/* Collectible A+ Mastery Stars Across All 16 Subjects */}
          <div>
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              A+ Mastery Stars Collection
            </h3>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {subjects.map((s) => {
                const st = getSubjectStars(s.slug, progress.chapterStats);
                return (
                  <div
                    key={s.slug}
                    className={`rounded-xl border px-3 py-2 ${
                      st.stars === 3
                        ? "border-emerald-300 bg-emerald-50/50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 truncate text-xs font-bold text-slate-800">
                      <span style={{ color: s.accent }}>
                        <SubjectIcon slug={s.slug} className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">{s.short}</span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <div className="flex gap-0.5">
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
                      <span className="font-mono text-[10px] font-bold text-slate-500">
                        {st.answered > 0 ? `${st.pct}%` : "—"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weakest Chapters */}
          <div>
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              Weakest Chapters to Revise Next
            </h3>
            {chapterRows.length === 0 ? (
              <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                Complete a quiz or mock paper to unlock weak-chapter tracking.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {chapterRows.slice(0, 5).map((row) => {
                  const barColor =
                    row.pct >= 80 ? "#10B981" : row.pct >= 50 ? "#4F46E5" : "#EF4444";
                  return (
                    <div
                      key={`${row.slug}|${row.form}|${row.chapter}`}
                      className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-slate-900">
                          {row.meta ? row.meta.short : row.slug} · {row.form} ·{" "}
                          {shortChapter(row.chapter, 34)}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${row.pct}%`, backgroundColor: barColor }}
                            />
                          </div>
                          <span className="font-mono text-[11px] font-bold text-slate-600">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-indigo-400 cursor-pointer"
                        >
                          <BookOpen className="h-3 w-3 text-indigo-600" /> Notes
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

          {/* Backup & Reset */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={exportBackup}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-indigo-400 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Export JSON
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-indigo-400">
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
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
                    className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            {importMsg && <p className="mt-2 text-xs font-bold text-emerald-700">{importMsg}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
