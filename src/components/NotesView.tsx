"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, Search } from "lucide-react";
import { formatNoteMarkdown } from "@/lib/data";
import type { ChapterNote, SubjectMeta } from "@/lib/types";
import { NoteCard } from "./NoteCard";

interface NotesViewProps {
  subjects: SubjectMeta[];
  subject: SubjectMeta;
  form: string;
  chapter: string;
  notes: ChapterNote[];
  loading: boolean;
  onSelectSubject: (slug: string) => void;
  onSelectForm: (form: string) => void;
  onSelectChapter: (chapter: string) => void;
  onPractiseChapter: (chapter: string) => void;
}

/** Strict Minimalist Study Notes Zone — ultra-clean academic reading experience */
export function NotesView({
  subjects,
  subject,
  form,
  chapter,
  notes,
  loading,
  onSelectSubject,
  onSelectForm,
  onSelectChapter,
  onPractiseChapter,
}: NotesViewProps) {
  const [query, setQuery] = useState("");
  const [openIdx, setOpenIdx] = useState<number>(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => {
      const hay = [
        n.chapter,
        n.summary,
        ...n.key_points,
        ...n.formulas_or_rules.map((f) => `${f.name} ${f.expression} ${f.note}`),
        ...n.exam_tips,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [notes, query]);

  function downloadMd(note: ChapterNote) {
    const content = formatNoteMarkdown(note);
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const slug = `${subject.short}_${form}_${note.chapter}`
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 60);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}_notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const single = notes.length === 1 && Boolean(chapter);

  return (
    <div className="mx-auto max-w-[820px] space-y-5 animate-rise">
      {/* Minimalist Subject & Form Control Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Study Notes Subject"
              value={subject.slug}
              onChange={(e) => onSelectSubject(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
            >
              {subjects.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-1">
              {subject.forms.map((f) => {
                const active = f === form;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onSelectForm(f)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-400"
                    }`}
                  >
                    {f}
                  </button>
                );
              })}
            </div>
          </div>

          <span className="font-mono text-xs text-slate-400">{notes.length} chapters</span>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading notes for {subject.short} ({form})...
        </div>
      ) : single ? (
        (() => {
          const n = notes[0];
          const allChs = subject.chapters[form] || [];
          const curIdx = allChs.indexOf(n.chapter);
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectChapter("")}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    ← All {form} chapters
                  </button>
                  <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                    {n.chapter}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => downloadMd(n)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Export .md
                </button>
              </div>

              <NoteCard note={n} />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={curIdx <= 0}
                  onClick={() => curIdx > 0 && onSelectChapter(allChs[curIdx - 1])}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-slate-400 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <button
                  type="button"
                  onClick={() => onPractiseChapter(n.chapter)}
                  className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Practise 5 MCQs
                </button>
                <button
                  type="button"
                  disabled={curIdx < 0 || curIdx >= allChs.length - 1}
                  onClick={() =>
                    curIdx >= 0 && curIdx < allChs.length - 1 && onSelectChapter(allChs[curIdx + 1])
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-slate-400 disabled:opacity-40 cursor-pointer"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })()
      ) : (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${subject.short} (${form}) chapters, formulas, or keywords...`}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
              No notes matched &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((n, idx) => {
                const expanded = Boolean(query.trim()) || openIdx === idx;
                return (
                  <div
                    key={n.chapter}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenIdx(expanded && !query.trim() ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="text-sm font-semibold text-slate-900">{n.chapter}</span>
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 flex-none text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 flex-none text-slate-400" />
                      )}
                    </button>
                    {expanded && (
                      <div className="space-y-3 border-t border-slate-100 p-5">
                        <NoteCard note={n} />
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onPractiseChapter(n.chapter)}
                            className="inline-flex items-center rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                          >
                            Practise 5 MCQs
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadMd(n)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-slate-400 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" /> Export .md
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
