"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, MessageSquare, Play, Search } from "lucide-react";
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

const SUBJECT_TABS: Array<{ slug: "all" | LabSubjectSlug; label: string; code?: string }> = [
  { slug: "all", label: "All" },
  { slug: "physics", label: "Physics", code: "4531/3" },
  { slug: "chemistry", label: "Chemistry", code: "4541/3" },
  { slug: "biology", label: "Biology", code: "4551/3" },
  { slug: "science", label: "Science", code: "1511" },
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

  function triggerLabAiPrompt(lab: Paper3Lab) {
    onAskChatbot({
      label: `${lab.paperCode} Lab`,
      kind: "subjective",
      question:
        `SPM ${lab.subjectName} (${lab.paperCode}, ${lab.form} ${lab.chapter}) — ${lab.title}\n` +
        `Aim: ${lab.aim}\n` +
        `MV: ${lab.variables.mv} | RV: ${lab.variables.rv} | CV: ${lab.variables.cv}\n` +
        `Sample Paper 3 Question: ${lab.samplePaper3Question}`,
      isAnswered: false,
    });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-rise">
      {/* Compact Header & Filter Strip */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="font-display text-lg font-bold text-stone-900">Paper 3 Lab Videos</h1>
            <p className="text-xs text-stone-500">
              Ujian Amali Sains experiments with variables, apparatus, procedures, and precautions.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-stone-500">
            {totalRevised} / {PAPER3_LABS.length} revised
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1">
            {SUBJECT_TABS.map((t) => {
              const active = subjectFilter === t.slug;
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
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    active
                      ? "border-stone-900 bg-stone-900 text-white"
                      : "border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900"
                  }`}
                >
                  <span>{t.label}</span>
                  {t.code && (
                    <span
                      className={`font-mono text-[10px] ${active ? "text-stone-300" : "text-stone-400"}`}
                    >
                      {t.code}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-stone-200 bg-white p-0.5">
              {(["ALL", "Form 4", "Form 5"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormFilter(f)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    formFilter === f
                      ? "bg-stone-100 font-semibold text-stone-900"
                      : "text-stone-500 hover:text-stone-800"
                  }`}
                >
                  {f === "ALL" ? "All" : f}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lab..."
                className="w-44 rounded-lg border border-stone-200 bg-white py-1.5 pr-3 pl-8 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:outline-none sm:w-52"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Active Lab Player & Practical Sheet */}
      <section
        ref={playerRef}
        className="overflow-hidden rounded-xl border border-stone-200 bg-white"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 p-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
              <span className="font-mono font-semibold text-stone-800">
                {activeLab.subjectName} {activeLab.paperCode}
              </span>
              <span>·</span>
              <span>{activeLab.form}</span>
              <span>·</span>
              <span>{activeLab.chapter}</span>
              <span>·</span>
              <span>{activeLab.duration}</span>
            </div>
            <h2 className="font-display mt-1 text-lg font-bold text-stone-900 sm:text-xl">
              {activeLab.title}
            </h2>
            <p className="mt-0.5 text-xs text-stone-400">
              {activeLab.channel} · {activeLab.languageTag}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleRevised(activeLab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                isCurrentRevised
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isCurrentRevised ? "Revised" : "Mark revised"}
            </button>
            <button
              type="button"
              onClick={() => triggerLabAiPrompt(activeLab)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" /> Ask AI
            </button>
            <a
              href={`https://www.youtube.com/watch?v=${activeLab.videoId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 transition hover:border-stone-400 hover:text-stone-900"
            >
              YouTube <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* 16:9 YouTube Player */}
        <div className="bg-stone-950">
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

        {/* Structured Practical Notes */}
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3.5">
              <div className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Aim (Tujuan)
              </div>
              <p className="mt-1 text-sm leading-relaxed text-stone-800">{activeLab.aim}</p>
            </div>
            <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3.5">
              <div className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Hypothesis (Hipotesis)
              </div>
              <p className="mt-1 text-sm leading-relaxed text-stone-800">{activeLab.hypothesis}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-stone-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold tracking-wider text-teal-700 uppercase">
                Manipulated (MV)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-700">{activeLab.variables.mv}</p>
            </div>
            <div className="rounded-lg border border-stone-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold tracking-wider text-sky-700 uppercase">
                Responding (RV)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-700">{activeLab.variables.rv}</p>
            </div>
            <div className="rounded-lg border border-stone-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase">
                Constant (CV)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-700">{activeLab.variables.cv}</p>
            </div>
          </div>

          <div className="rounded-lg border border-stone-200 border-l-[3px] border-l-teal-700 bg-[#FAF9F6] p-3.5">
            <div className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
              Formula, Graph &amp; Tabulation
            </div>
            <p className="font-mono mt-1 text-xs leading-relaxed text-stone-900">
              {activeLab.formulaOrGraph}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1.5fr]">
            <div className="rounded-lg border border-stone-200 bg-white p-4">
              <div className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Apparatus &amp; Materials
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-stone-700">
                {activeLab.apparatus.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-stone-200 bg-white p-4">
              <div className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Procedure
              </div>
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-stone-700">
                {activeLab.procedureSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-4">
              <div className="text-[11px] font-semibold tracking-wider text-amber-900 uppercase">
                Precautions
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-stone-800">
                {activeLab.precautions.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-lg border border-stone-200 bg-[#FAF9F6] p-4">
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                  Examiner Tip &amp; Viva Question
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-700">
                  {activeLab.examinerTip}
                </p>
                <p className="mt-2.5 rounded-md border border-stone-200 bg-white p-2.5 text-xs font-medium leading-relaxed text-stone-900">
                  {activeLab.samplePaper3Question}
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerLabAiPrompt(activeLab)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Discuss in AI Tutor
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Lab Video Grid */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
            All Experiments ({filteredLabs.length})
          </h3>
        </div>

        {filteredLabs.length === 0 ? (
          <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-xs text-stone-500">
            No lab videos matched your filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredLabs.map((lab) => {
              const selected = lab.id === activeLab.id;
              const done = Boolean(revisedIds[lab.id]);
              const meta = LAB_SUBJECT_META[lab.subjectSlug];
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => handlePickLab(lab)}
                  className={`group flex flex-col overflow-hidden rounded-xl border bg-white text-left transition cursor-pointer ${
                    selected
                      ? "border-stone-900 ring-1 ring-stone-900/10"
                      : "border-stone-200 hover:border-stone-400"
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-stone-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://i.ytimg.com/vi/${lab.videoId}/hqdefault.jpg`}
                      alt={lab.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-103"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-stone-950/65 via-transparent to-transparent" />
                    <span className="font-mono absolute top-2 left-2 rounded bg-stone-950/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {meta.short} {meta.paperCode}
                    </span>
                    {done && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        <CheckCircle2 className="h-3 w-3" /> Revised
                      </span>
                    )}
                    <span className="font-mono absolute right-2 bottom-2 rounded bg-stone-950/80 px-1.5 py-0.5 text-[10px] font-medium text-white">
                      {lab.duration}
                    </span>
                    {selected && (
                      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-900">
                        <Play className="h-2.5 w-2.5 fill-stone-900" /> Playing
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <div className="text-[11px] text-stone-400">
                        {lab.form} · {lab.chapter}
                      </div>
                      <div className="mt-1 line-clamp-2 text-[13.5px] font-semibold leading-snug text-stone-900">
                        {lab.title}
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-stone-400">
                      <span className="truncate">{lab.channel}</span>
                      <span className="flex-none">{lab.languageTag}</span>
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
