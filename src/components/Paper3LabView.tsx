"use client";

import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  MessageSquare,
  Play,
  Search,
} from "lucide-react";
import {
  LAB_SUBJECT_META,
  PAPER3_LABS,
  type LabSubjectSlug,
  type Paper3Lab,
} from "@/data/paper3Labs";
import { SubjectIcon } from "@/lib/subjectIcons";
import type { PinnedQuestionContext } from "./GeminiChatSidebar";

interface Paper3LabViewProps {
  activeLab: Paper3Lab;
  revisedIds: Record<string, boolean>;
  onSelectLab: (lab: Paper3Lab) => void;
  onToggleRevised: (labId: string) => void;
  onAskChatbot: (q: PinnedQuestionContext) => void;
}

const SUBJECT_TABS: Array<{ slug: "all" | LabSubjectSlug; label: string; code?: string }> = [
  { slug: "all", label: "All 4 Sciences" },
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
      {/* Header & Filters */}
      <div className="rounded-2xl border-2 border-slate-200/90 bg-white p-5 shadow-[0_3px_0_#e2e8f0]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-teal-50 text-teal-600 ring-1 ring-teal-200">
              <FlaskConical className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-extrabold text-slate-900">
                Paper 3 Lab Video Studio
              </h1>
              <p className="text-xs font-medium text-slate-500">
                Ujian Amali Sains experiments with variables, apparatus, procedures &amp; precautions.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-mono text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {totalRevised}/{PAPER3_LABS.length} revised
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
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
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "border-blue-700 bg-blue-600 text-white shadow-[0_2px_0_#1d4ed8]"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:text-blue-700"
                  }`}
                >
                  {t.slug !== "all" && <SubjectIcon slug={t.slug} className="h-3.5 w-3.5" />}
                  <span>{t.label}</span>
                  {t.code && (
                    <span
                      className={`font-mono text-[10px] ${active ? "text-blue-100" : "text-slate-400"}`}
                    >
                      {t.code}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5">
              {(["ALL", "Form 4", "Form 5"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormFilter(f)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                    formFilter === f ? "bg-white text-blue-700 shadow-2xs" : "text-slate-500"
                  }`}
                >
                  {f === "ALL" ? "All" : f}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lab..."
                className="w-44 rounded-xl border-2 border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:w-52"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Active Lab Player & Practical Sheet */}
      <section
        ref={playerRef}
        className="overflow-hidden rounded-2xl border-2 border-slate-200/90 bg-white shadow-[0_3px_0_#e2e8f0]"
        style={{ borderTopWidth: 4, borderTopColor: activeLab.accent }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
              <span
                className="font-mono rounded-md px-2 py-0.5 font-bold"
                style={{ backgroundColor: activeLab.tint, color: activeLab.accent }}
              >
                {activeLab.subjectName} {activeLab.paperCode}
              </span>
              <span>·</span>
              <span>{activeLab.form}</span>
              <span>·</span>
              <span>{activeLab.chapter}</span>
              <span>·</span>
              <span>{activeLab.duration}</span>
            </div>
            <h2 className="font-display mt-1.5 text-lg font-extrabold text-slate-900 sm:text-xl">
              {activeLab.title}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-400">
              {activeLab.channel} · {activeLab.languageTag}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleRevised(activeLab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                isCurrentRevised
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400 hover:bg-emerald-50"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isCurrentRevised ? "Revised (+15 XP)" : "Mark Revised"}
            </button>
            <button
              type="button"
              onClick={() => triggerLabAiPrompt(activeLab)}
              className="inline-flex items-center gap-1.5 rounded-xl border-b-2 border-teal-800 bg-teal-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-teal-500 cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" /> Ask AI
            </button>
            <a
              href={`https://www.youtube.com/watch?v=${activeLab.videoId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border-2 border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:border-blue-300 hover:text-blue-700"
            >
              YouTube <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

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

        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                Aim (Tujuan)
              </div>
              <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800">
                {activeLab.aim}
              </p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-blue-700 uppercase">
                Hypothesis (Hipotesis)
              </div>
              <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800">
                {activeLab.hypothesis}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border-2 border-blue-200/80 bg-blue-50/40 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-blue-700 uppercase">
                Manipulated (MV)
              </div>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-800">
                {activeLab.variables.mv}
              </p>
            </div>
            <div className="rounded-xl border-2 border-teal-200/80 bg-teal-50/40 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-teal-700 uppercase">
                Responding (RV)
              </div>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-800">
                {activeLab.variables.rv}
              </p>
            </div>
            <div className="rounded-xl border-2 border-emerald-200/80 bg-emerald-50/40 p-3.5">
              <div className="text-[11px] font-extrabold tracking-wider text-emerald-700 uppercase">
                Constant (CV)
              </div>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-800">
                {activeLab.variables.cv}
              </p>
            </div>
          </div>

          <div className="rounded-xl border-2 border-sky-200 border-l-4 border-l-sky-600 bg-sky-50/50 p-3.5">
            <div className="text-[11px] font-extrabold tracking-wider text-sky-800 uppercase">
              Formula, Graph &amp; Tabulation
            </div>
            <p className="font-mono mt-1 text-xs font-bold leading-relaxed text-slate-900">
              {activeLab.formulaOrGraph}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1.5fr]">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                Apparatus &amp; Materials
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-700">
                {activeLab.apparatus.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                Procedure
              </div>
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-700">
                {activeLab.procedureSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border-2 border-amber-200 bg-amber-50/60 p-4">
              <div className="text-[11px] font-extrabold tracking-wider text-amber-900 uppercase">
                Precautions
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs font-medium leading-relaxed text-amber-950">
                {activeLab.precautions.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-xl border-2 border-teal-200 bg-teal-50/40 p-4">
              <div>
                <div className="text-[11px] font-extrabold tracking-wider text-teal-800 uppercase">
                  Examiner Tip &amp; Viva Question
                </div>
                <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-700">
                  {activeLab.examinerTip}
                </p>
                <p className="mt-2.5 rounded-lg border border-teal-200 bg-white p-2.5 text-xs font-semibold leading-relaxed text-slate-900">
                  {activeLab.samplePaper3Question}
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerLabAiPrompt(activeLab)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-teal-300 bg-white px-3 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-50 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Discuss in AI Tutor
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Video Playlist Grid */}
      <section>
        <h3 className="font-display mb-3 text-base font-extrabold text-slate-900">
          All Experiments ({filteredLabs.length})
        </h3>

        {filteredLabs.length === 0 ? (
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-8 text-center text-xs font-semibold text-slate-500">
            No lab videos matched your filter.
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
                  className={`group flex flex-col overflow-hidden rounded-2xl border-2 bg-white text-left transition hover:-translate-y-0.5 cursor-pointer ${
                    selected
                      ? "border-blue-600 shadow-[0_3px_0_#2563eb]"
                      : "border-slate-200/90 shadow-[0_3px_0_#e2e8f0] hover:border-blue-300"
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://i.ytimg.com/vi/${lab.videoId}/hqdefault.jpg`}
                      alt={lab.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                    <span
                      className="font-mono absolute top-2 left-2 rounded-md px-2 py-0.5 text-[10px] font-bold text-white shadow-xs"
                      style={{ backgroundColor: meta.accent }}
                    >
                      {meta.short} {meta.paperCode}
                    </span>
                    {done && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        <CheckCircle2 className="h-3 w-3" /> Revised
                      </span>
                    )}
                    <span className="font-mono absolute right-2 bottom-2 rounded-md bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {lab.duration}
                    </span>
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-blue-700 shadow-xs">
                      <Play className="h-2.5 w-2.5 fill-blue-700" />
                      {selected ? "Playing" : "Watch"}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-400">
                        {lab.form} · {lab.chapter}
                      </div>
                      <div className="font-display mt-1 line-clamp-2 text-sm font-extrabold leading-snug text-slate-900 group-hover:text-blue-700">
                        {lab.title}
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-400">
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
