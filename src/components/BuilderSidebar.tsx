"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, FileText, Loader2, Sparkles, Upload, X } from "lucide-react";
import { parseTextbookPdf } from "@/lib/pdf";
import type { Difficulty, LoadedPdf, NavTab, PracticeMode, SubjectMeta } from "@/lib/types";

const DIFFICULTIES: Array<{ value: Difficulty; label: string }> = [
  { value: "All", label: "✨ Mixed" },
  { value: "Easy", label: "🟢 Easy" },
  { value: "Medium", label: "🟡 Medium" },
  { value: "Hard", label: "🔴 Hard" },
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
  pdfFile: File | null;
  pdfMeta: LoadedPdf | null;
  pageFrom: number;
  pageTo: number;
  loading: boolean;
  generatingAi: boolean;
  onSubjectChange: (slug: string) => void;
  onFormChange: (form: string) => void;
  onChapterChange: (chapter: string) => void;
  onModeChange: (mode: PracticeMode) => void;
  onSwitchToNotes: () => void;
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
  pdfFile,
  pdfMeta,
  pageFrom,
  pageTo,
  loading,
  generatingAi,
  onSubjectChange,
  onFormChange,
  onChapterChange,
  onModeChange,
  onSwitchToNotes,
  onCountChange,
  onDifficultyChange,
  onSourceChange,
  onTopicChange,
  onPdfLoaded,
  onPageRangeChange,
  onGenerate,
  onGenerateAi,
}: BuilderSidebarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [pdfReading, setPdfReading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState(0);

  const chapters = subject.chapters[form] || [];
  const chCount = chapters.length;
  const langShort = subject.language === "Bahasa Melayu" ? "BM" : "EN";
  const availLabel = chapter ? "10 MCQs · 1 Essay" : `${chCount * 10} MCQs`;
  const isNotesTab = activeTab === "notes";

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
    <aside className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900">
        🛠️ Build your practice
      </h2>
      <p className="mt-0.5 text-sm text-slate-500">
        Pick a subject, chapter, and level — questions load instantaneously.
      </p>

      {/* Step 1: Subject & Chapter */}
      <div className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-900">
        <span className="grid h-6 w-6 place-items-center rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-extrabold text-indigo-600">
          1
        </span>
        Subject and chapter
      </div>

      <div className="mt-2.5 space-y-2.5">
        <select
          aria-label="Subject"
          value={subject.slug}
          onChange={(e) => onSubjectChange(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 shadow-2xs outline-none transition hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        >
          {subjects.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.icon}  {s.name}
            </option>
          ))}
        </select>

        {/* Form pills */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Form</label>
          <div className="flex flex-wrap gap-1.5">
            {subject.forms.map((f) => {
              const active = f === form;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => onFormChange(f)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                      : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chapter dropdown */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Chapter</label>
          <select
            aria-label="Chapter"
            value={chapter}
            onChange={(e) => onChapterChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-2xs outline-none transition hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          >
            <option value="">Any chapter (mixed)</option>
            {chapters.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>
        </div>

        {/* Soft-tinted Subject Summary Chip */}
        <div
          className="flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5"
          style={{
            backgroundColor: subject.tint,
            borderColor: `${subject.accent}44`,
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="grid h-9 w-9 flex-none place-items-center rounded-xl border bg-white text-lg shadow-2xs"
              style={{ borderColor: `${subject.accent}33` }}
            >
              {subject.icon}
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold text-slate-900">{subject.short}</div>
              <div className="text-xs font-semibold text-slate-600">
                {form} · {chCount} chapters · {langShort}
              </div>
            </div>
          </div>
          <span
            className="flex-none rounded-full border bg-white px-2.5 py-1 text-[11px] font-bold whitespace-nowrap"
            style={{ color: subject.accent, borderColor: `${subject.accent}44` }}
          >
            {availLabel}
          </span>
        </div>
      </div>

      {/* Step 2: Mode */}
      <div className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-900">
        <span className="grid h-6 w-6 place-items-center rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-extrabold text-indigo-600">
          2
        </span>
        Mode
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => onModeChange("mcq")}
          className={`rounded-xl border px-2 py-2 text-xs font-bold transition cursor-pointer ${
            !isNotesTab && mode === "mcq"
              ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
              : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
          }`}
        >
          🎯 Objective
        </button>
        <button
          type="button"
          onClick={() => onModeChange("subjective")}
          className={`rounded-xl border px-2 py-2 text-xs font-bold transition cursor-pointer ${
            !isNotesTab && mode === "subjective"
              ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
              : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
          }`}
        >
          ✍️ Subjective
        </button>
        <button
          type="button"
          onClick={onSwitchToNotes}
          className={`rounded-xl border px-2 py-2 text-xs font-bold transition cursor-pointer ${
            isNotesTab
              ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
              : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
          }`}
        >
          📖 Notes
        </button>
      </div>

      {isNotesTab ? (
        <div className="mt-3 space-y-3">
          <p className="text-xs leading-relaxed text-slate-600">
            📖 Revision notes update live on the right as you switch Subject, Form, or Chapter — with
            formulas, main points, exam tips, and Markdown download.
          </p>
          <button
            type="button"
            onClick={() => {
              onModeChange("mcq");
              onGenerate();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition hover:-translate-y-0.5 hover:brightness-105 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            Practise {count} MCQs on this topic
          </button>
        </div>
      ) : (
        <>
          {mode === "mcq" && subject.papers.objective === null && (
            <p className="mt-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-relaxed text-sky-900">
              ℹ️ SPM {subject.short} has no objective paper. These MCQs are extra revision on the
              same syllabus. Choose ✍️ Subjective for {subject.papers.written}-style practice.
            </p>
          )}

          {mode === "mcq" && (
            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                How many questions?
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {COUNTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onCountChange(c)}
                    className={`rounded-lg border py-1.5 text-xs font-bold transition cursor-pointer ${
                      count === c
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                        : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-3">
            <label className="mb-1 block text-xs font-semibold text-slate-600">Difficulty</label>
            <div className="grid grid-cols-2 gap-1.5">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => onDifficultyChange(d.value)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    difficulty === d.value
                      ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                      : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Syllabus vs DELIMa PDF */}
          <div className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="grid h-6 w-6 place-items-center rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-extrabold text-indigo-600">
              3
            </span>
            Questions based on
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onSourceChange("syllabus")}
              className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                source === "syllabus"
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                  : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
              }`}
            >
              🎓 KSSM Syllabus
            </button>
            <button
              type="button"
              onClick={() => onSourceChange("textbook")}
              className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                source === "textbook"
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                  : "border-slate-300 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
              }`}
            >
              📖 DELIMa PDF
            </button>
          </div>

          {source === "textbook" && (
            <div className="mt-2.5 space-y-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3">
              {!pdfMeta ? (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 py-2 text-center">
                  {pdfReading ? (
                    <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                  ) : (
                    <Upload className="h-5 w-5 text-indigo-600" />
                  )}
                  <span className="text-xs font-bold text-slate-800">
                    {pdfReading ? "Reading PDF bookmarks..." : "Select KSSM textbook PDF"}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    100% private — stays in your browser memory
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
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-white px-2.5 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 flex-none text-indigo-600" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">
                          {pdfMeta.name}
                        </div>
                        <div className="text-[11px] text-slate-500">{pdfMeta.numPages} pages</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPdfLoaded(null, null, 1, 10)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      aria-label="Remove PDF"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {pdfMeta.sections.length > 0 && (
                    <select
                      aria-label="Chapter in PDF"
                      value={selectedSection}
                      onChange={(e) => handleSectionChange(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                    >
                      <option value={0}>Choose pages myself</option>
                      {pdfMeta.sections.map((sec, i) => (
                        <option key={i} value={i + 1}>
                          {sec.title} (p. {sec.start}–{sec.end})
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">From page</label>
                      <input
                        type="number"
                        min={1}
                        max={pdfMeta.numPages}
                        value={pageFrom}
                        onChange={(e) =>
                          onPageRangeChange(Math.max(1, Number(e.target.value) || 1), pageTo)
                        }
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">To page</label>
                      <input
                        type="number"
                        min={1}
                        max={pdfMeta.numPages}
                        value={pageTo}
                        onChange={(e) =>
                          onPageRangeChange(
                            pageFrom,
                            Math.min(pdfMeta.numPages, Math.max(1, Number(e.target.value) || 1))
                          )
                        }
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              )}
              {pdfError && <p className="text-xs font-semibold text-rose-600">{pdfError}</p>}
              {!pdfFile && !pdfMeta && (
                <p className="text-[11px] text-slate-500">
                  <BookOpen className="mr-1 inline h-3.5 w-3.5 text-indigo-500" />
                  Questions will be matched to your chosen pages and display exact page citations.
                </p>
              )}
            </div>
          )}

          {/* Optional subtopic filter */}
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <span>⚙️ Focus on a subtopic (optional)</span>
              {moreOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {moreOpen && (
              <div className="px-3 pb-3">
                <input
                  type="text"
                  maxLength={150}
                  value={topic}
                  onChange={(e) => onTopicChange(e.target.value)}
                  placeholder="e.g. Newton's Second Law, Rumusan, Malayan Union"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={loading || generatingAi}
            onClick={onGenerate}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition hover:-translate-y-0.5 hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {mode === "mcq"
              ? `Load ${count} question${count > 1 ? "s" : ""}`
              : "Load a subjective question"}
          </button>

          {mode === "mcq" && (
            <button
              type="button"
              disabled={loading || generatingAi}
              onClick={onGenerateAi}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2.5 text-xs font-bold text-violet-800 transition hover:border-violet-400 hover:bg-violet-100 disabled:opacity-60 cursor-pointer"
            >
              {generatingAi ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {generatingAi ? "Gemini generating 5 fresh MCQs..." : "✨ Generate 5 Fresh Gemini AI MCQs"}
            </button>
          )}

          <p className="mt-2 text-center text-[11px] font-medium text-slate-500">
            ⚡ Instant · {subject.language} · Local Bank + Gemini AI
          </p>
        </>
      )}
    </aside>
  );
}
