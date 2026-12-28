"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PanelRightClose,
  Pin,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { shortChapter } from "@/lib/data";
import { compressImageFile, type CompressedImage } from "@/lib/image";

export interface PinnedQuestionContext {
  label: string;
  kind: "mcq" | "subjective";
  question: string;
  options?: Record<string, string>;
  isAnswered?: boolean;
}

export interface ChatWorkspaceContext {
  tab: string;
  subject: string;
  form: string;
  chapter?: string;
  language: string;
  activeQuestion?: PinnedQuestionContext | null;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  imageUrl?: string;
  model?: string;
  mode?: string;
}

interface GeminiChatSidebarProps {
  desktopOpen: boolean;
  mobileOpen: boolean;
  onToggleDesktop: () => void;
  onSetMobileOpen: (open: boolean) => void;
  context: ChatWorkspaceContext;
  pinnedQuestion: PinnedQuestionContext | null;
  onClearPinnedQuestion: () => void;
  aiModelLabel: string;
  focusTrigger: number;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function GeminiChatSidebar({
  desktopOpen,
  mobileOpen,
  onToggleDesktop,
  onSetMobileOpen,
  context,
  pinnedQuestion,
  onClearPinnedQuestion,
  aiModelLabel,
  focusTrigger,
}: GeminiChatSidebarProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [attachedImg, setAttachedImg] = useState<CompressedImage | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [includeContext, setIncludeContext] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const msgSeqRef = useRef<number>(0);

  const isBm = context.language.toLowerCase().startsWith("bahasa");
  const effectiveQuestion = pinnedQuestion ?? context.activeQuestion ?? null;

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) setSpeechSupported(Boolean(getSpeechCtor()));
    });
    return () => {
      active = false;
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  useEffect(() => {
    if (focusTrigger > 0) {
      inputRef.current?.focus();
    }
  }, [focusTrigger]);

  const quickPrompts = effectiveQuestion
    ? isBm
      ? [
          "Beri petunjuk untuk soalan ini",
          "Terangkan langkah demi langkah",
          "Konsep / rumus mana terlibat?",
          "Explain this in English",
        ]
      : [
          "Give me a hint first",
          "Explain this step by step",
          "Which KSSM formula applies?",
          "Terangkan dalam BM",
        ]
    : isBm
      ? [
          `Ringkaskan bab ${context.chapter ? shortChapter(context.chapter) : context.subject}`,
          "Tip penting skor A+ SPM",
          "Beri 1 contoh soalan & jawapan",
          "Cara mudah ingat rumus/fakta",
        ]
      : [
          `Summarize ${context.chapter ? shortChapter(context.chapter) : context.subject}`,
          "Top SPM exam tips & common traps",
          "Give me a worked example",
          "Memory trick for key formulas",
        ];

  async function handleImagePick(blob: Blob | null | undefined) {
    if (!blob) return;
    setPhotoError(null);
    try {
      const compressed = await compressImageFile(blob);
      setAttachedImg(compressed);
      inputRef.current?.focus();
    } catch {
      setPhotoError("Could not process photo. Try a JPG or PNG image.");
    }
  }

  function toggleVoiceInput() {
    const Ctor = getSpeechCtor();
    if (!Ctor) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = isBm ? "ms-MY" : "en-MY";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  }

  function toggleSpeak(id: string, text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (speakingId === id) {
      synth.cancel();
      setSpeakingId(null);
      return;
    }
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 1200));
    utter.lang = isBm ? "ms-MY" : "en-GB";
    utter.rate = 1.02;
    utter.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
    utter.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
    setSpeakingId(id);
    synth.speak(utter);
  }

  async function sendMessage(overrideText?: string) {
    const text = (overrideText ?? draft).trim();
    const imgToSend = overrideText ? null : attachedImg;
    if ((!text && !imgToSend) || sending) return;

    const displayText =
      text ||
      (isBm
        ? "Semak jalan kerja / selesaikan soalan dalam gambar ini langkah demi langkah."
        : "Check my working / solve the question in this photo step by step.");

    msgSeqRef.current += 1;
    const userMsg: ChatMessage = {
      id: `u_${msgSeqRef.current}`,
      role: "user",
      text: displayText,
      imageUrl: imgToSend?.dataUrl,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) {
      setDraft("");
      setAttachedImg(null);
      setPhotoError(null);
    }
    setSending(true);

    try {
      const payloadContext = includeContext
        ? {
            tab: context.tab,
            subject: context.subject,
            form: context.form,
            chapter: context.chapter || undefined,
            language: context.language,
            activeQuestion: effectiveQuestion,
          }
        : null;

      // Send image payload on the latest message only to keep request body compact
      const apiMessages = nextHistory.slice(-12).map((m, idx, arr) => ({
        role: m.role,
        text: m.text,
        ...(idx === arr.length - 1 && imgToSend
          ? { image: { mimeType: imgToSend.mimeType, data: imgToSend.data } }
          : {}),
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          context: payloadContext,
        }),
      });
      const data = await res.json();
      const replyText =
        data.reply || data.error || "Sorry, I couldn't respond just now. Please try again.";
      msgSeqRef.current += 1;
      const replyId = `a_${msgSeqRef.current}`;
      setMessages((prev) => [
        ...prev,
        {
          id: replyId,
          role: "assistant",
          text: replyText,
          model: data.model,
          mode: data.mode,
        },
      ]);
    } catch {
      msgSeqRef.current += 1;
      const errId = `e_${msgSeqRef.current}`;
      setMessages((prev) => [
        ...prev,
        {
          id: errId,
          role: "assistant",
          text: isBm
            ? "Tidak dapat menghubungi Gemini AI buat masa ini. Semak sambungan internet dan cuba lagi."
            : "Could not reach Gemini AI right now. Check your connection and try again.",
          mode: "offline",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleCopy(id: string, text: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600);
    }
  }

  const contextLabel = [
    context.subject.split(" (")[0],
    context.form.replace("Form ", "F"),
    context.chapter ? shortChapter(context.chapter) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const panelBody = (isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-indigo-950/10">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#4338ca] px-4 py-3 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-9 w-9 flex-none place-items-center rounded-xl border border-white/25 bg-white/15">
            <Sparkles className="h-4.5 w-4.5 text-amber-200" />
          </div>
          <div className="min-w-0">
            <div className="font-display truncate text-sm font-extrabold tracking-tight">
              Gemini Study Buddy
            </div>
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-indigo-200">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="truncate">{aiModelLabel} · Vision</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                if (typeof window !== "undefined" && "speechSynthesis" in window) {
                  window.speechSynthesis.cancel();
                }
                setSpeakingId(null);
              }}
              title="Clear chat"
              aria-label="Clear chat"
              className="grid h-8 w-8 place-items-center rounded-lg text-indigo-100 transition hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => (isMobileDrawer ? onSetMobileOpen(false) : onToggleDesktop())}
            title={isMobileDrawer ? "Close chatbot" : "Hide chatbot"}
            aria-label={isMobileDrawer ? "Close chatbot" : "Hide chatbot"}
            className="grid h-8 w-8 place-items-center rounded-lg text-indigo-100 transition hover:bg-white/15 hover:text-white cursor-pointer"
          >
            {isMobileDrawer ? (
              <X className="h-4 w-4" />
            ) : (
              <PanelRightClose className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Live Page Context Bar */}
      <div className="border-b border-indigo-100 bg-indigo-50/70 px-3.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 truncate text-[11px] font-bold text-indigo-900">
            📍 {contextLabel}
          </div>
          <label className="flex flex-none items-center gap-1.5 text-[10.5px] font-bold text-indigo-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-indigo-600 cursor-pointer"
            />
            Context
          </label>
        </div>
        {includeContext && effectiveQuestion && (
          <div className="mt-1.5 flex items-center justify-between gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] text-slate-700">
            <span className="flex min-w-0 items-center gap-1 truncate font-semibold">
              <Pin className="h-3 w-3 flex-none text-indigo-600" />
              <span className="truncate">
                <strong className="text-indigo-700">{effectiveQuestion.label}:</strong>{" "}
                {effectiveQuestion.question}
              </span>
            </span>
            {pinnedQuestion && (
              <button
                type="button"
                onClick={onClearPinnedQuestion}
                title="Unpin question"
                aria-label="Unpin question"
                className="flex-none rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 to-white p-3.5 text-xs leading-relaxed text-slate-700">
              <div className="font-bold text-indigo-900">
                👋 {isBm ? "Ada masalah dengan soalan atau bab ini?" : "Stuck on a question or working?"}
              </div>
              <p className="mt-1 text-slate-600">
                {isBm
                  ? "Taip, cakap 🎤, atau muat naik/tampal foto 📸 jalan kerja tulisan tangan atau soalan buku teks anda!"
                  : "Type, speak 🎤, or snap/paste a photo 📸 of your handwritten working or textbook question!"}
              </p>
            </div>

            <div>
              <div className="mb-1.5 text-[10.5px] font-extrabold tracking-wider text-slate-400 uppercase">
                {isBm ? "Soalan Pantas" : "Quick prompts"}
              </div>
              <div className="flex flex-col gap-1.5">
                {quickPrompts.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendMessage(chip)}
                    disabled={sending}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-800 cursor-pointer"
                  >
                    <span>{chip}</span>
                    <Sparkles className="h-3 w-3 flex-none text-indigo-400" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[92%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  m.role === "user"
                    ? "rounded-br-sm bg-indigo-600 font-medium text-white shadow-sm"
                    : "rounded-bl-sm border border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                {m.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.imageUrl}
                    alt="Uploaded student question or handwritten working"
                    className="mb-2 max-h-44 w-full rounded-xl border border-white/20 object-contain bg-white"
                  />
                )}
                {m.text}
              </div>
              {m.role === "assistant" && (
                <div className="mt-1 flex items-center gap-2.5 px-1 text-[10px] font-semibold text-slate-400">
                  <span>
                    {m.mode === "ai" && m.model ? `✨ ${m.model}` : "⚡ Offline tip"}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleSpeak(m.id, m.text)}
                    className="inline-flex items-center gap-0.5 text-slate-400 transition hover:text-indigo-600 cursor-pointer"
                  >
                    {speakingId === m.id ? (
                      <>
                        <VolumeX className="h-3 w-3 text-rose-600" /> Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3" /> Read
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(m.id, m.text)}
                    className="inline-flex items-center gap-0.5 text-slate-400 transition hover:text-indigo-600 cursor-pointer"
                  >
                    {copiedId === m.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-start">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-semibold text-indigo-800">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
              Gemini is thinking…
            </div>
          </div>
        )}
      </div>

      {/* Quick follow-up chips once chat has started */}
      {messages.length > 0 && !sending && (
        <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-slate-50/70 px-3 py-1.5">
          {(isBm
            ? ["Terangkan lagi mudah", "Beri contoh lain", "In English"]
            : ["Explain simpler", "Give an example", "Dalam BM"]
          ).map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void sendMessage(chip)}
              className="flex-none rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="border-t border-slate-200 bg-white p-3"
      >
        {/* Attached Photo Preview */}
        {attachedImg && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-2">
            <div className="flex min-w-0 items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={attachedImg.dataUrl}
                alt="Attached preview"
                className="h-11 w-11 flex-none rounded-lg border border-indigo-200 bg-white object-cover"
              />
              <div className="min-w-0">
                <div className="truncate text-[11px] font-extrabold text-indigo-900">
                  📸 Photo ready for Gemini Vision
                </div>
                <div className="text-[10px] font-medium text-indigo-700">
                  Ask a question or press Send to solve/check
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImg(null)}
              aria-label="Remove attached photo"
              className="grid h-6 w-6 flex-none place-items-center rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {photoError && (
          <div className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
            {photoError}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            void handleImagePick(f);
          }}
        />

        <div className="flex items-end gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={sending}
            title="Snap or upload a photo of handwritten working / question"
            aria-label="Upload photo for Gemini Vision"
            className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-slate-300 bg-slate-50 text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <Camera className="h-4 w-4" />
          </button>

          {speechSupported && (
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={sending}
              title={listening ? "Stop voice input" : "Speak your question"}
              aria-label={listening ? "Stop voice input" : "Speak your question"}
              className={`grid h-10 w-10 flex-none place-items-center rounded-xl border transition cursor-pointer ${
                listening
                  ? "animate-pulse border-rose-500 bg-rose-50 text-rose-600"
                  : "border-slate-300 bg-slate-50 text-slate-600 hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700"
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}

          <textarea
            ref={inputRef}
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onPaste={(e) => {
              const items = e.clipboardData?.items;
              if (!items) return;
              for (const item of Array.from(items)) {
                if (item.type.startsWith("image/")) {
                  const blob = item.getAsFile();
                  if (blob) {
                    e.preventDefault();
                    void handleImagePick(blob);
                    break;
                  }
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder={
              listening
                ? isBm
                  ? "Sedang mendengar…"
                  : "Listening…"
                : isBm
                  ? "Taip, cakap, atau tampal gambar…"
                  : "Ask, speak, or paste a photo…"
            }
            className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />

          <button
            type="submit"
            disabled={sending || (!draft.trim() && !attachedImg)}
            aria-label="Send message to Gemini AI"
            className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25 transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-45 cursor-pointer"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>
        <div className="mt-1.5 text-center text-[10px] font-medium text-slate-400">
          KPM KSSM · Snap photo 📸, speak 🎤, or type
        </div>
      </form>
    </div>
  );

  return (
    <>
      {/* Desktop Docked Right-Side Panel (xl and above) */}
      {desktopOpen && (
        <aside
          aria-label="Gemini Study Chatbot"
          className="sticky top-4 hidden h-[calc(100vh-2rem)] w-[335px] flex-none xl:block 2xl:w-[365px]"
        >
          {panelBody(false)}
        </aside>
      )}

      {/* Desktop Re-Open Floating Pill (only when collapsed on xl+) */}
      {!desktopOpen && (
        <button
          type="button"
          onClick={onToggleDesktop}
          className="fixed right-5 bottom-5 z-40 hidden items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-4 py-3 text-sm font-extrabold text-white shadow-xl shadow-indigo-900/30 transition hover:-translate-y-0.5 hover:shadow-2xl xl:inline-flex cursor-pointer"
        >
          <Sparkles className="h-4 w-4 text-amber-200" />
          Ask Gemini AI
        </button>
      )}

      {/* Mobile & Tablet Floating Launcher Pill (below xl) */}
      {!mobileOpen && (
        <button
          type="button"
          onClick={() => onSetMobileOpen(true)}
          aria-label="Open Gemini AI Chatbot"
          className="fixed right-4 bottom-20 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 px-4 py-3 text-sm font-extrabold text-white shadow-xl shadow-indigo-900/30 transition hover:-translate-y-0.5 md:bottom-5 xl:hidden cursor-pointer"
        >
          <MessageSquare className="h-4 w-4 text-amber-200" />
          Ask Gemini AI
        </button>
      )}

      {/* Mobile & Tablet Slide-Over Drawer (below xl) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <div
            aria-hidden="true"
            onClick={() => onSetMobileOpen(false)}
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px]"
          />
          <aside
            aria-label="Gemini Study Chatbot"
            className="fixed inset-x-3 top-14 bottom-20 z-10 sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-4 sm:w-[390px]"
          >
            {panelBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
