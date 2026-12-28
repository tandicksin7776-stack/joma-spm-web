"use client";

import { useState } from "react";
import { RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { shortChapter } from "@/lib/data";
import type { Letter, MistakeItem, SubjectMeta } from "@/lib/types";

const LETTERS: Letter[] = ["A", "B", "C", "D"];

interface MistakesViewProps {
  mistakes: MistakeItem[];
  subjects: SubjectMeta[];
  onMasterAttempt: (key: string, correct: boolean) => void;
  onClearMastered: (keys: string[]) => void;
  onBackToPractice: () => void;
}

export function MistakesView({
  mistakes,
  subjects,
  onMasterAttempt,
  onClearMastered,
  onBackToPractice,
}: MistakesViewProps) {
  const [attempts, setAttempts] = useState<Record<string, Letter>>({});
  const [filterSlug, setFilterSlug] = useState<string>("ALL");

  const subjBySlug = new Map(subjects.map((s) => [s.slug, s]));
  const presentSlugs = [...new Set(mistakes.map((m) => m.slug))];

  const visible =
    filterSlug === "ALL" ? mistakes : mistakes.filter((m) => m.slug === filterSlug);

  const masteredKeys = mistakes
    .filter((m) => attempts[m.key] === m.q.answer)
    .map((m) => m.key);

  function handlePick(item: MistakeItem, letter: Letter) {
    if (attempts[item.key]) return;
    setAttempts((prev) => ({ ...prev, [item.key]: letter }));
    onMasterAttempt(item.key, letter === item.q.answer);
  }

  function handleRetry(key: string) {
    setAttempts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleClear() {
    onClearMastered(masteredKeys);
    setAttempts((prev) => {
      const next = { ...prev };
      for (const k of masteredKeys) delete next[k];
      return next;
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 animate-rise">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 border-l-[5px] border-l-rose-500 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="grid h-13 w-13 flex-none place-items-center rounded-2xl border border-rose-200 bg-rose-50 text-2xl">
            📌
          </div>
          <div>
            <div className="text-[11px] font-extrabold tracking-wider text-rose-600 uppercase">
              Spaced Repetition · Saved Automatically
            </div>
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              Review Missed Questions
            </h2>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-pink-200 bg-pink-50 px-2.5 py-0.5 text-xs font-bold text-pink-800">
                📌 {mistakes.length} Saved
              </span>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                ✓ {masteredKeys.length} Mastered
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presentSlugs.length > 1 && (
            <select
              aria-label="Filter mistakes by subject"
              value={filterSlug}
              onChange={(e) => setFilterSlug(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
            >
              <option value="ALL">All subjects ({mistakes.length})</option>
              {presentSlugs.map((slug) => {
                const meta = subjBySlug.get(slug);
                return (
                  <option key={slug} value={slug}>
                    {meta ? `${meta.icon} ${meta.short}` : slug}
                  </option>
                );
              })}
            </select>
          )}
          {masteredKeys.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear {masteredKeys.length} Mastered
            </button>
          )}
        </div>
      </div>

      {mistakes.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <div className="text-4xl">🎉</div>
          <h3 className="font-display mt-2 text-lg font-extrabold text-slate-900">
            Zero mistakes to review!
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Any MCQ you miss during Practice or a Timed Mock Exam is saved persistently here so you
            can re-attempt and master it across study sessions.
          </p>
          <button
            type="button"
            onClick={onBackToPractice}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-2.5 text-sm font-bold text-white shadow-md cursor-pointer"
          >
            <Sparkles className="h-4 w-4" /> Back to Practice
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item, idx) => {
            const meta = subjBySlug.get(item.slug);
            const chosen = attempts[item.key];
            const right = chosen === item.q.answer;
            return (
              <article
                key={item.key}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-display inline-grid h-8 min-w-8 place-items-center rounded-lg bg-rose-600 px-2 text-sm font-bold text-white">
                    M{idx + 1}
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                    {meta ? `${meta.icon} ${meta.short}` : item.subject} · {item.form}
                  </span>
                  {item.chapter && (
                    <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-bold text-violet-800">
                      {shortChapter(item.chapter)}
                    </span>
                  )}
                </div>

                <div className="mt-3 whitespace-pre-wrap text-[16px] font-semibold leading-relaxed text-slate-900">
                  {item.q.question}
                </div>

                <div className="mt-4 space-y-2">
                  {LETTERS.map((letter) => {
                    const text = item.q.options[letter];
                    if (!chosen) {
                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => handlePick(item, letter)}
                          className="group flex w-full items-start gap-3 rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-left transition hover:translate-x-0.5 hover:border-indigo-500 hover:bg-indigo-50/40 cursor-pointer"
                        >
                          <span className="grid h-7 w-7 flex-none place-items-center rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-extrabold text-indigo-700 transition group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white">
                            {letter}
                          </span>
                          <span className="pt-0.5 whitespace-pre-wrap text-[15px] font-medium text-slate-900">
                            {text}
                          </span>
                        </button>
                      );
                    }
                    const isAns = letter === item.q.answer;
                    const isPicked = letter === chosen;
                    const rowCls = isAns
                      ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                      : isPicked
                        ? "border-rose-500 bg-rose-50 text-rose-950"
                        : "border-slate-200 bg-slate-50 text-slate-500";
                    const badgeCls = isAns
                      ? "bg-emerald-600 text-white"
                      : isPicked
                        ? "bg-rose-600 text-white"
                        : "bg-slate-200 text-slate-600";
                    return (
                      <div
                        key={letter}
                        className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 ${rowCls}`}
                      >
                        <span
                          className={`grid h-7 w-7 flex-none place-items-center rounded-lg text-xs font-extrabold ${badgeCls}`}
                        >
                          {letter}
                        </span>
                        <span className="pt-0.5 whitespace-pre-wrap text-[15px] font-medium">
                          {text}
                          {isAns ? " ✓" : isPicked ? " ✗" : ""}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {chosen && (
                  <div
                    className={`mt-3 rounded-xl border border-l-4 p-4 text-sm leading-relaxed ${
                      right
                        ? "border-emerald-200 border-l-emerald-600 bg-emerald-50/80 text-emerald-950"
                        : "border-rose-200 border-l-rose-600 bg-rose-50/80 text-rose-950"
                    }`}
                  >
                    <div
                      className={`mb-1 text-base font-extrabold ${
                        right ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {right
                        ? "🎉 Mastered! Great recovery. (+10 XP)"
                        : `💡 Still tricky — the answer is ${item.q.answer}.`}
                    </div>
                    <p className="whitespace-pre-wrap">{item.q.explanation}</p>
                    {!right && (
                      <button
                        type="button"
                        onClick={() => handleRetry(item.key)}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Try this question again
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
