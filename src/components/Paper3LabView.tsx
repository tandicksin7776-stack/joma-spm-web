"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Lightbulb,
  MessageSquare,
  Play,
  Search,
  Sparkles,
} from "lucide-react";
import {
  LAB_SUBJECT_META,
  PAPER3_LABS,
  type LabSubjectSlug,
  type Paper3Lab,
} from "@/data/paper3Labs";
import type { PinnedQuestionContext } from "./GeminiChatSidebar";

interface Paper3LabViewProps {
  activeLab: Paper3Lab;
  revisedIds: Record<string, boolean>;
  onSelectLab: (lab: Paper3Lab) => void;
  onToggleRevised: (labId: string) => void;
  onAskChatbot: (q: PinnedQuestionContext) => void;
}

const SUBJECT_TABS: Array<{ slug: "all" | LabSubjectSlug; label: string; badge?: string }> = [
  { slug: "all", label: "All 4 Sciences" },
  { slug: "physics", label: "⚛️ Physics", badge: "4531/3" },
  { slug: "chemistry", label: "🧪 Chemistry", badge: "4541/3" },
  { slug: "biology", label: "🧬 Biology", badge: "4551/3" },
  { slug: "science", label: "🔬 Science", badge: "1511" },
];

export function Paper3LabView({
  activeLab,
  revisedIds,
  onSelectLab,
  onToggleRevised,
  onAskChatbot,
}: Paper3LabViewProps) {
  const [subjectFilter, setSubjectFilter] = useState<"all" | LabSubjectSlug>("all");
  const [formFilter, setFormFilter] = useState<"ALL" | "Form 4" | "Form 5">("ALL");
  const [search, setSearch] = useState("");
  const playerRef = useRef<HTMLDivElement | null>(null);

  const filteredLabs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PAPER3_LABS.filter((lab) => {
      if (subjectFilter !== "all" && lab.subjectSlug !== subjectFilter) return false;
      if (formFilter !== "ALL" && lab.form !== formFilter) return false;
      if (!q) return true;
      const hay = [
        lab.title,
        lab.videoTitle,
        lab.subjectName,
        lab.chapter,
        lab.channel,
        lab.aim,
        lab.variables.mv,
        lab.variables.rv,
        lab.variables.cv,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [subjectFilter, formFilter, search]);

  const totalRevised = useMemo(
    () => PAPER3_LABS.filter((l) => Boolean(revisedIds[l.id])).length,
    [revisedIds]
  );

  const isCurrentRevised = Boolean(revisedIds[activeLab.id]);

  function handlePickLab(lab: Paper3Lab) {
    onSelectLab(lab);
    playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function triggerLabAiPrompt(lab: Paper3Lab, customPrefix?: string) {
    onAskChatbot({
      label: `${lab.paperCode} Lab`,
      kind: "subjective",
      question:
        (customPrefix ? `${customPrefix}\n` : "") +
        `SPM ${lab.subjectName} (${lab.paperCode}, ${lab.form} ${lab.chapter}) — ${lab.title}\n` +
        `Aim: ${lab.aim}\n` +
        `MV: ${lab.variables.mv} | RV: ${lab.variables.rv} | CV: ${lab.variables.cv}\n` +
        `Sample Paper 3 Question: ${lab.samplePaper3Question}`,
      isAnswered: false,
    });
  }

  return (
    <div className="space-y-5 animate-rise">
      {/* Header & Filters */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-500 text-white shadow-md shadow-indigo-500/20">
              <FlaskConical className="h-6 w-6" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold tracking-wider text-indigo-600 uppercase">
                SPM KSSM · Ujian Amali Sains / Practical Revision
              </div>
              <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                Paper 3 Lab Video Studio
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>
              {totalRevised} / {PAPER3_LABS.length} Labs Revised
            </span>
          </div>
        </div>

        {/* Filter Row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SUBJECT_TABS.map((t) => {
              const active = subjectFilter === t.slug;
              const count =
                t.slug === "all"
                  ? PAPER3_LABS.length
                  : PAPER3_LABS.filter((l) => l.subjectSlug === t.slug).length;
              return (
                <button
                  key={t.slug}
                  type="button"
                  onClick={() => {
                    setSubjectFilter(t.slug);
                    if (t.slug !== "all" && activeLab.subjectSlug !== t.slug) {
                      const firstMatch = PAPER3_LABS.find((l) => l.subjectSlug === t.slug);
                      if (firstMatch) onSelectLab(firstMatch);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60"
                  }`}
                >
                  <span>{t.label}</span>
                  {t.badge && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                        active ? "bg-white/20 text-white" : "bg-white text-slate-500"
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                  <span className={`text-[10px] ${active ? "text-indigo-100" : "text-slate-400"}`}>
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              {(["ALL", "Form 4", "Form 5"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormFilter(f)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                    formFilter === f
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {f === "ALL" ? "All Forms" : f}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lab, variable…"
                className="w-48 rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none sm:w-56"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Featured Active Lab Player & Paper 3 Study Sheet */}
      <section
        ref={playerRef}
        className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
        style={{ borderTopWidth: 5, borderTopColor: activeLab.accent }}
      >
        {/* Top Metadata Bar */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold"
                style={{
                  backgroundColor: activeLab.tint,
                  borderColor: `${activeLab.accent}44`,
                  color: activeLab.accent,
                }}
              >
                {activeLab.icon} {activeLab.subjectName} · {activeLab.paperCode}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                {activeLab.form}
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                {activeLab.chapter}
              </span>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10.5px] font-bold text-indigo-700">
                🗣️ {activeLab.languageTag}
              </span>
            </div>
            <h3 className="font-display mt-2 text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
              {activeLab.title}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              YouTube: <strong className="text-slate-700">{activeLab.channel}</strong> ·{" "}
              {activeLab.duration} · &ldquo;{activeLab.videoTitle}&rdquo;
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleRevised(activeLab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition cursor-pointer ${
                isCurrentRevised
                  ? "border-emerald-500 bg-emerald-600 text-white shadow-xs"
                  : "border-slate-300 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isCurrentRevised ? "Revised ✓ (+15 XP)" : "Mark as Revised"}
            </button>
            <button
              type="button"
              onClick={() => triggerLabAiPrompt(activeLab)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2 text-xs font-extrabold text-white shadow-sm transition hover:brightness-105 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-200" />
              Ask Gemini AI About Lab
            </button>
            <a
              href={`https://www.youtube.com/watch?v=${activeLab.videoId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              YouTube <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Responsive 16:9 Embedded YouTube Video Player */}
        <div className="bg-slate-950">
          <div className="relative aspect-video w-full">
            <iframe
              key={activeLab.videoId}
              src={`https://www.youtube-nocookie.com/embed/${activeLab.videoId}?rel=0`}
              title={activeLab.videoTitle}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="absolute inset-0 h-full w-full border-0"
            />
          </div>
        </div>

        {/* Paper 3 Structured Practical Notes */}
        <div className="space-y-4 p-5">
          {/* Aim & Hypothesis */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                🎯 Aim (Tujuan)
              </div>
              <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800">
                {activeLab.aim}
              </p>
            </div>
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-indigo-700 uppercase">
                💡 Hypothesis (Hipotesis)
              </div>
              <p className="mt-1 text-sm font-medium leading-relaxed text-indigo-950">
                {activeLab.hypothesis}
              </p>
            </div>
          </div>

          {/* 3-Column Color-Coded Variables (MV / RV / CV) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-violet-800 uppercase">
                🟣 Manipulated Variable (MV)
              </div>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-violet-950">
                {activeLab.variables.mv}
              </p>
            </div>
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-sky-800 uppercase">
                🔵 Responding Variable (RV)
              </div>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-sky-950">
                {activeLab.variables.rv}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-emerald-800 uppercase">
                🟢 Constant Variable (CV)
              </div>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-emerald-950">
                {activeLab.variables.cv}
              </p>
            </div>
          </div>

          {/* Key Formula / Graph / Operational Rule */}
          <div className="rounded-2xl border border-sky-200 border-l-4 border-l-sky-600 bg-sky-50/50 p-4">
            <div className="text-[11px] font-extrabold tracking-wider text-sky-800 uppercase">
              📈 Key Formula, Graph &amp; Tabulation Rule
            </div>
            <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-900">
              {activeLab.formulaOrGraph}
            </p>
          </div>

          {/* Apparatus & Step-by-Step Procedure */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1.5fr]">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-slate-600 uppercase">
                <BookOpen className="h-3.5 w-3.5 text-indigo-600" /> Apparatus &amp; Materials
              </div>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
                {activeLab.apparatus.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-slate-600 uppercase">
                <FlaskConical className="h-3.5 w-3.5 text-teal-600" /> Key Lab Procedure
              </div>
              <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
                {activeLab.procedureSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </div>

          {/* Precautions & Examiner Tip */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-4">
              <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-amber-900 uppercase">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" /> Precautions (Langkah
                Berjaga-jaga)
              </div>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs font-medium leading-relaxed text-amber-950">
                {activeLab.precautions.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-white p-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-indigo-800 uppercase">
                  <Lightbulb className="h-3.5 w-3.5 text-indigo-600" /> Paper 3 Examiner Tip
                </div>
                <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-800">
                  {activeLab.examinerTip}
                </p>
                <div className="mt-3 rounded-xl border border-indigo-200 bg-white p-3">
                  <div className="text-[10.5px] font-extrabold tracking-wider text-indigo-700 uppercase">
                    ✍️ Practice Viva / Paper 3 Question
                  </div>
                  <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-900">
                    {activeLab.samplePaper3Question}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => triggerLabAiPrompt(activeLab)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-300 bg-white px-3 py-2 text-xs font-extrabold text-indigo-700 shadow-2xs transition hover:bg-indigo-50 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Discuss / Answer in Gemini Study Buddy
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Lab Video Playlist Grid */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold tracking-tight text-slate-900">
            🎬 All Practical Lab Videos ({filteredLabs.length})
          </h3>
          <span className="text-xs font-semibold text-slate-500">
            Click any experiment to load video &amp; Paper 3 notes above
          </span>
        </div>

        {filteredLabs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-semibold text-slate-500">
            No lab videos matched your filter. Try clearing the search box.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredLabs.map((lab) => {
              const selected = lab.id === activeLab.id;
              const done = Boolean(revisedIds[lab.id]);
              const meta = LAB_SUBJECT_META[lab.subjectSlug];
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => handlePickLab(lab)}
                  className={`group flex flex-col overflow-hidden rounded-2xl border bg-white text-left shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                    selected
                      ? "border-indigo-500 ring-2 ring-indigo-500/30"
                      : "border-slate-200 hover:border-indigo-300"
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://i.ytimg.com/vi/${lab.videoId}/hqdefault.jpg`}
                      alt={lab.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                    <div className="absolute top-2 left-2 flex items-center gap-1">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs"
                        style={{ backgroundColor: meta.accent }}
                      >
                        {meta.icon} {meta.short} · {meta.paperCode}
                      </span>
                    </div>
                    {done && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs">
                        <CheckCircle2 className="h-3 w-3" /> Revised
                      </span>
                    )}
                    <div className="absolute right-2 bottom-2 rounded-md bg-slate-950/85 px-1.5 py-0.5 text-[10.5px] font-extrabold text-white">
                      {lab.duration}
                    </div>
                    <div className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10.5px] font-extrabold text-indigo-700 shadow-xs">
                      <Play className="h-3 w-3 fill-indigo-700" />
                      {selected ? "Now Watching" : "Watch Lab"}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <div className="text-[10.5px] font-bold text-slate-500">
                        {lab.form} · {lab.chapter}
                      </div>
                      <div className="mt-1 line-clamp-2 text-sm font-extrabold leading-snug text-slate-900 group-hover:text-indigo-700">
                        {lab.title}
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] font-semibold text-slate-500">
                      <span className="truncate">{lab.channel}</span>
                      <span className="flex-none rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {lab.languageTag}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
