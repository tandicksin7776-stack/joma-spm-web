"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, Search } from "lucide-react";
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
      <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
        Loading notes for {subject.short} ({form})...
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
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-stone-200 bg-white p-5">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-stone-500">
              {subject.short} · {form}
            </div>
            <h2 className="font-display mt-0.5 text-xl font-bold text-stone-900">{n.chapter}</h2>
          </div>
          <button
            type="button"
            onClick={() => downloadMd(n)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-stone-900 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Export .md
          </button>
        </div>

        <NoteCard note={n} accent={subject.accent} />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            disabled={curIdx <= 0}
            onClick={() => curIdx > 0 && onSelectChapter(allChs[curIdx - 1])}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" /> Previous chapter
          </button>
          <button
            type="button"
            onClick={() => onPractiseChapter(n.chapter)}
            className="inline-flex items-center justify-center rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
          >
            Practise 5 MCQs
          </button>
          <button
            type="button"
            disabled={curIdx < 0 || curIdx >= allChs.length - 1}
            onClick={() =>
              curIdx >= 0 && curIdx < allChs.length - 1 && onSelectChapter(allChs[curIdx + 1])
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 disabled:opacity-40 cursor-pointer"
          >
            Next chapter <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-rise">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-lg font-bold text-stone-900">
            {subject.short} · {form} Notes
          </h1>
          <p className="text-xs text-stone-500">{notes.length} chapters</p>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search chapters, formulas, or keywords..."
          className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pr-4 pl-10 text-sm text-stone-900 placeholder:text-stone-400 outline-none focus:border-stone-900"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500">
          No notes matched &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((n, idx) => {
            const expanded = Boolean(query.trim()) || openIdx === idx;
            return (
              <div
                key={n.chapter}
                className="overflow-hidden rounded-xl border border-stone-200 bg-white"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(expanded && !query.trim() ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-stone-50 cursor-pointer"
                >
                  <span className="text-sm font-semibold text-stone-900">{n.chapter}</span>
                  {expanded ? (
                    <ChevronUp className="h-4 w-4 flex-none text-stone-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 flex-none text-stone-400" />
                  )}
                </button>
                {expanded && (
                  <div className="space-y-3 border-t border-stone-100 p-4">
                    <NoteCard note={n} accent={subject.accent} />
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onPractiseChapter(n.chapter)}
                        className="inline-flex items-center rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
                      >
                        Practise 5 MCQs
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadMd(n)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:border-stone-400 cursor-pointer"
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
  );
}
