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
        <strong className="font-semibold text-stone-900">{point.slice(0, colonIdx).trim()}:</strong>{" "}
        <span>{point.slice(colonIdx + 1).trim()}</span>
      </>
    );
  }
  return point;
}

export function NoteCard({ note, accent = "#0f766e" }: NoteCardProps) {
  return (
    <div className="space-y-4 animate-rise">
      {note.summary && (
        <div
          className="rounded-xl border border-stone-200 bg-white px-5 py-4 text-[14.5px] leading-relaxed text-stone-700"
          style={{ borderLeftWidth: 3, borderLeftColor: accent }}
        >
          {note.summary}
        </div>
      )}

      {note.formulas_or_rules?.length > 0 && (
        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <h3 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
            Key Formulas &amp; Rules
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {note.formulas_or_rules.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="flex flex-col gap-1.5 rounded-lg border border-stone-200/80 bg-[#FAF9F6] p-3.5"
              >
                <div className="text-[11px] font-semibold text-stone-500">{f.name}</div>
                <div className="font-mono rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-[13.5px] font-semibold whitespace-pre-wrap break-words text-stone-900">
                  {f.expression}
                </div>
                {f.note && <p className="text-xs leading-relaxed text-stone-600">{f.note}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {note.key_points?.length > 0 && (
        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <h3 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
            Main Revision Points
          </h3>
          <ol className="mt-3 divide-y divide-stone-100">
            {note.key_points.map((pt, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 py-2.5 text-[14px] leading-relaxed text-stone-700 first:pt-0 last:pb-0"
              >
                <span className="font-mono mt-0.5 w-5 flex-none text-xs font-semibold text-stone-400">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span>{renderKeyPoint(pt)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {note.exam_tips?.length > 0 && (
        <section className="rounded-xl border border-amber-200/80 border-l-[3px] border-l-amber-500 bg-amber-50/50 p-4 text-stone-800">
          <h3 className="text-xs font-semibold tracking-wider text-amber-900 uppercase">
            Exam Tips &amp; Common Traps
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[13.5px] leading-relaxed text-stone-800">
            {note.exam_tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
