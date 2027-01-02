"use client";

import { useState } from "react";
import { CheckCircle2, Lightbulb, Pin, RotateCcw, Trash2 } from "lucide-react";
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0]">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
            <Pin className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-xl font-extrabold text-slate-900">Mistakes Review</h1>
            <p className="text-xs font-semibold text-slate-500">
              {mistakes.length} saved · {masteredKeys.length} mastered this session
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presentSlugs.length > 1 && (
            <select
              aria-label="Filter mistakes by subject"
              value={filterSlug}
              onChange={(e) => setFilterSlug(e.target.value)}
              className="rounded-xl border-2 border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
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
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear {masteredKeys.length} mastered
            </button>
          )}
        </div>
      </div>

      {mistakes.length === 0 ? (
        <div className="rounded-2xl border-2 border-slate-200/90 bg-white p-10 text-center shadow-[0_3px_0_#e2e8f0]">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h3 className="font-display mt-2 text-lg font-extrabold text-slate-900">
            All clear — zero mistakes!
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs font-medium leading-relaxed text-slate-500">
            Questions missed in Practice or Mock Exams automatically save here so you can fix them.
          </p>
          <button
            type="button"
            onClick={onBackToPractice}
            className="font-display mt-4 inline-flex items-center rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-500 cursor-pointer"
          >
            Back to Practice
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
                className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0]"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                  <span className="font-display rounded-lg bg-rose-500 px-2 py-0.5 font-extrabold text-white">
                    #{idx + 1}
                  </span>
                  <span className="font-bold text-slate-800">
                    {meta ? meta.short : item.subject} · {item.form}
                  </span>
                  {item.chapter && (
                    <>
                      <span>·</span>
                      <span>{shortChapter(item.chapter)}</span>
                    </>
                  )}
                </div>

                <div className="mt-3 whitespace-pre-wrap text-[16px] font-semibold leading-relaxed text-slate-900">
                  {item.q.question}
                </div>

                <div className="mt-4 space-y-2.5">
                  {LETTERS.map((letter) => {
                    const text = item.q.options[letter];
                    if (!chosen) {
                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => handlePick(item, letter)}
                          className="group flex w-full items-start gap-3 rounded-xl border-2 border-slate-200 border-b-[3px] bg-white px-3.5 py-3 text-left transition hover:border-blue-400 hover:bg-blue-50/40 active:translate-y-[1px] cursor-pointer"
                        >
                          <span className="font-mono mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-lg border-2 border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-600 transition group-hover:border-blue-600 group-hover:bg-blue-600 group-hover:text-white">
                            {letter}
                          </span>
                          <span className="pt-0.5 whitespace-pre-wrap text-[15px] font-medium text-slate-800">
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
                        ? "border-rose-400 bg-rose-50 text-rose-950"
                        : "border-slate-200/70 bg-slate-50/50 text-slate-400";
                    const badgeCls = isAns
                      ? "bg-emerald-500 text-white"
                      : isPicked
                        ? "bg-rose-500 text-white"
                        : "bg-slate-200/80 text-slate-500";
                    return (
                      <div
                        key={letter}
                        className={`flex items-start gap-3 rounded-xl border-2 px-3.5 py-3 ${rowCls}`}
                      >
                        <span
                          className={`font-mono mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-lg text-xs font-extrabold ${badgeCls}`}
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
                    className={`mt-4 rounded-xl border-2 p-4 text-sm leading-relaxed animate-pop ${
                      right
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-amber-200 bg-amber-50/70"
                    }`}
                  >
                    <div
                      className={`mb-1 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase ${
                        right ? "text-emerald-700" : "text-amber-800"
                      }`}
                    >
                      {right ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" /> Mastered · +10 XP
                        </>
                      ) : (
                        <>
                          <Lightbulb className="h-4 w-4" /> Answer: {item.q.answer}
                        </>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap text-[14px] text-slate-700">
                      {item.q.explanation}
                    </p>
                    {!right && (
                      <button
                        type="button"
                        onClick={() => handleRetry(item.key)}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-blue-400 cursor-pointer"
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
