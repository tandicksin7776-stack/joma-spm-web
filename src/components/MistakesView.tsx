"use client";

import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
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
  const visible = filterSlug === "ALL" ? mistakes : mistakes.filter((m) => m.slug === filterSlug);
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
    <div className="mx-auto max-w-3xl space-y-5 animate-rise">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold text-stone-900">Mistakes</h1>
          <p className="text-xs text-stone-500">
            {mistakes.length} saved · {masteredKeys.length} mastered this session
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presentSlugs.length > 1 && (
            <select
              aria-label="Filter mistakes by subject"
              value={filterSlug}
              onChange={(e) => setFilterSlug(e.target.value)}
              className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 outline-none focus:border-stone-900"
            >
              <option value="ALL">All subjects ({mistakes.length})</option>
              {presentSlugs.map((slug) => {
                const meta = subjBySlug.get(slug);
                return (
                  <option key={slug} value={slug}>
                    {meta ? meta.short : slug}
                  </option>
                );
              })}
            </select>
          )}
          {masteredKeys.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear {masteredKeys.length} mastered
            </button>
          )}
        </div>
      </div>

      {mistakes.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-10 text-center">
          <h3 className="font-display text-base font-bold text-stone-900">No mistakes saved</h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-stone-500">
            Questions missed in Practice or Mock Exams appear here automatically for review.
          </p>
          <button
            type="button"
            onClick={onBackToPractice}
            className="mt-4 inline-flex items-center rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
          >
            Go to Practice
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item, idx) => {
            const meta = subjBySlug.get(item.slug);
            const chosen = attempts[item.key];
            const right = chosen === item.q.answer;
            return (
              <article key={item.key} className="rounded-xl border border-stone-200 bg-white p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                  <span className="font-mono rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                    #{idx + 1}
                  </span>
                  <span className="font-medium text-stone-700">
                    {meta ? meta.short : item.subject} · {item.form}
                  </span>
                  {item.chapter && (
                    <>
                      <span>·</span>
                      <span>{shortChapter(item.chapter)}</span>
                    </>
                  )}
                </div>

                <div className="mt-3 whitespace-pre-wrap text-[15.5px] font-medium leading-relaxed text-stone-900">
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
                          className="group flex w-full items-start gap-3 rounded-lg border border-stone-200 bg-white px-3.5 py-2.5 text-left transition hover:border-stone-400 hover:bg-[#FAF9F6] cursor-pointer"
                        >
                          <span className="font-mono mt-0.5 grid h-6 w-6 flex-none place-items-center rounded border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 transition group-hover:border-stone-900 group-hover:bg-stone-900 group-hover:text-white">
                            {letter}
                          </span>
                          <span className="pt-0.5 whitespace-pre-wrap text-[14.5px] text-stone-800">
                            {text}
                          </span>
                        </button>
                      );
                    }
                    const isAns = letter === item.q.answer;
                    const isPicked = letter === chosen;
                    const rowCls = isAns
                      ? "border-emerald-500 bg-emerald-50/70 text-emerald-950"
                      : isPicked
                        ? "border-rose-400 bg-rose-50/70 text-rose-950"
                        : "border-stone-200/70 bg-stone-50/50 text-stone-400";
                    const badgeCls = isAns
                      ? "bg-emerald-600 text-white"
                      : isPicked
                        ? "bg-rose-600 text-white"
                        : "bg-stone-200/80 text-stone-500";
                    return (
                      <div
                        key={letter}
                        className={`flex items-start gap-3 rounded-lg border px-3.5 py-2.5 ${rowCls}`}
                      >
                        <span
                          className={`font-mono mt-0.5 grid h-6 w-6 flex-none place-items-center rounded text-xs font-semibold ${badgeCls}`}
                        >
                          {letter}
                        </span>
                        <span className="pt-0.5 whitespace-pre-wrap text-[14.5px]">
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
                      right
                        ? "border-emerald-200 border-l-emerald-600 bg-emerald-50/40"
                        : "border-rose-200 border-l-rose-600 bg-rose-50/40"
                    }`}
                  >
                    <div
                      className={`mb-1 text-xs font-semibold tracking-wide uppercase ${
                        right ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {right ? "Mastered · +10 XP" : `Answer: ${item.q.answer}`}
                    </div>
                    <p className="whitespace-pre-wrap text-[13.5px] text-stone-700">
                      {item.q.explanation}
                    </p>
                    {!right && (
                      <button
                        type="button"
                        onClick={() => handleRetry(item.key)}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-400 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Try again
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
