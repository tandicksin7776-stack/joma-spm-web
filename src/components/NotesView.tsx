"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, Search, Target } from "lucide-react";
import { formatNoteMarkdown } from "@/lib/data";
import type { ChapterNote, SubjectMeta } from "@/lib/types";
import { NoteCard } from "./NoteCard";

interface NotesViewProps {
  subject: SubjectMeta;
  form: string;
  chapter: string;
  notes: ChapterNote[];
  loading: boolean;
  onSelectChapter: (chapter: string) => void;
  onPractiseChapter: (chapter: string) => void;
}

export function NotesView({
  subject,
  form,
  chapter,
  notes,
  loading,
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

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm font-semibold text-slate-500">
        Loading revision notes for {subject.short} ({form})...
      </div>
    );
  }

  const single = notes.length === 1 && Boolean(chapter);

  if (single) {
    const n = notes[0];
    const allChs = subject.chapters[form] || [];
    const curIdx = allChs.indexOf(n.chapter);

    return (
      <div className="space-y-4 animate-rise">
        <div
          className="flex flex-wrap items-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
          style={{ borderLeftWidth: 5, borderLeftColor: subject.accent }}
        >
          <div
            className="hidden h-14 w-14 flex-none place-items-center rounded-2xl border text-3xl sm:grid"
            style={{ backgroundColor: subject.tint, borderColor: `${subject.accent}44` }}
          >
            {subject.icon}
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="text-[11px] font-extrabold tracking-wider uppercase"
              style={{ color: subject.accent }}
            >
              Quick Notes · {form} · {subject.short}
            </div>
            <h2 className="font-display mt-0.5 text-xl font-extrabold tracking-tight text-slate-900">
              {n.chapter}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-800">
                📐 {n.formulas_or_rules.length} Formulas / Rules
              </span>
              <span className="rounded-full border border-lime-200 bg-lime-50 px-2.5 py-0.5 text-xs font-bold text-lime-800">
                📌 {n.key_points.length} Key Points
              </span>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                💡 {n.exam_tips.length} Exam Tips
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => downloadMd(n)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-900 shadow-2xs transition hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-indigo-600" /> Download (.md)
          </button>
        </div>

        <NoteCard note={n} accent={subject.accent} />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            disabled={curIdx <= 0}
            onClick={() => curIdx > 0 && onSelectChapter(allChs[curIdx - 1])}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-800 transition hover:border-indigo-400 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" /> Previous chapter
          </button>
          <button
            type="button"
            onClick={() => onPractiseChapter(n.chapter)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition hover:brightness-105 cursor-pointer"
          >
            <Target className="h-4 w-4" /> Practise 5 MCQs
          </button>
          <button
            type="button"
            disabled={curIdx < 0 || curIdx >= allChs.length - 1}
            onClick={() => curIdx >= 0 && curIdx < allChs.length - 1 && onSelectChapter(allChs[curIdx + 1])}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-800 transition hover:border-indigo-400 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            Next chapter <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Full-form searchable notes overview
  return (
    <div className="space-y-4 animate-rise">
      <div
        className="flex flex-wrap items-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
        style={{ borderLeftWidth: 5, borderLeftColor: subject.accent }}
      >
        <div
          className="hidden h-14 w-14 flex-none place-items-center rounded-2xl border text-3xl sm:grid"
          style={{ backgroundColor: subject.tint, borderColor: `${subject.accent}44` }}
        >
          {subject.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="text-[11px] font-extrabold tracking-wider uppercase"
            style={{ color: subject.accent }}
          >
            Quick Notes · {form} · {subject.short}
          </div>
          <h2 className="font-display mt-0.5 text-xl font-extrabold tracking-tight text-slate-900">
            All {form} Chapters — Formula &amp; Revision Sheet
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-800">
              📚 {notes.length} Chapters
            </span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
              📖 Live KSSM Reference
            </span>
          </div>
        </div>
      </div>

      {/* Live Search Box */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter chapters, keywords, or formulas (e.g. Newton, osmosis, perlembagaan)..."
          className="w-full rounded-2xl border border-slate-300 bg-white py-3 pr-4 pl-10 text-sm font-medium text-slate-900 shadow-2xs placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm font-semibold text-slate-500">
          No revision notes matched &ldquo;{query}&rdquo;. Try a shorter keyword.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n, idx) => {
            const expanded = Boolean(query.trim()) || openIdx === idx;
            return (
              <div
                key={n.chapter}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(expanded && !query.trim() ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50 cursor-pointer"
                >
                  <span className="text-sm font-bold text-slate-900">📖 {n.chapter}</span>
                  {expanded ? (
                    <ChevronUp className="h-4 w-4 flex-none text-slate-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 flex-none text-slate-500" />
                  )}
                </button>
                {expanded && (
                  <div className="space-y-3 border-t border-slate-100 p-4">
                    <NoteCard note={n} accent={subject.accent} />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onPractiseChapter(n.chapter)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 cursor-pointer"
                      >
                        <Target className="h-3.5 w-3.5" /> Practise 5 MCQs on this chapter
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadMd(n)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" /> Download (.md)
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
  );
}
