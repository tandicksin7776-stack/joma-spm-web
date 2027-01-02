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
  aiOnline: boolean;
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
  aiOnline,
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
          "Konsep atau rumus mana terlibat?",
          "Explain this in English",
        ]
      : [
          "Give me a hint first",
          "Explain this step by step",
          "Which formula applies here?",
          "Terangkan dalam BM",
        ]
    : isBm
      ? [
          `Ringkaskan ${context.chapter ? shortChapter(context.chapter) : context.subject}`,
          "Tip utama untuk bab ini",
          "Beri satu contoh soalan & jawapan",
        ]
      : [
          `Summarize ${context.chapter ? shortChapter(context.chapter) : context.subject}`,
          "Common SPM mistakes in this topic",
          "Walk through a worked example",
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
        ? "Semak jalan kerja atau selesaikan soalan dalam gambar ini langkah demi langkah."
        : "Check my working or solve the question in this photo step by step.");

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
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${msgSeqRef.current}`,
          role: "assistant",
          text: replyText,
          model: data.model,
          mode: data.mode,
        },
      ]);
    } catch {
      msgSeqRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${msgSeqRef.current}`,
          role: "assistant",
          text: isBm
            ? "Tidak dapat berhubung buat masa ini. Semak sambungan internet dan cuba lagi."
            : "Could not connect right now. Check your connection and try again.",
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
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
      {/* Crisp Editorial Header */}
      <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              aiOnline ? "bg-emerald-500" : "bg-stone-300"
            }`}
          />
          <span className="text-sm font-semibold text-stone-900">AI Study Tutor</span>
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
              title="Clear conversation"
              aria-label="Clear conversation"
              className="grid h-7 w-7 place-items-center rounded-md text-stone-400 transition hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => (isMobileDrawer ? onSetMobileOpen(false) : onToggleDesktop())}
            title={isMobileDrawer ? "Close tutor" : "Hide tutor"}
            aria-label={isMobileDrawer ? "Close tutor" : "Hide tutor"}
            className="grid h-7 w-7 place-items-center rounded-md text-stone-400 transition hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
          >
            {isMobileDrawer ? <X className="h-4 w-4" /> : <PanelRightClose className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Subtle Context Strip */}
      <div className="border-b border-stone-100 bg-[#FAF9F6] px-3.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[11px] font-medium text-stone-600">
            {contextLabel}
          </span>
          <label className="flex flex-none items-center gap-1.5 text-[11px] font-medium text-stone-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-stone-900 cursor-pointer"
            />
            Context
          </label>
        </div>
        {includeContext && effectiveQuestion && (
          <div className="mt-1.5 flex items-center justify-between gap-1.5 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-[11px] text-stone-600">
            <span className="flex min-w-0 items-center gap-1 truncate">
              <Pin className="h-3 w-3 flex-none text-teal-700" />
              <span className="truncate">
                <strong className="font-semibold text-stone-900">{effectiveQuestion.label}:</strong>{" "}
                {effectiveQuestion.question}
              </span>
            </span>
            {pinnedQuestion && (
              <button
                type="button"
                onClick={onClearPinnedQuestion}
                title="Unpin question"
                aria-label="Unpin question"
                className="flex-none rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-3.5 py-4">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-stone-500">
              {isBm
                ? "Tanya tentang soalan ini, tampal gambar jalan kerja tulisan tangan, atau pilih cadangan di bawah."
                : "Ask about this question, upload or paste a photo of your working, or start with a prompt below."}
            </p>
            <div className="flex flex-col gap-1.5">
              {quickPrompts.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void sendMessage(chip)}
                  disabled={sending}
                  className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-left text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:bg-stone-50 cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[92%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  m.role === "user"
                    ? "bg-stone-900 text-white"
                    : "border border-stone-200 bg-[#FAF9F6] text-stone-800"
                }`}
              >
                {m.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.imageUrl}
                    alt="Uploaded student question or handwritten working"
                    className="mb-2 max-h-44 w-full rounded-lg border border-stone-200 bg-white object-contain"
                  />
                )}
                {m.text}
              </div>
              {m.role === "assistant" && (
                <div className="mt-1 flex items-center gap-3 px-1 text-[10.5px] font-medium text-stone-400">
                  <button
                    type="button"
                    onClick={() => toggleSpeak(m.id, m.text)}
                    className="inline-flex items-center gap-1 transition hover:text-stone-700 cursor-pointer"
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
                    className="inline-flex items-center gap-1 transition hover:text-stone-700 cursor-pointer"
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
            <div className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-stone-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-stone-500" />
              Thinking…
            </div>
          </div>
        )}
      </div>

      {/* Follow-up chips */}
      {messages.length > 0 && !sending && (
        <div className="flex gap-1.5 overflow-x-auto border-t border-stone-100 px-3 py-1.5">
          {(isBm
            ? ["Terangkan lebih mudah", "Beri contoh lain", "In English"]
            : ["Explain simpler", "Give an example", "Dalam BM"]
          ).map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void sendMessage(chip)}
              className="flex-none rounded-md border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-600 transition hover:border-stone-400 hover:text-stone-900 cursor-pointer"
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
        className="border-t border-stone-200 bg-white p-3"
      >
        {attachedImg && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-[#FAF9F6] p-2">
            <div className="flex min-w-0 items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={attachedImg.dataUrl}
                alt="Attached preview"
                className="h-10 w-10 flex-none rounded-md border border-stone-200 bg-white object-cover"
              />
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold text-stone-800">
                  Photo attached
                </div>
                <div className="text-[10px] text-stone-500">Ready to check or solve</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImg(null)}
              aria-label="Remove attached photo"
              className="grid h-6 w-6 flex-none place-items-center rounded text-stone-400 hover:bg-stone-200 hover:text-stone-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {photoError && (
          <div className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700">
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
            title="Upload photo of handwritten working or question"
            aria-label="Upload photo"
            className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-stone-200 bg-stone-50 text-stone-600 transition hover:border-stone-300 hover:text-stone-900 disabled:opacity-50 cursor-pointer"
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
              className={`grid h-9 w-9 flex-none place-items-center rounded-lg border transition cursor-pointer ${
                listening
                  ? "animate-pulse border-rose-500 bg-rose-50 text-rose-600"
                  : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300 hover:text-stone-900"
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}

          <textarea
            ref={inputRef}
            rows={1}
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
                  ? "Tanya atau tampal gambar…"
                  : "Ask a question or paste photo…"
            }
            className="max-h-28 min-h-[38px] flex-1 resize-none rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-[13px] text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
          />

          <button
            type="submit"
            disabled={sending || (!draft.trim() && !attachedImg)}
            aria-label="Send message"
            className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-stone-900 text-white transition hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </div>
  );

  return (
    <>
      {/* Desktop Docked Right Panel (xl+, opened on demand) */}
      {desktopOpen && (
        <aside
          aria-label="AI Study Tutor"
          className="sticky top-20 hidden h-[calc(100vh-6.5rem)] w-[340px] flex-none xl:block"
        >
          {panelBody(false)}
        </aside>
      )}

      {/* Mobile & Tablet Floating Button */}
      {!mobileOpen && (
        <button
          type="button"
          onClick={() => onSetMobileOpen(true)}
          aria-label="Open AI Tutor"
          className="fixed right-4 bottom-20 z-40 inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:bg-stone-800 md:bottom-5 xl:hidden cursor-pointer"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          AI Tutor
        </button>
      )}

      {/* Mobile & Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <div
            aria-hidden="true"
            onClick={() => onSetMobileOpen(false)}
            className="absolute inset-0 bg-stone-950/35 backdrop-blur-[1px]"
          />
          <aside
            aria-label="AI Study Tutor"
            className="fixed inset-x-3 top-14 bottom-20 z-10 sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-4 sm:w-[380px]"
          >
            {panelBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
