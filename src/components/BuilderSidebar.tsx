"use client";

import { useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { parseTextbookPdf } from "@/lib/pdf";
import { SubjectIcon } from "@/lib/subjectIcons";
import type { Difficulty, LoadedPdf, NavTab, PracticeMode, SubjectMeta } from "@/lib/types";

const DIFFICULTIES: Array<{ value: Difficulty; label: string }> = [
  { value: "All", label: "All" },
  { value: "Easy", label: "Easy" },
  { value: "Medium", label: "Medium" },
  { value: "Hard", label: "Hard" },
];
const COUNTS = [1, 3, 5, 10, 20];

interface BuilderSidebarProps {
  subjects: SubjectMeta[];
  activeTab: NavTab;
  subject: SubjectMeta;
  form: string;
  chapter: string;
  mode: PracticeMode;
  count: number;
  difficulty: Difficulty;
  source: "syllabus" | "textbook";
  topic: string;
  pdfMeta: LoadedPdf | null;
  pageFrom: number;
  pageTo: number;
  loading: boolean;
  generatingAi: boolean;
  onSubjectChange: (slug: string) => void;
  onFormChange: (form: string) => void;
  onChapterChange: (chapter: string) => void;
  onModeChange: (mode: PracticeMode) => void;
  onCountChange: (count: number) => void;
  onDifficultyChange: (diff: Difficulty) => void;
  onSourceChange: (src: "syllabus" | "textbook") => void;
  onTopicChange: (topic: string) => void;
  onPdfLoaded: (file: File | null, meta: LoadedPdf | null, from: number, to: number) => void;
  onPageRangeChange: (from: number, to: number) => void;
  onGenerate: () => void;
  onGenerateAi: () => void;
}

export function BuilderSidebar({
  subjects,
  activeTab,
  subject,
  form,
  chapter,
  mode,
  count,
  difficulty,
  source,
  topic,
  pdfMeta,
  pageFrom,
  pageTo,
  loading,
  generatingAi,
  onSubjectChange,
  onFormChange,
  onChapterChange,
  onModeChange,
  onCountChange,
  onDifficultyChange,
  onSourceChange,
  onTopicChange,
  onPdfLoaded,
  onPageRangeChange,
  onGenerate,
  onGenerateAi,
}: BuilderSidebarProps) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [pdfReading, setPdfReading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState(0);

  const chapters = subject.chapters[form] || [];
  const isNotesTab = activeTab === "notes";
  const hasAdvancedActive =
    difficulty !== "All" || source === "textbook" || Boolean(topic.trim());

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfError(null);
    setPdfReading(true);
    try {
      const meta = await parseTextbookPdf(file);
      setSelectedSection(0);
      onPdfLoaded(file, meta, 1, Math.min(meta.numPages, 10));
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Could not read that PDF file.");
    } finally {
      setPdfReading(false);
    }
  }

  function handleSectionChange(idx: number) {
    setSelectedSection(idx);
    if (pdfMeta && idx > 0) {
      const sec = pdfMeta.sections[idx - 1];
      if (sec) onPageRangeChange(sec.start, sec.end);
    }
  }

  return (
    <aside className="rounded-2xl border-2 border-slate-200/90 bg-white p-4 shadow-[0_3px_0_#e2e8f0]">
      {/* Active Subject Identity Header */}
      <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <span
          className="grid h-9 w-9 flex-none place-items-center rounded-xl border"
          style={{
            backgroundColor: subject.tint,
            borderColor: `${subject.accent}35`,
            color: subject.accent,
          }}
        >
          <SubjectIcon slug={subject.slug} className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0">
          <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            {isNotesTab ? "Revision Notes" : "Practice Builder"}
          </div>
          <div className="font-display truncate text-sm font-extrabold text-slate-900">
            {subject.short} · {form}
          </div>
        </div>
      </div>

      <div className="space-y-3.5">
        {/* Subject */}
        <div>
          <label htmlFor="builder-subject" className="mb-1 block text-xs font-bold text-slate-600">
            Subject
          </label>
          <select
            id="builder-subject"
            aria-label="Subject"
            value={subject.slug}
            onChange={(e) => onSubjectChange(e.target.value)}
            className="w-full rounded-xl border-2 border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:bg-white"
          >
            {subjects.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Form */}
        <div>
          <div className="mb-1 text-xs font-bold text-slate-600">Form</div>
          <div className="flex flex-wrap gap-1.5">
            {subject.forms.map((f) => {
              const active = f === form;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => onFormChange(f)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "border-blue-700 bg-blue-600 text-white shadow-[0_2px_0_#1d4ed8]"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chapter */}
        <div>
          <label htmlFor="builder-chapter" className="mb-1 block text-xs font-bold text-slate-600">
            Chapter
          </label>
          <select
            id="builder-chapter"
            aria-label="Chapter"
            value={chapter}
            onChange={(e) => onChapterChange(e.target.value)}
            className="w-full rounded-xl border-2 border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-800 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:bg-white"
          >
            <option value="">All chapters ({chapters.length})</option>
            {chapters.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>
        </div>

        {isNotesTab ? (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                onModeChange("mcq");
                onGenerate();
              }}
              className="font-display flex w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-500 active:translate-y-[1px] active:border-b-[1px] cursor-pointer"
            >
              Practise {count} MCQs <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            {/* Question Format */}
            <div>
              <div className="mb-1 text-xs font-bold text-slate-600">Question type</div>
              <div className="grid grid-cols-2 gap-1 rounded-xl border-2 border-slate-200 bg-slate-100/80 p-1">
                <button
                  type="button"
                  onClick={() => onModeChange("mcq")}
                  className={`rounded-lg py-1.5 text-xs font-bold transition cursor-pointer ${
                    mode === "mcq"
                      ? "bg-white text-blue-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Objective
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange("subjective")}
                  className={`rounded-lg py-1.5 text-xs font-bold transition cursor-pointer ${
                    mode === "subjective"
                      ? "bg-white text-blue-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Subjective
                </button>
              </div>
              {mode === "mcq" && subject.papers.objective === null && (
                <p className="mt-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11.5px] font-medium leading-relaxed text-sky-900">
                  SPM {subject.short} is written-only ({subject.papers.written}). MCQs are extra
                  syllabus drill.
                </p>
              )}
            </div>

            {/* Count */}
            {mode === "mcq" && (
              <div>
                <div className="mb-1 text-xs font-bold text-slate-600">Questions</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {COUNTS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onCountChange(c)}
                      className={`rounded-lg border py-1.5 font-mono text-xs font-bold transition cursor-pointer ${
                        count === c
                          ? "border-blue-700 bg-blue-600 text-white shadow-[0_2px_0_#1d4ed8]"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:text-blue-700"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible More Options */}
            <div className="border-t border-slate-100 pt-2.5">
              <button
                type="button"
                onClick={() => setOptionsOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-bold text-slate-500 hover:text-blue-700 cursor-pointer"
              >
                <span>
                  More options{hasAdvancedActive ? " · active" : ""}
                </span>
                {optionsOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {optionsOpen && (
                <div className="mt-3 space-y-3">
                  <div>
                    <div className="mb-1 text-xs font-bold text-slate-600">Difficulty</div>
                    <div className="grid grid-cols-4 gap-1">
                      {DIFFICULTIES.map((d) => (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => onDifficultyChange(d.value)}
                          className={`rounded-lg border py-1 text-[11px] font-bold transition cursor-pointer ${
                            difficulty === d.value
                              ? "border-blue-700 bg-blue-600 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300"
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 text-xs font-bold text-slate-600">Source</div>
                    <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
                      <button
                        type="button"
                        onClick={() => onSourceChange("syllabus")}
                        className={`rounded-md py-1 text-[11px] font-bold transition cursor-pointer ${
                          source === "syllabus"
                            ? "bg-white text-blue-700 shadow-2xs"
                            : "text-slate-500"
                        }`}
                      >
                        KSSM Bank
                      </button>
                      <button
                        type="button"
                        onClick={() => onSourceChange("textbook")}
                        className={`rounded-md py-1 text-[11px] font-bold transition cursor-pointer ${
                          source === "textbook"
                            ? "bg-white text-blue-700 shadow-2xs"
                            : "text-slate-500"
                        }`}
                      >
                        Textbook PDF
                      </button>
                    </div>
                  </div>

                  {source === "textbook" && (
                    <div className="space-y-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-2.5">
                      {!pdfMeta ? (
                        <label className="flex cursor-pointer flex-col items-center gap-1 py-1.5 text-center">
                          {pdfReading ? (
                            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                          ) : (
                            <Upload className="h-4 w-4 text-blue-600" />
                          )}
                          <span className="text-xs font-bold text-slate-700">
                            {pdfReading ? "Reading PDF..." : "Upload DELIMa PDF"}
                          </span>
                          <span className="text-[10.5px] text-slate-400">
                            Processed privately in browser
                          </span>
                          <input
                            type="file"
                            accept="application/pdf"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <FileText className="h-3.5 w-3.5 flex-none text-blue-600" />
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold text-slate-800">
                                  {pdfMeta.name}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {pdfMeta.numPages} pages
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onPdfLoaded(null, null, 1, 10)}
                              aria-label="Remove PDF"
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {pdfMeta.sections.length > 0 && (
                            <select
                              aria-label="Chapter in PDF"
                              value={selectedSection}
                              onChange={(e) => handleSectionChange(Number(e.target.value))}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
                            >
                              <option value={0}>Custom page range</option>
                              {pdfMeta.sections.map((sec, i) => (
                                <option key={i} value={i + 1}>
                                  {sec.title} (p. {sec.start}–{sec.end})
                                </option>
                              ))}
                            </select>
                          )}

                          <div className="grid grid-cols-2 gap-1.5">
                            <div>
                              <label className="text-[10px] font-bold text-slate-500">From</label>
                              <input
                                type="number"
                                min={1}
                                max={pdfMeta.numPages}
                                value={pageFrom}
                                onChange={(e) =>
                                  onPageRangeChange(Math.max(1, Number(e.target.value) || 1), pageTo)
                                }
                                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-900"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-500">To</label>
                              <input
                                type="number"
                                min={1}
                                max={pdfMeta.numPages}
                                value={pageTo}
                                onChange={(e) =>
                                  onPageRangeChange(
                                    pageFrom,
                                    Math.min(
                                      pdfMeta.numPages,
                                      Math.max(1, Number(e.target.value) || 1)
                                    )
                                  )
                                }
                                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-900"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                      {pdfError && <p className="text-xs font-semibold text-rose-600">{pdfError}</p>}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="builder-subtopic"
                      className="mb-1 block text-xs font-bold text-slate-600"
                    >
                      Subtopic keyword
                    </label>
                    <input
                      id="builder-subtopic"
                      type="text"
                      maxLength={150}
                      value={topic}
                      onChange={(e) => onTopicChange(e.target.value)}
                      placeholder="e.g. Newton's Law, Rumusan"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Tactile Primary & Secondary CTAs */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={loading || generatingAi}
                onClick={onGenerate}
                className="font-display flex w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-blue-800 bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-500 active:translate-y-[1px] active:border-b-[1px] disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>
                      {mode === "mcq"
                        ? `Start ${count} Question${count > 1 ? "s" : ""}`
                        : "Load Subjective Question"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              {mode === "mcq" && (
                <button
                  type="button"
                  disabled={loading || generatingAi}
                  onClick={onGenerateAi}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-teal-200 bg-teal-50/80 px-3 py-2 text-xs font-bold text-teal-800 transition hover:border-teal-300 hover:bg-teal-100/80 disabled:opacity-50 cursor-pointer"
                >
                  {generatingAi ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                  )}
                  {generatingAi ? "Generating 5 questions..." : "Generate 5 Fresh AI MCQs"}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
