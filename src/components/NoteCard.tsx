"use client";

import type { ChapterNote } from "@/lib/types";

interface NoteCardProps {
  note: ChapterNote;
}

function renderKeyPoint(point: string) {
  const colonIdx = point.indexOf(":");
  if (colonIdx > 0 && colonIdx < 65) {
    return (
      <>
        <strong className="font-semibold text-slate-900">{point.slice(0, colonIdx).trim()}:</strong>{" "}
        <span>{point.slice(colonIdx + 1).trim()}</span>
      </>
    );
  }
  return point;
}

/** Strict Minimalist Study Notes Card — zero distractions, textbook-grade typography */
export function NoteCard({ note }: NoteCardProps) {
  return (
    <div className="space-y-4">
      {note.summary && (
        <div className="rounded-xl border border-slate-200 border-l-[3px] border-l-slate-900 bg-white px-5 py-4 text-[15px] leading-[1.7] text-slate-700">
          {note.summary}
        </div>
      )}

      {note.formulas_or_rules?.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Key Formulas &amp; Rules
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {note.formulas_or_rules.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="flex flex-col gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5"
              >
                <div className="text-[11px] font-semibold text-slate-500">{f.name}</div>
                <div className="font-mono rounded border border-slate-200 bg-white px-3 py-1.5 text-[13.5px] font-semibold whitespace-pre-wrap break-words text-slate-900">
                  {f.expression}
                </div>
                {f.note && <p className="text-xs leading-relaxed text-slate-600">{f.note}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {note.key_points?.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Main Revision Points
          </h3>
          <ol className="mt-3 divide-y divide-slate-100">
            {note.key_points.map((pt, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 py-2.5 text-[14.5px] leading-[1.7] text-slate-700 first:pt-0 last:pb-0"
              >
                <span className="font-mono mt-0.5 w-5 flex-none text-xs font-semibold text-slate-400">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span>{renderKeyPoint(pt)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {note.exam_tips?.length > 0 && (
        <section className="rounded-xl border border-slate-200 border-l-[3px] border-l-amber-500 bg-slate-50/70 p-4">
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            SPM Exam Tips
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[14px] leading-relaxed text-slate-700">
            {note.exam_tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
