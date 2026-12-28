"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Loader2,
  Sparkles,
  Target,
  Timer,
  X,
} from "lucide-react";
import type { CandidateChapter, GeneratedStudyPlan } from "@/app/api/study-plan/route";
import { shortChapter } from "@/lib/data";
import type { ProgressState, SubjectMeta } from "@/lib/types";

const PLAN_STORAGE_KEY = "joma_spm_study_plan_v1";
const DONE_TASKS_KEY = "joma_spm_study_plan_done_v1";

interface StudyPlanModalProps {
  open: boolean;
  progress: ProgressState;
  subjects: SubjectMeta[];
  onClose: () => void;
  onStartDrill: (slug: string, form: string, chapter: string) => void;
  onOpenNotes: (slug: string, form: string, chapter: string) => void;
  onOpenMock: () => void;
}

const TARGET_GRADES = ["A+", "A", "A-", "B+", "Pass"];
const DAILY_MINS = [30, 60, 90, 120];
const DAY_PRESETS = [14, 30, 60, 120];

export function StudyPlanModal({
  open,
  progress,
  subjects,
  onClose,
  onStartDrill,
  onOpenNotes,
  onOpenMock,
}: StudyPlanModalProps) {
  const [daysUntilSpm, setDaysUntilSpm] = useState<number>(60);
  const [targetGrade, setTargetGrade] = useState<string>("A");
  const [dailyMinutes, setDailyMinutes] = useState<number>(60);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([
    "mathematics",
    "physics",
    "sejarah",
    "english",
  ]);
  const [plan, setPlan] = useState<GeneratedStudyPlan | null>(null);
  const [doneKeys, setDoneKeys] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void (async () => {
      try {
        const rawPlan = localStorage.getItem(PLAN_STORAGE_KEY);
        const rawDone = localStorage.getItem(DONE_TASKS_KEY);
        if (active && rawPlan) setPlan(JSON.parse(rawPlan) as GeneratedStudyPlan);
        if (active && rawDone) setDoneKeys(JSON.parse(rawDone) as Record<string, boolean>);
      } catch {
        // Ignore storage errors
      }
    })();
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const subjectBySlug = new Map(subjects.map((s) => [s.slug, s]));
  const overallAcc =
    progress.answered > 0 ? Math.round((progress.correct / progress.answered) * 100) : null;

  // Gather weakest practiced chapters from progress.chapterStats
  const weakChapters: CandidateChapter[] = Object.entries(progress.chapterStats)
    .map(([key, st]) => {
      const [slug, form, chapter] = key.split("|");
      const subj = subjectBySlug.get(slug);
      return {
        slug,
        subjectName: subj?.short || slug,
        form: form || "Form 4",
        chapter: chapter || "",
        accuracyPct: st.answered > 0 ? Math.round((st.correct / st.answered) * 100) : 0,
        answered: st.answered,
      };
    })
    .filter((x) => x.chapter && (x.answered ?? 0) > 0)
    .sort((a, b) => (a.accuracyPct ?? 0) - (b.accuracyPct ?? 0))
    .slice(0, 8);

  function toggleSubject(slug: string) {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.length > 1 ? prev.filter((s) => s !== slug) : prev;
      }
      return [...prev, slug].slice(-6);
    });
  }

  function toggleTaskDone(taskKey: string) {
    setDoneKeys((prev) => {
      const next = { ...prev, [taskKey]: !prev[taskKey] };
      try {
        localStorage.setItem(DONE_TASKS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  async function generatePlan() {
    setLoading(true);
    setError(null);
    try {
      // Build real allowed chapter candidates from selected subjects
      const priorityChapters: CandidateChapter[] = [];
      for (const slug of selectedSlugs) {
        const subj = subjectBySlug.get(slug);
        if (!subj) continue;
        const preferredForms = subj.forms.includes("Form 5")
          ? ["Form 5", "Form 4"]
          : subj.forms.slice(-2);
        for (const f of preferredForms) {
          const chs = subj.chapters[f] || [];
          for (const ch of chs.slice(0, 3)) {
            priorityChapters.push({
              slug: subj.slug,
              subjectName: subj.short,
              form: f,
              chapter: ch,
            });
          }
        }
      }

      const res = await fetch("/api/study-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          daysUntilSpm,
          targetGrade,
          dailyMinutes,
          overallAccuracyPct: overallAcc,
          totalAnswered: progress.answered,
          mistakeCount: progress.mistakes.length,
          weakChapters,
          priorityChapters,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not build study plan.");
      }
      const nextPlan = data as GeneratedStudyPlan;
      setPlan(nextPlan);
      setDoneKeys({});
      try {
        localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(nextPlan));
        localStorage.removeItem(DONE_TASKS_KEY);
      } catch {
        // Ignore storage errors
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate study plan.");
    } finally {
      setLoading(false);
    }
  }

  const totalTasks = plan ? plan.days.reduce((sum, d) => sum + d.tasks.length, 0) : 0;
  const completedTasks = plan
    ? plan.days.reduce(
        (sum, d) =>
          sum + d.tasks.filter((_, idx) => Boolean(doneKeys[`${d.day}-${idx}`])).length,
        0
      )
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="AI SPM Study Plan & Readiness Coach"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#4338ca] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/25 bg-white/15">
              <Calendar className="h-5 w-5 text-amber-200" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-tight">
                AI SPM Study Plan &amp; Readiness Coach
              </h2>
              <p className="text-xs text-indigo-200">
                Adaptive 7-day revision schedule built from your weak chapters &amp; target grade
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close study plan"
            className="grid h-9 w-9 place-items-center rounded-xl text-indigo-100 transition hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Configurator Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {/* Countdown */}
              <div>
                <label className="text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                  Days Until SPM
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {DAY_PRESETS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDaysUntilSpm(d)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        daysUntilSpm === d
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:border-indigo-400"
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              {/* Target Grade */}
              <div>
                <label className="text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                  Target Grade
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {TARGET_GRADES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setTargetGrade(g)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        targetGrade === g
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:border-indigo-400"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Daily Time */}
              <div>
                <label className="text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                  Daily Study Time
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {DAILY_MINS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDailyMinutes(m)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        dailyMinutes === m
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:border-indigo-400"
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Priority Subjects */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                  Focus Subjects (pick up to 6)
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {weakChapters.length > 0
                    ? `+ ${weakChapters.length} weak chapters auto-included`
                    : "Tip: do 1 quick sprint first for custom weak-spot repair"}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {subjects.map((s) => {
                  const active = selectedSlugs.includes(s.slug);
                  return (
                    <button
                      key={s.slug}
                      type="button"
                      onClick={() => toggleSubject(s.slug)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        active
                          ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {s.icon} {s.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void generatePlan()}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-4 py-3 text-sm font-extrabold text-white shadow-md shadow-indigo-600/25 transition hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gemini is crafting your 7-day SPM plan…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-amber-200" />
                  {plan ? "Regenerate 7-Day Gemini AI Study Plan" : "Generate My 7-Day Gemini AI Study Plan"}
                </>
              )}
            </button>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
                ⚠️ {error}
              </div>
            )}
          </div>

          {/* Generated Plan Output */}
          {plan && (
            <div className="space-y-4">
              {/* Readiness Summary Card */}
              <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-extrabold text-slate-900">
                    {plan.headline}
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-bold text-violet-800">
                    {plan.mode === "ai" && plan.model ? `✨ Gemini AI (${plan.model})` : "⚡ Offline Plan"}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
                    🎯 Predicted Readiness: {plan.predictedGrade}
                  </span>
                  <span className="rounded-xl border border-indigo-200 bg-white px-3 py-1 text-xs font-bold text-indigo-700">
                    ✅ Progress: {completedTasks}/{totalTasks} tasks done
                  </span>
                </div>
                <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {plan.readinessSummary}
                </p>
                {plan.dailyTips.length > 0 && (
                  <ul className="mt-3 space-y-1 border-t border-indigo-100 pt-2.5 text-xs text-slate-600">
                    {plan.dailyTips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="font-bold text-indigo-600">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* 7-Day Interactive Action Schedule */}
              <div className="space-y-3">
                {plan.days.map((d) => (
                  <div
                    key={d.day}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-indigo-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                          Day {d.day}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900">{d.theme}</span>
                      </div>
                      <span className="text-xs font-bold text-slate-500">⏱️ {d.durationMin} min</span>
                    </div>

                    <div className="mt-3 space-y-2">
                      {d.tasks.map((t, idx) => {
                        const key = `${d.day}-${idx}`;
                        const done = Boolean(doneKeys[key]);
                        return (
                          <div
                            key={key}
                            className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                              done
                                ? "border-emerald-200 bg-emerald-50/50"
                                : "border-slate-200 bg-slate-50/60"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleTaskDone(key)}
                              className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer"
                            >
                              {done ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-emerald-600" />
                              ) : (
                                <Circle className="mt-0.5 h-4 w-4 flex-none text-slate-400" />
                              )}
                              <div className="min-w-0">
                                <div
                                  className={`text-xs font-extrabold ${
                                    done ? "text-emerald-900 line-through" : "text-slate-900"
                                  }`}
                                >
                                  {t.subjectName} · {t.form} · {shortChapter(t.chapter)}
                                </div>
                                <div className="mt-0.5 text-xs text-slate-600">{t.focus}</div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                if (t.action === "notes") {
                                  onOpenNotes(t.subjectSlug, t.form, t.chapter);
                                } else if (t.action === "mock") {
                                  onOpenMock();
                                } else {
                                  onStartDrill(t.subjectSlug, t.form, t.chapter);
                                }
                              }}
                              className="inline-flex flex-none items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-indigo-700 shadow-2xs transition hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer"
                            >
                              {t.action === "notes" ? (
                                <>
                                  <BookOpen className="h-3.5 w-3.5" /> Read Notes
                                </>
                              ) : t.action === "mock" ? (
                                <>
                                  <Timer className="h-3.5 w-3.5" /> Mock Exam
                                </>
                              ) : (
                                <>
                                  <Target className="h-3.5 w-3.5" /> Start Drill
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
