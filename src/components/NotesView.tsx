"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Play,
  Search,
} from "lucide-react";
import { formatNoteMarkdown } from "@/lib/data";
import { SubjectIcon } from "@/lib/subjectIcons";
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
      <div className="rounded-2xl border-2 border-slate-200 bg-white p-8 text-center text-sm font-semibold text-slate-500">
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
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0]"
          style={{ borderTopWidth: 4, borderTopColor: subject.accent }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span
              className="hidden h-11 w-11 flex-none place-items-center rounded-xl border sm:grid"
              style={{
                backgroundColor: subject.tint,
                borderColor: `${subject.accent}35`,
                color: subject.accent,
              }}
            >
              <SubjectIcon slug={subject.slug} className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold" style={{ color: subject.accent }}>
                {subject.short} · {form}
              </div>
              <h2 className="font-display mt-0.5 text-xl font-extrabold text-slate-900">
                {n.chapter}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => downloadMd(n)}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 cursor-pointer"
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
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" /> Previous chapter
          </button>
          <button
            type="button"
            onClick={() => onPractiseChapter(n.chapter)}
            className="font-display inline-flex items-center justify-center gap-1.5 rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-500 active:translate-y-[1px] cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-white" /> Practise 5 MCQs
          </button>
          <button
            type="button"
            disabled={curIdx < 0 || curIdx >= allChs.length - 1}
            onClick={() =>
              curIdx >= 0 && curIdx < allChs.length - 1 && onSelectChapter(allChs[curIdx + 1])
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 disabled:opacity-40 cursor-pointer"
          >
            Next chapter <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-rise">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className="grid h-9 w-9 place-items-center rounded-xl border"
            style={{
              backgroundColor: subject.tint,
              borderColor: `${subject.accent}35`,
              color: subject.accent,
            }}
          >
            <SubjectIcon slug={subject.slug} className="h-4.5 w-4.5" />
          </span>
          <div>
            <h1 className="font-display text-lg font-extrabold text-slate-900">
              {subject.short} · {form} Notes
            </h1>
            <p className="text-xs font-semibold text-slate-500">{notes.length} chapters</p>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search chapters, formulas, or keywords..."
          className="w-full rounded-xl border-2 border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-6 text-center text-sm font-semibold text-slate-500">
          No notes matched &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n, idx) => {
            const expanded = Boolean(query.trim()) || openIdx === idx;
            return (
              <div
                key={n.chapter}
                className="overflow-hidden rounded-2xl border-2 border-slate-200/90 bg-white shadow-[0_2px_0_#e2e8f0]"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(expanded && !query.trim() ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 cursor-pointer"
                >
                  <span className="font-display text-sm font-bold text-slate-900">{n.chapter}</span>
                  {expanded ? (
                    <ChevronUp className="h-4 w-4 flex-none text-blue-600" />
                  ) : (
                    <ChevronDown className="h-4 w-4 flex-none text-slate-400" />
                  )}
                </button>
                {expanded && (
                  <div className="space-y-3 border-t border-slate-100 p-4">
                    <NoteCard note={n} accent={subject.accent} />
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onPractiseChapter(n.chapter)}
                        className="font-display inline-flex items-center gap-1.5 rounded-xl border-b-2 border-blue-800 bg-blue-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-500 cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-white" /> Practise 5 MCQs
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadMd(n)}
                        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-blue-300 cursor-pointer"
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
