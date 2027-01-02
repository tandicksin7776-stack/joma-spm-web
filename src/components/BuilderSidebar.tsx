"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, FileText, Loader2, Sparkles, Upload, X } from "lucide-react";
import { parseTextbookPdf } from "@/lib/pdf";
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
    <aside className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="mb-3.5 text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
        {isNotesTab ? "Filter Notes" : "Practice Setup"}
      </div>

      <div className="space-y-3.5">
        {/* Subject */}
        <div>
          <label htmlFor="builder-subject" className="mb-1 block text-xs font-medium text-stone-600">
            Subject
          </label>
          <select
            id="builder-subject"
            aria-label="Subject"
            value={subject.slug}
            onChange={(e) => onSubjectChange(e.target.value)}
            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-stone-900 outline-none transition hover:border-stone-300 focus:border-stone-900"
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
          <div className="mb-1 text-xs font-medium text-stone-600">Form</div>
          <div className="flex flex-wrap gap-1.5">
            {subject.forms.map((f) => {
              const active = f === form;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => onFormChange(f)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "border-stone-900 bg-stone-900 text-white"
                      : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900"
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
          <label htmlFor="builder-chapter" className="mb-1 block text-xs font-medium text-stone-600">
            Chapter
          </label>
          <select
            id="builder-chapter"
            aria-label="Chapter"
            value={chapter}
            onChange={(e) => onChapterChange(e.target.value)}
            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none transition hover:border-stone-300 focus:border-stone-900"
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
              className="flex w-full items-center justify-center rounded-lg bg-stone-900 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
            >
              Practise {count} MCQs
            </button>
          </div>
        ) : (
          <>
            {/* Question Format */}
            <div>
              <div className="mb-1 text-xs font-medium text-stone-600">Question type</div>
              <div className="grid grid-cols-2 rounded-lg border border-stone-200 bg-stone-50 p-0.5">
                <button
                  type="button"
                  onClick={() => onModeChange("mcq")}
                  className={`rounded-md py-1.5 text-xs font-semibold transition cursor-pointer ${
                    mode === "mcq"
                      ? "bg-white text-stone-900 shadow-2xs"
                      : "text-stone-500 hover:text-stone-800"
                  }`}
                >
                  Objective
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange("subjective")}
                  className={`rounded-md py-1.5 text-xs font-semibold transition cursor-pointer ${
                    mode === "subjective"
                      ? "bg-white text-stone-900 shadow-2xs"
                      : "text-stone-500 hover:text-stone-800"
                  }`}
                >
                  Subjective
                </button>
              </div>
              {mode === "mcq" && subject.papers.objective === null && (
                <p className="mt-2 rounded-lg border border-stone-200 bg-[#FAF9F6] px-2.5 py-2 text-[11.5px] leading-relaxed text-stone-600">
                  SPM {subject.short} is written-only ({subject.papers.written}). MCQs below are
                  extra syllabus drill.
                </p>
              )}
            </div>

            {/* Count */}
            {mode === "mcq" && (
              <div>
                <div className="mb-1 text-xs font-medium text-stone-600">Questions</div>
                <div className="grid grid-cols-5 gap-1">
                  {COUNTS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onCountChange(c)}
                      className={`rounded-md border py-1.5 font-mono text-xs font-semibold transition cursor-pointer ${
                        count === c
                          ? "border-stone-900 bg-stone-900 text-white"
                          : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible More Options (Difficulty, DELIMa PDF, Subtopic) */}
            <div className="border-t border-stone-100 pt-2.5">
              <button
                type="button"
                onClick={() => setOptionsOpen((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-stone-500 hover:text-stone-900 cursor-pointer"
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
                    <div className="mb-1 text-xs font-medium text-stone-600">Difficulty</div>
                    <div className="grid grid-cols-4 gap-1">
                      {DIFFICULTIES.map((d) => (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => onDifficultyChange(d.value)}
                          className={`rounded-md border py-1 text-[11px] font-semibold transition cursor-pointer ${
                            difficulty === d.value
                              ? "border-stone-900 bg-stone-900 text-white"
                              : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300"
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 text-xs font-medium text-stone-600">Source</div>
                    <div className="grid grid-cols-2 rounded-lg border border-stone-200 bg-stone-50 p-0.5">
                      <button
                        type="button"
                        onClick={() => onSourceChange("syllabus")}
                        className={`rounded-md py-1 text-[11px] font-semibold transition cursor-pointer ${
                          source === "syllabus"
                            ? "bg-white text-stone-900 shadow-2xs"
                            : "text-stone-500"
                        }`}
                      >
                        KSSM Bank
                      </button>
                      <button
                        type="button"
                        onClick={() => onSourceChange("textbook")}
                        className={`rounded-md py-1 text-[11px] font-semibold transition cursor-pointer ${
                          source === "textbook"
                            ? "bg-white text-stone-900 shadow-2xs"
                            : "text-stone-500"
                        }`}
                      >
                        Textbook PDF
                      </button>
                    </div>
                  </div>

                  {source === "textbook" && (
                    <div className="space-y-2 rounded-lg border border-dashed border-stone-300 bg-[#FAF9F6] p-2.5">
                      {!pdfMeta ? (
                        <label className="flex cursor-pointer flex-col items-center gap-1 py-1.5 text-center">
                          {pdfReading ? (
                            <Loader2 className="h-4 w-4 animate-spin text-stone-600" />
                          ) : (
                            <Upload className="h-4 w-4 text-stone-500" />
                          )}
                          <span className="text-xs font-medium text-stone-700">
                            {pdfReading ? "Reading PDF..." : "Upload DELIMa PDF"}
                          </span>
                          <span className="text-[10.5px] text-stone-400">
                            Processed locally in browser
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
                          <div className="flex items-center justify-between gap-2 rounded-md border border-stone-200 bg-white px-2.5 py-1.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <FileText className="h-3.5 w-3.5 flex-none text-teal-700" />
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-stone-800">
                                  {pdfMeta.name}
                                </div>
                                <div className="text-[10px] text-stone-400">
                                  {pdfMeta.numPages} pages
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onPdfLoaded(null, null, 1, 10)}
                              aria-label="Remove PDF"
                              className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {pdfMeta.sections.length > 0 && (
                            <select
                              aria-label="Chapter in PDF"
                              value={selectedSection}
                              onChange={(e) => handleSectionChange(Number(e.target.value))}
                              className="w-full rounded-md border border-stone-200 bg-white px-2 py-1 text-xs text-stone-800"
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
                              <label className="text-[10px] font-medium text-stone-500">From</label>
                              <input
                                type="number"
                                min={1}
                                max={pdfMeta.numPages}
                                value={pageFrom}
                                onChange={(e) =>
                                  onPageRangeChange(Math.max(1, Number(e.target.value) || 1), pageTo)
                                }
                                className="mt-0.5 w-full rounded-md border border-stone-200 bg-white px-2 py-1 text-xs font-semibold text-stone-900"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-medium text-stone-500">To</label>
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
                                className="mt-0.5 w-full rounded-md border border-stone-200 bg-white px-2 py-1 text-xs font-semibold text-stone-900"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                      {pdfError && <p className="text-xs font-medium text-rose-600">{pdfError}</p>}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="builder-subtopic"
                      className="mb-1 block text-xs font-medium text-stone-600"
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
                      className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 outline-none focus:border-stone-900"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={loading || generatingAi}
                onClick={onGenerate}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "mcq"
                  ? `Load ${count} question${count > 1 ? "s" : ""}`
                  : "Load subjective question"}
              </button>

              {mode === "mcq" && (
                <button
                  type="button"
                  disabled={loading || generatingAi}
                  onClick={onGenerateAi}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
                >
                  {generatingAi ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-teal-700" />
                  )}
                  {generatingAi ? "Generating 5 questions..." : "Generate 5 fresh AI MCQs"}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
