"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { OralGradeResult } from "@/app/api/oral-grade/route";
import { ORAL_PROMPTS, type OralPromptSet, type OralSubject } from "@/data/oralPrompts";
import type { PinnedQuestionContext } from "./GeminiChatSidebar";
import { ScoreRing } from "./ScoreRing";

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

interface OralTestViewProps {
  activePrompt: OralPromptSet;
  completedIds: Record<string, boolean>;
  onSelectPrompt: (prompt: OralPromptSet) => void;
  onCompleteOral: (promptId: string, score: number, maxMarks: number) => void;
  onAskChatbot: (q: PinnedQuestionContext) => void;
}

export function OralTestView({
  activePrompt,
  completedIds,
  onSelectPrompt,
  onCompleteOral,
  onAskChatbot,
}: OralTestViewProps) {
  const [subjectTab, setSubjectTab] = useState<OralSubject>(activePrompt.subject);
  const [transcript, setTranscript] = useState("");
  const [interimText, setInterimText] = useState("");
  const [recording, setRecording] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);

  const [prepRemaining, setPrepRemaining] = useState<number | null>(null);
  const [speakElapsed, setSpeakElapsed] = useState<number>(0);
  const [showPhrases, setShowPhrases] = useState<boolean>(false);
  const [speakingAudio, setSpeakingAudio] = useState<"prompt" | "model" | null>(null);

  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [result, setResult] = useState<OralGradeResult | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldKeepListeningRef = useRef<boolean>(false);

  const isBm = activePrompt.subject === "bm";
  const subjectPrompts = ORAL_PROMPTS.filter((p) => p.subject === subjectTab);
  const totalCompleted = ORAL_PROMPTS.filter((p) => Boolean(completedIds[p.id])).length;

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) setSpeechSupported(Boolean(getSpeechCtor()));
    });
    return () => {
      active = false;
      shouldKeepListeningRef.current = false;
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Prep countdown timer
  useEffect(() => {
    if (prepRemaining === null || prepRemaining <= 0) return;
    const id = setInterval(() => {
      setPrepRemaining((prev) => (prev !== null && prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [prepRemaining]);

  // Speaking elapsed timer while mic is live
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => {
      setSpeakElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [recording]);

  function stopAudioAndMic() {
    shouldKeepListeningRef.current = false;
    recognitionRef.current?.stop();
    setRecording(false);
    setInterimText("");
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingAudio(null);
  }

  function switchPrompt(next: OralPromptSet) {
    stopAudioAndMic();
    setSubjectTab(next.subject);
    onSelectPrompt(next);
    setTranscript("");
    setInterimText("");
    setPrepRemaining(null);
    setSpeakElapsed(0);
    setResult(null);
    setGradeError(null);
    setMicNote(null);
  }

  function switchSubject(subj: OralSubject) {
    setSubjectTab(subj);
    if (activePrompt.subject !== subj) {
      const first = ORAL_PROMPTS.find((p) => p.subject === subj);
      if (first) switchPrompt(first);
    }
  }

  function toggleRecording() {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setMicNote(
        isBm
          ? "Pelayar ini tidak menyokong mikrofon terus. Anda masih boleh menaip jawapan bertutur di bawah."
          : "Live mic speech recognition isn't supported in this browser — you can type your spoken response directly below."
      );
      return;
    }

    if (recording) {
      shouldKeepListeningRef.current = false;
      recognitionRef.current?.stop();
      setRecording(false);
      setInterimText("");
      return;
    }

    setMicNote(null);
    setGradeError(null);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeakingAudio(null);
    }
    setPrepRemaining(null);

    try {
      const rec = new Ctor();
      rec.lang = activePrompt.langCode;
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (ev) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
          const item = ev.results[i];
          const text = item[0]?.transcript || "";
          if (item.isFinal) finalChunk += `${text.trim()} `;
          else interimChunk += text;
        }
        if (finalChunk.trim()) {
          setTranscript((prev) => `${prev ? `${prev.trim()} ` : ""}${finalChunk.trim()}`);
        }
        setInterimText(interimChunk.trim());
      };
      rec.onerror = (ev) => {
        if (ev.error === "not-allowed") {
          setMicNote(
            isBm
              ? "Akses mikrofon disekat. Benarkan mikrofon di pelayar atau taip jawapan anda di bawah."
              : "Microphone permission was blocked. Allow mic access in your browser or type your response below."
          );
          shouldKeepListeningRef.current = false;
          setRecording(false);
        }
      };
      rec.onend = () => {
        if (shouldKeepListeningRef.current) {
          try {
            rec.start();
          } catch {
            shouldKeepListeningRef.current = false;
            setRecording(false);
          }
        } else {
          setRecording(false);
          setInterimText("");
        }
      };
      recognitionRef.current = rec;
      shouldKeepListeningRef.current = true;
      setRecording(true);
      rec.start();
    } catch {
      shouldKeepListeningRef.current = false;
      setRecording(false);
      setMicNote("Could not start microphone. You can still type your response below.");
    }
  }

  function speakText(kind: "prompt" | "model", text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (speakingAudio === kind) {
      synth.cancel();
      setSpeakingAudio(null);
      return;
    }
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 1500));
    utter.lang = activePrompt.langCode;
    utter.rate = isBm ? 0.98 : 0.96;
    utter.onend = () => setSpeakingAudio((cur) => (cur === kind ? null : cur));
    utter.onerror = () => setSpeakingAudio((cur) => (cur === kind ? null : cur));
    setSpeakingAudio(kind);
    synth.speak(utter);
  }

  async function handleSubmitOral() {
    const fullText = `${transcript} ${interimText}`.trim();
    if (!fullText) return;
    stopAudioAndMic();
    setTranscript(fullText);
    setGrading(true);
    setGradeError(null);
    try {
      const res = await fetch("/api/oral-grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: activePrompt.subject,
          paperCode: activePrompt.paperCode,
          partLabel: activePrompt.partLabel,
          maxMarks: activePrompt.maxMarks,
          title: activePrompt.title,
          stimulusPassage: activePrompt.stimulusPassage,
          cuePoints: activePrompt.cuePoints,
          mindMapNodes: activePrompt.mindMapNodes,
          questions: activePrompt.questions,
          transcript: fullText,
          durationSec: speakElapsed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not mark your oral response.");
      }
      const graded = data as OralGradeResult;
      setResult(graded);
      onCompleteOral(activePrompt.id, graded.totalScore, graded.maxMarks);
    } catch (err) {
      setGradeError(err instanceof Error ? err.message : "Could not mark your oral response.");
    } finally {
      setGrading(false);
    }
  }

  const combinedText = `${transcript} ${interimText}`.trim();
  const wordCount = combinedText ? combinedText.split(/\s+/).filter(Boolean).length : 0;
  const liveWpm = speakElapsed >= 5 && wordCount > 0 ? Math.round((wordCount / speakElapsed) * 60) : null;

  const promptReadAloudText = [
    activePrompt.title,
    activePrompt.stimulusPassage || "",
    activePrompt.cuePoints ? `Talk about: ${activePrompt.cuePoints.join(". ")}` : "",
    activePrompt.mindMapCenter ? `${activePrompt.mindMapCenter}.` : "",
    activePrompt.questions.join(" "),
  ]
    .filter(Boolean)
    .join(". ");

  return (
    <div className="space-y-5 animate-rise">
      {/* Header & Language Switcher */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-gradient-to-br from-rose-600 via-indigo-600 to-sky-600 text-white shadow-md shadow-indigo-500/20">
              <Mic className="h-6 w-6" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold tracking-wider text-indigo-600 uppercase">
                SPM KSSM · Ujian Bertutur &amp; Speaking Paper 3
              </div>
              <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                BM (1103/3) &amp; English (1119/3) Oral Test Studio
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800">
            <Award className="h-4 w-4 text-emerald-600" />
            <span>
              {totalCompleted} / {ORAL_PROMPTS.length} Oral Sets Practiced
            </span>
          </div>
        </div>

        {/* BM vs English Subject Switcher */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => switchSubject("bm")}
            className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
              subjectTab === "bm"
                ? "border-rose-500 bg-rose-50 text-rose-950 ring-2 ring-rose-500/20"
                : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-rose-300"
            }`}
          >
            <div>
              <div className="text-sm font-extrabold">🇲🇾 Bahasa Melayu · Ujian Bertutur</div>
              <div className="mt-0.5 text-xs font-medium text-slate-500">
                Kertas 1103/3 · Bahagian A (Individu 40m) &amp; Bahagian B (Kumpulan 30m)
              </div>
            </div>
            <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
              6 Sets
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchSubject("english")}
            className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
              subjectTab === "english"
                ? "border-sky-500 bg-sky-50 text-sky-950 ring-2 ring-sky-500/20"
                : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-sky-300"
            }`}
          >
            <div>
              <div className="text-sm font-extrabold">🇬🇧 English · Speaking Test (CEFR)</div>
              <div className="mt-0.5 text-xs font-medium text-slate-500">
                Paper 1119/3 · Part 1 Interview, Part 2 Cue Card &amp; Part 3 Mind-Map (24m)
              </div>
            </div>
            <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
              6 Sets
            </span>
          </button>
        </div>

        {/* Topic Picker Pills */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {subjectPrompts.map((p) => {
            const active = p.id === activePrompt.id;
            const done = Boolean(completedIds[p.id]);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => switchPrompt(p)}
                className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition cursor-pointer ${
                  active
                    ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/25"
                    : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white"
                    style={{ backgroundColor: p.accent }}
                  >
                    {p.partLabel}
                  </span>
                  {done && <CheckCircle2 className="h-4 w-4 flex-none text-emerald-600" />}
                </div>
                <div className="mt-1.5 line-clamp-2 text-xs font-extrabold leading-snug text-slate-900">
                  {p.title}
                </div>
                <div className="mt-1 text-[10.5px] font-semibold text-slate-500">
                  {p.theme} · {p.maxMarks} {isBm ? "markah" : "marks"}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Oral Exam Stimulus & Prompt Card */}
      <section
        className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
        style={{ borderTopWidth: 5, borderTopColor: activePrompt.accent }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white"
                style={{ backgroundColor: activePrompt.accent }}
              >
                {activePrompt.subjectLabel} · {activePrompt.paperCode}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                {activePrompt.partLabel}
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                📝 {activePrompt.maxMarks} {isBm ? "markah" : "marks"}
              </span>
            </div>
            <h3 className="font-display mt-2 text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
              {activePrompt.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => speakText("prompt", promptReadAloudText)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition cursor-pointer ${
                speakingAudio === "prompt"
                  ? "border-rose-500 bg-rose-50 text-rose-700"
                  : "border-slate-300 bg-white text-slate-800 hover:border-indigo-400 hover:bg-indigo-50"
              }`}
            >
              {speakingAudio === "prompt" ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" /> {isBm ? "Henti Audio" : "Stop Audio"}
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-indigo-600" />
                  {isBm ? "Dengar Soalan Pentaksir" : "Listen to Examiner"}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setPrepRemaining((cur) => (cur !== null && cur > 0 ? null : activePrompt.prepSeconds))
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition cursor-pointer ${
                prepRemaining !== null && prepRemaining > 0
                  ? "border-amber-500 bg-amber-50 text-amber-800"
                  : "border-slate-300 bg-white text-slate-800 hover:border-amber-400 hover:bg-amber-50"
              }`}
            >
              <Clock className="h-3.5 w-3.5 text-amber-600" />
              {prepRemaining !== null
                ? prepRemaining === 0
                  ? isBm
                    ? "Masa Persediaan Tamat!"
                    : "Prep Time Up — Speak!"
                  : `${isBm ? "Persediaan" : "Prep"} ${fmtClock(prepRemaining)}`
                : `${isBm ? "Pemasa Persediaan" : "Prep Timer"} (${fmtClock(activePrompt.prepSeconds)})`}
            </button>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {/* BM Stimulus Passage (Petikan) */}
          {activePrompt.stimulusPassage && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
              <div className="text-[11px] font-extrabold tracking-wider text-rose-700 uppercase">
                📖 Bahan Rangsangan (Petikan)
              </div>
              <p className="mt-1.5 text-sm leading-relaxed font-medium text-slate-800">
                {activePrompt.stimulusPassage}
              </p>
            </div>
          )}

          {/* English Part 2 Cue Card */}
          {activePrompt.cuePoints && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
              <div className="text-[11px] font-extrabold tracking-wider text-sky-800 uppercase">
                🃏 Candidate Cue Card — You Should Say:
              </div>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm font-semibold text-slate-800">
                {activePrompt.cuePoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Mind-Map Visual Bubble Chart (BM Bahagian B & English Part 3) */}
          {activePrompt.mindMapCenter && activePrompt.mindMapNodes && (
            <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/70 p-4">
              <div className="text-center text-[11px] font-extrabold tracking-wider text-indigo-700 uppercase">
                🕸️ {isBm ? "Peta Minda Perbincangan Kumpulan" : "Part 3 Discussion Mind-Map"}
              </div>
              <div className="mx-auto mt-3 max-w-md rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-center text-sm font-extrabold text-white shadow-sm">
                {activePrompt.mindMapCenter}
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {activePrompt.mindMapNodes.map((node, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs"
                  >
                    • {node}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Questions */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
              🗣️ {isBm ? "Soalan Pentaksir (Jawab Secara Bertutur)" : "Examiner Prompts"}
            </div>
            <div className="mt-2 space-y-2 text-sm font-semibold leading-relaxed text-slate-900">
              {activePrompt.questions.map((q, i) => (
                <p key={i}>{q}</p>
              ))}
            </div>
          </div>

          {/* Collapsible Useful Phrases / Peribahasa Helper */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-amber-900">
                💡 {isBm ? "Tip Pentaksir & Bank Peribahasa / Penanda Wacana" : "Examiner Focus & High-Band Speaking Phrases"}
              </span>
              <button
                type="button"
                onClick={() => setShowPhrases((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100/60 cursor-pointer"
              >
                {showPhrases ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showPhrases
                  ? isBm
                    ? "Sembunyi Ungkapan"
                    : "Hide Phrases"
                  : isBm
                    ? "Lihat Ungkapan A+"
                    : "Show A+ Phrases"}
              </button>
            </div>
            <p className="mt-1 text-xs font-medium text-amber-950">{activePrompt.examinerFocus}</p>
            {showPhrases && (
              <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-amber-200 pt-2.5">
                {activePrompt.usefulExpressions.map((expr, i) => (
                  <span
                    key={i}
                    className="rounded-full border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-950"
                  >
                    &ldquo;{expr}&rdquo;
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Live Voice Recorder + Editable Transcript Studio */}
          <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleRecording}
                  disabled={grading}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white shadow-md transition cursor-pointer ${
                    recording
                      ? "animate-pulse bg-rose-600 shadow-rose-500/30 hover:bg-rose-700"
                      : "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-indigo-600/25 hover:brightness-105"
                  }`}
                >
                  {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  {recording
                    ? isBm
                      ? "Henti Rakaman Suara"
                      : "Stop Speaking"
                    : isBm
                      ? "Mula Bertutur (Mikrofon)"
                      : "Start Speaking (Live Mic)"}
                </button>

                {!speechSupported && (
                  <span className="text-[11px] font-semibold text-slate-500">
                    (Or type your spoken response directly below)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
                <span className={recording ? "text-rose-600" : ""}>
                  ⏱️ {fmtClock(speakElapsed)} / {fmtClock(activePrompt.speakSeconds)}
                </span>
                <span>📝 {wordCount} {isBm ? "perkataan" : "words"}</span>
                {liveWpm !== null && <span>⚡ {liveWpm} WPM</span>}
              </div>
            </div>

            {micNote && (
              <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                {micNote}
              </div>
            )}

            <div className="mt-3">
              <label className="mb-1 block text-xs font-extrabold tracking-wide text-slate-600 uppercase">
                {isBm
                  ? "Transkrip Pertuturan Anda (Boleh sebut melalui mikrofon atau taip/sunting)"
                  : "Your Spoken Transcript (Speak via mic or type/edit directly)"}
              </label>
              <textarea
                rows={6}
                maxLength={8000}
                value={interimText ? `${transcript ? `${transcript} ` : ""}${interimText}` : transcript}
                onChange={(e) => {
                  setInterimText("");
                  setTranscript(e.target.value);
                }}
                placeholder={
                  isBm
                    ? "Tekan 'Mula Bertutur' dan jawab soalan dengan jelas dalam Bahasa Melayu baku — atau taip jawapan anda di sini untuk dinilai oleh Pentaksir Gemini AI..."
                    : "Click 'Start Speaking' and answer smoothly in English — or type your spoken response here for official CEFR 1119/3 Gemini AI marking..."
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {gradeError && (
              <div className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800">
                ⚠️ {gradeError}
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleSubmitOral()}
                disabled={grading || wordCount < 5}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-4 py-3 text-sm font-extrabold text-white shadow-md shadow-indigo-600/25 transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                {grading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isBm
                      ? "Pentaksir Gemini AI sedang menilai pertuturan anda…"
                      : "Gemini CEFR Examiner is grading your speaking…"}
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    {isBm
                      ? "Hantar untuk Penilaian Pentaksir Gemini AI (+25 XP)"
                      : "Submit for Gemini CEFR Oral Marking (+25 XP)"}
                  </>
                )}
              </button>

              {transcript && !grading && (
                <button
                  type="button"
                  onClick={() => {
                    stopAudioAndMic();
                    setTranscript("");
                    setSpeakElapsed(0);
                    setResult(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> {isBm ? "Set Semula" : "Clear"}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Examiner Score Report */}
      {result && (
        <section className="space-y-4 rounded-3xl border border-indigo-200 bg-white p-5 shadow-md animate-rise">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <ScoreRing
              value={result.totalScore}
              total={result.maxMarks}
              label={`${result.totalScore}/${result.maxMarks}`}
            />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-indigo-600 px-3 py-0.5 text-xs font-extrabold text-white">
                  🏆 {result.bandLabel}
                </span>
                <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-bold text-violet-800">
                  {result.mode === "ai" && result.model
                    ? `✨ Gemini Oral Examiner (${result.model})`
                    : "⚡ Offline Estimate"}
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                  📝 {result.wordCount} {isBm ? "perkataan" : "words"}
                  {result.wpm ? ` · ${result.wpm} WPM` : ""}
                </span>
              </div>
              <p className="mt-2 text-xs font-semibold text-slate-500">
                {isBm
                  ? "Pemarkahan berdasarkan 4 konstruk rasmi Ujian Bertutur SPM 1103/3 (+25 XP diperoleh!)."
                  : "Graded against official KPM SPM 1119/3 CEFR Speaking criteria (+25 XP earned!)."}
              </p>
            </div>
          </div>

          {/* 4 Official Criteria Breakdown */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {result.criteria.map((c, idx) => {
              const pct = Math.round((c.score / Math.max(1, c.max)) * 100);
              return (
                <div key={idx} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-900">
                    <span>{c.name}</span>
                    <span className="text-indigo-700">
                      {c.score} / {c.max}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{c.comment}</p>
                </div>
              );
            })}
          </div>

          {/* Strengths & Improvements */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="text-xs font-extrabold tracking-wider text-emerald-900 uppercase">
                ✓ {isBm ? "Kekuatan Anda" : "What You Did Well"}
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-emerald-950">
                {result.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="text-xs font-extrabold tracking-wider text-amber-900 uppercase">
                🎯 {isBm ? "Cara Naikkan Markah ke Cemerlang" : "How to Reach Top Band (A+)"}
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-amber-950">
                {result.improvements.map((imp, i) => (
                  <li key={i}>{imp}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Sentence Upgrades */}
          {result.sentenceUpgrades.length > 0 && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
              <div className="text-xs font-extrabold tracking-wider text-indigo-800 uppercase">
                ✨ {isBm ? "Penambahbaikan Ayat (Ke Tahap A+)" : "A+ Sentence Upgrades"}
              </div>
              <div className="mt-2 space-y-2">
                {result.sentenceUpgrades.map((u, i) => (
                  <div key={i} className="rounded-xl border border-indigo-100 bg-white p-3 text-xs">
                    <div className="text-rose-700 line-through">{u.original}</div>
                    <div className="mt-1 font-bold text-emerald-800">→ {u.upgraded}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* A+ Model Spoken Answer with Audio Read-Aloud */}
          <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold tracking-wider text-sky-900 uppercase">
                🌟 {isBm ? "Contoh Jawapan Bertutur Tahap Cemerlang (A+)" : "Band A+ / CEFR B2+ Model Spoken Answer"}
              </div>
              <button
                type="button"
                onClick={() => speakText("model", result.modelAnswer)}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-sky-800 hover:bg-sky-100 cursor-pointer"
              >
                {speakingAudio === "model" ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-rose-600" /> Stop
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" /> {isBm ? "Dengar Contoh A+" : "Listen to Model"}
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed font-medium text-slate-800">
              {result.modelAnswer}
            </p>
          </div>

          {/* Examiner Follow-Up & Next Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-extrabold tracking-wider text-indigo-700 uppercase">
                🎤 {isBm ? "Soalan Susulan Pentaksir" : "Examiner Follow-Up Question"}
              </div>
              <p className="mt-0.5 text-sm font-bold text-slate-900">{result.followUpQuestion}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  onAskChatbot({
                    label: `${activePrompt.paperCode} Oral`,
                    kind: "subjective",
                    question: `Oral Follow-Up (${activePrompt.paperCode} ${activePrompt.title}): ${result.followUpQuestion}`,
                    isAnswered: false,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-white px-3 py-2 text-xs font-extrabold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                {isBm ? "Latih dalam Gemini Chat" : "Practice in Gemini Chat"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const list = ORAL_PROMPTS.filter((p) => p.subject === activePrompt.subject);
                  const idx = list.findIndex((p) => p.id === activePrompt.id);
                  const next = list[(idx + 1) % list.length];
                  if (next) switchPrompt(next);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                {isBm ? "Set Seterusnya" : "Next Oral Set"} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
