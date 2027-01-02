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

export function NoteCard({ note, accent = "#2563eb" }: NoteCardProps) {
  return (
    <div className="space-y-4 animate-rise">
      {note.summary && (
        <div
          className="rounded-2xl border-2 border-slate-200/90 bg-white px-5 py-4 text-[14.5px] font-medium leading-relaxed text-slate-700 shadow-[0_2px_0_#e2e8f0]"
          style={{ borderLeftWidth: 4, borderLeftColor: accent }}
        >
          {note.summary}
        </div>
      )}

      {note.formulas_or_rules?.length > 0 && (
        <section className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_2px_0_#e2e8f0]">
          <h3 className="font-display text-sm font-extrabold text-slate-900">
            Key Formulas &amp; Rules
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {note.formulas_or_rules.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="flex flex-col gap-1.5 rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5"
              >
                <div className="text-[11px] font-bold text-blue-700">{f.name}</div>
                <div className="font-mono rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-[13.5px] font-bold whitespace-pre-wrap break-words text-slate-900">
                  {f.expression}
                </div>
                {f.note && <p className="text-xs leading-relaxed text-slate-600">{f.note}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {note.key_points?.length > 0 && (
        <section className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_2px_0_#e2e8f0]">
          <h3 className="font-display text-sm font-extrabold text-slate-900">
            Main Revision Points
          </h3>
          <ol className="mt-3 space-y-2">
            {note.key_points.map((pt, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-[14px] leading-relaxed text-slate-700"
              >
                <span className="font-mono mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-md bg-blue-600 text-[11px] font-bold text-white">
                  {idx + 1}
                </span>
                <span>{renderKeyPoint(pt)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {note.exam_tips?.length > 0 && (
        <section className="rounded-2xl border-2 border-amber-200 border-l-4 border-l-amber-500 bg-amber-50/70 p-4 text-slate-800">
          <h3 className="font-display text-sm font-extrabold text-amber-900">
            Exam Tips &amp; Common Traps
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[13.5px] font-medium leading-relaxed text-amber-950">
            {note.exam_tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
