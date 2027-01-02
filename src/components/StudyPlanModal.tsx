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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-[1px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="7-Day SPM Study Plan"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-2xl animate-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-sky-50/60 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-600 text-white shadow-[0_2px_0_#0369a1]">
              <Calendar className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                7-Day AI Study Plan
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Adaptive weekly schedule built from your focus subjects &amp; weak chapters.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close study plan"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className="space-y-4 rounded-xl border-2 border-slate-200 bg-slate-50/70 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <div className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                  Days to SPM
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {DAY_PRESETS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDaysUntilSpm(d)}
                      className={`font-mono rounded-lg border px-2 py-1 text-xs font-bold transition cursor-pointer ${
                        daysUntilSpm === d
                          ? "border-blue-700 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                  Target Grade
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {TARGET_GRADES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setTargetGrade(g)}
                      className={`font-mono rounded-lg border px-2 py-1 text-xs font-bold transition cursor-pointer ${
                        targetGrade === g
                          ? "border-blue-700 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                  Daily Time
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {DAILY_MINS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDailyMinutes(m)}
                      className={`font-mono rounded-lg border px-2 py-1 text-xs font-bold transition cursor-pointer ${
                        dailyMinutes === m
                          ? "border-blue-700 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-extrabold tracking-wider text-slate-500 uppercase">
                  Focus Subjects (up to 6)
                </span>
                {weakChapters.length > 0 && (
                  <span className="font-semibold text-teal-700">
                    +{weakChapters.length} weak chapters included
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {subjects.map((s) => {
                  const active = selectedSlugs.includes(s.slug);
                  return (
                    <button
                      key={s.slug}
                      type="button"
                      onClick={() => toggleSubject(s.slug)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        active
                          ? "border-blue-700 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:border-blue-300"
                      }`}
                    >
                      {s.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void generatePlan()}
              disabled={loading}
              className="font-display flex w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-500 active:translate-y-[1px] disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Building schedule...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  {plan ? "Regenerate 7-Day Plan" : "Generate My 7-Day Plan"}
                </>
              )}
            </button>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}
          </div>

          {plan && (
            <div className="space-y-4">
              <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-slate-900">
                    {plan.headline}
                  </h3>
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-emerald-800">
                    <span>Readiness: {plan.predictedGrade}</span>
                    <span>·</span>
                    <span>
                      {completedTasks}/{totalTasks} done
                    </span>
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-xs font-medium leading-relaxed text-slate-700">
                  {plan.readinessSummary}
                </p>
                {plan.dailyTips.length > 0 && (
                  <ul className="mt-3 space-y-1 border-t border-emerald-200/70 pt-2.5 text-xs text-slate-600">
                    {plan.dailyTips.map((tip, i) => (
                      <li key={i}>• {tip}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2.5">
                {plan.days.map((d) => (
                  <div
                    key={d.day}
                    className="rounded-xl border-2 border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-display rounded-lg bg-blue-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                          Day {d.day}
                        </span>
                        <span className="font-display text-sm font-bold text-slate-900">
                          {d.theme}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-400">
                        {d.durationMin}m
                      </span>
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
                                : "border-slate-200 bg-slate-50/70"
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
                                <Circle className="mt-0.5 h-4 w-4 flex-none text-slate-300" />
                              )}
                              <div className="min-w-0">
                                <div
                                  className={`text-xs font-bold ${
                                    done ? "text-emerald-900 line-through" : "text-slate-900"
                                  }`}
                                >
                                  {t.subjectName} · {t.form} · {shortChapter(t.chapter)}
                                </div>
                                <div className="mt-0.5 text-xs text-slate-500">{t.focus}</div>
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
                              className="inline-flex flex-none items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-bold text-blue-700 transition hover:bg-blue-50 cursor-pointer"
                            >
                              {t.action === "notes" ? (
                                <>
                                  <BookOpen className="h-3 w-3" /> Notes
                                </>
                              ) : t.action === "mock" ? (
                                <>
                                  <Timer className="h-3 w-3" /> Mock
                                </>
                              ) : (
                                <>
                                  <Target className="h-3 w-3" /> Drill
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
