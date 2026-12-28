"use client";

import type { ChapterNote } from "@/lib/types";

interface NoteCardProps {
  note: ChapterNote;
  accent?: string;
}

function renderKeyPoint(point: string) {
  const colonIdx = point.indexOf(":");
  if (colonIdx > 0 && colonIdx < 65) {
    return (
      <>
        <strong className="font-bold text-slate-900">{point.slice(0, colonIdx).trim()}:</strong>{" "}
        <span>{point.slice(colonIdx + 1).trim()}</span>
      </>
    );
  }
  return point;
}

export function NoteCard({ note, accent = "#4f46e5" }: NoteCardProps) {
  return (
    <div className="space-y-3 animate-rise">
      {note.summary && (
        <div
          className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-[15px] leading-relaxed text-slate-700 shadow-xs"
          style={{ borderLeftWidth: 4, borderLeftColor: accent }}
        >
          {note.summary}
        </div>
      )}

      {note.formulas_or_rules?.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="font-display mb-3 flex items-center gap-2 text-base font-extrabold text-slate-900">
            <span>📐</span> Key Formulas &amp; Essential Rules
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {note.formulas_or_rules.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <div className="text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
                  {f.name}
                </div>
                <div className="font-display rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-[15px] font-extrabold whitespace-pre-wrap break-words text-indigo-950">
                  {f.expression}
                </div>
                {f.note && <p className="text-[13px] leading-snug text-slate-600">{f.note}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {note.key_points?.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="font-display mb-3 flex items-center gap-2 text-base font-extrabold text-slate-900">
            <span>📌</span> Main Revision Points
          </h3>
          <ol className="space-y-2">
            {note.key_points.map((pt, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[14.5px] leading-relaxed text-slate-700"
              >
                <span className="mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-md border border-indigo-200 bg-indigo-50 text-xs font-extrabold text-indigo-700">
                  {idx + 1}
                </span>
                <span>{renderKeyPoint(pt)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {note.exam_tips?.length > 0 && (
        <div className="rounded-2xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50/90 p-5 text-amber-950">
          <h3 className="font-display mb-2 flex items-center gap-2 text-base font-extrabold text-amber-900">
            <span>💡</span> SPM Exam Tips &amp; Common Traps
          </h3>
          <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] font-medium leading-relaxed text-amber-950">
            {note.exam_tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
