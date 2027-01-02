"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import {
  Disc3,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

export interface AnimeBgmTrack {
  id: string;
  title: string;
  anime: string;
  artist: string;
  mood: string;
  kind: "youtube" | "synth";
  videoId?: string;
}

export const ANIME_BGM_TRACKS: AnimeBgmTrack[] = [
  {
    id: "shinkai-mix",
    title: "Shinkai 1-Hr Study Piano",
    anime: "Your Name · Suzume · Weathering With You",
    artist: "cxdricMusic",
    mood: "Chill Focus",
    kind: "youtube",
    videoId: "etbtS0rTvZg",
  },
  {
    id: "ghibli-mix",
    title: "Studio Ghibli Study Piano",
    anime: "Spirited Away · Totoro · Howl's",
    artist: "Ghibli Music BGM",
    mood: "Relaxing",
    kind: "youtube",
    videoId: "Frl6hVKvkxg",
  },
  {
    id: "sparkle",
    title: "Sparkle (Piano)",
    anime: "Your Name. (Kimi no Na wa.)",
    artist: "Animenz",
    mood: "Emotional",
    kind: "youtube",
    videoId: "cKgnDmpb4BU",
  },
  {
    id: "suzume",
    title: "Suzume Theme (Piano)",
    anime: "Suzume no Tojimari",
    artist: "Ru's Piano",
    mood: "Atmospheric",
    kind: "youtube",
    videoId: "baCWWVh_Y6s",
  },
  {
    id: "blue-bird",
    title: "Blue Bird (Piano)",
    anime: "Naruto Shippuden OP",
    artist: "Fonzi M",
    mood: "Upbeat",
    kind: "youtube",
    videoId: "vqSVg730NFo",
  },
  {
    id: "gurenge",
    title: "Gurenge (Piano)",
    anime: "Demon Slayer OP",
    artist: "Animenz",
    mood: "Hype",
    kind: "youtube",
    videoId: "NQMmZ4Psb7w",
  },
  {
    id: "sakura-synth",
    title: "Campus Sakura Lo-Fi (Offline)",
    anime: "Original Jom A+ Synth",
    artist: "Built-in Audio",
    mood: "Works Offline",
    kind: "synth",
  },
];

// Gentle Japanese IVmaj7 -> V7 -> iii7 -> vi7 anime study chord progression (in Hz)
const SAKURA_CHORDS: number[][] = [
  [349.23, 440.0, 523.25, 659.25], // Fmaj7
  [392.0, 493.88, 587.33, 659.25], // G6
  [329.63, 392.0, 493.88, 587.33], // Em7
  [220.0, 329.63, 392.0, 523.25], // Am7
];
const SAKURA_MELODY: number[] = [
  659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25, 523.25,
];

export interface AnimeBgmPlayerHandle {
  startPlaying: () => void;
}

interface AnimeBgmPlayerProps {
  ref?: Ref<AnimeBgmPlayerHandle>;
  minimalist?: boolean;
}

export function AnimeBgmPlayer({
  ref,
  minimalist = false,
}: AnimeBgmPlayerProps) {
  const [open, setOpen] = useState(false);
  const [trackIdx, setTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activated, setActivated] = useState(false);
  const [volume, setVolume] = useState(55);
  const [muted, setMuted] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const synthTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stepRef = useRef(0);

  useImperativeHandle(
    ref,
    () => ({
      startPlaying: () => {
        setActivated(true);
        setIsPlaying(true);
      },
    }),
    []
  );

  const track = ANIME_BGM_TRACKS[trackIdx];

  function sendYtCommand(func: string, args: unknown[] = []) {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({ event: "command", func, args }),
        "https://www.youtube-nocookie.com"
      );
    } catch {
      // Ignore cross-origin timing
    }
  }

  function stopSynth() {
    if (synthTimerRef.current) {
      clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
  }

  function startSynth() {
    stopSynth();
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.value = muted ? 0 : (volume / 100) * 0.16;
      gain.connect(ctx.destination);
      audioCtxRef.current = ctx;
      masterGainRef.current = gain;
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const playNote = (freq: number, startOffset: number, dur: number, vol: number) => {
      if (!audioCtxRef.current || !masterGainRef.current) return;
      const now = audioCtxRef.current.currentTime + startOffset;
      const osc = audioCtxRef.current.createOscillator();
      const env = audioCtxRef.current.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(vol, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(env);
      env.connect(masterGainRef.current);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    };

    const tick = () => {
      const s = stepRef.current;
      const chord = SAKURA_CHORDS[Math.floor(s / 2) % SAKURA_CHORDS.length];
      if (s % 2 === 0) {
        chord.forEach((f, idx) => playNote(f, idx * 0.06, 2.2, 0.22));
      }
      const mel = SAKURA_MELODY[s % SAKURA_MELODY.length];
      playNote(mel, 0.15, 0.9, 0.28);
      if (s % 4 === 1) {
        playNote(mel * 1.25, 0.65, 0.8, 0.16);
      }
      stepRef.current += 1;
    };

    tick();
    synthTimerRef.current = setInterval(tick, 1300);
  }

  // Sync synth & YouTube playback state
  useEffect(() => {
    if (track.kind === "synth") {
      if (isPlaying) startSynth();
      else stopSynth();
    } else {
      stopSynth();
      if (activated) {
        sendYtCommand(isPlaying ? "playVideo" : "pauseVideo");
      }
    }
    return () => {
      if (track.kind === "synth") stopSynth();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, trackIdx, track.kind, activated]);

  // Sync volume & mute
  useEffect(() => {
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(
        muted ? 0 : (volume / 100) * 0.16,
        audioCtxRef.current.currentTime,
        0.05
      );
    }
    if (track.kind === "youtube" && activated) {
      sendYtCommand(muted ? "mute" : "unMute");
      sendYtCommand("setVolume", [volume]);
    }
  }, [volume, muted, track.kind, activated]);

  useEffect(() => {
    return () => {
      stopSynth();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
      }
    };
  }, []);

  function togglePlay() {
    if (!activated) setActivated(true);
    setIsPlaying((p) => !p);
  }

  function selectTrack(idx: number) {
    setTrackIdx(idx);
    setActivated(true);
    setIsPlaying(true);
  }

  function stepTrack(delta: number) {
    const next = (trackIdx + delta + ANIME_BGM_TRACKS.length) % ANIME_BGM_TRACKS.length;
    selectTrack(next);
  }

  return (
    <div className="relative">
      {/* Compact Navbar Spinning Disc / Equalizer Pill */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open Anime BGM Music Player"
        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-[1.5px] px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
          isPlaying
            ? "border-indigo-400 bg-indigo-50 text-indigo-800 shadow-[2px_2px_0_rgba(79,70,229,0.2)]"
            : minimalist
              ? "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
              : "border-slate-200 bg-white text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
        }`}
      >
        <Disc3
          className={`h-3.5 w-3.5 ${
            isPlaying ? "animate-spin text-indigo-600" : "text-pink-500"
          }`}
          style={{ animationDuration: "3.2s" }}
        />
        {isPlaying ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="hidden max-w-[92px] truncate sm:inline">{track.title}</span>
            <span className="inline-flex h-3 items-end gap-[2px]" aria-hidden="true">
              <span className="eq-bar w-[2px] rounded-full bg-indigo-600" />
              <span className="eq-bar eq-bar-2 w-[2px] rounded-full bg-pink-500" />
              <span className="eq-bar eq-bar-3 w-[2px] rounded-full bg-amber-500" />
            </span>
          </span>
        ) : (
          <span className="hidden sm:inline">Anime BGM</span>
        )}
      </button>

      {/* Persistent Floating Anime Study Radio Deck (moves offscreen when minimized so OOPIF never paints a ghost box while audio persists!) */}
      <div
        role={open ? "dialog" : undefined}
        aria-label="Anime Study BGM Radio"
        aria-hidden={!open}
        className={
          open
            ? "fixed top-[68px] right-3 z-50 w-[330px] max-w-[calc(100vw-1.5rem)] rounded-2xl border-2 border-slate-900 bg-white shadow-[5px_5px_0_#0F172A] sm:right-6"
            : "pointer-events-none fixed -left-[9999px] top-0 h-px w-px overflow-hidden opacity-0"
        }
      >
        {/* Deck Header */}
        <div className="campus-stripes flex items-center justify-between gap-2 rounded-t-2xl border-b border-slate-200 bg-indigo-50/80 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg border-[1.5px] border-slate-900 bg-pink-500 text-white">
              <Music2 className="h-3.5 w-3.5" />
            </span>
            <div>
              <div className="font-display text-sm font-extrabold text-slate-900">
                Anime Study Radio
              </div>
              <div className="text-[10.5px] font-semibold text-indigo-700">
                Plays continuously while you study
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Minimize music player"
            className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Now Playing Stage */}
        <div className="p-3.5">
          {/* Embedded YouTube mini-player (stays mounted while playing YouTube tracks) */}
          {track.kind === "youtube" && activated && track.videoId ? (
            <div className="mb-3 overflow-hidden rounded-xl border-[1.5px] border-slate-900 bg-slate-950">
              <div className="relative aspect-video w-full">
                <iframe
                  ref={iframeRef}
                  key={track.videoId}
                  src={`https://www.youtube-nocookie.com/embed/${track.videoId}?autoplay=1&enablejsapi=1&playsinline=1&loop=1&playlist=${track.videoId}&rel=0&modestbranding=1`}
                  title={track.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="absolute inset-0 h-full w-full border-0"
                />
              </div>
            </div>
          ) : (
            <div className="mb-3 flex items-center gap-3 rounded-xl border-[1.5px] border-slate-200 bg-gradient-to-r from-indigo-50 via-white to-pink-50 p-3">
              <div
                className={`grid h-12 w-12 flex-none place-items-center rounded-full border-2 border-slate-900 bg-slate-900 text-amber-300 ${
                  isPlaying ? "animate-spin" : ""
                }`}
                style={{ animationDuration: "4s" }}
              >
                <Disc3 className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-display text-sm font-extrabold text-slate-900">
                  {track.title}
                </div>
                <div className="truncate text-[11px] font-semibold text-indigo-700">
                  {track.anime}
                </div>
                <div className="text-[10.5px] font-medium text-slate-500">
                  {track.artist} · {track.mood}
                </div>
              </div>
            </div>
          )}

          {/* Transport Controls + Volume */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepTrack(-1)}
                aria-label="Previous anime song"
                className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-900 hover:bg-white cursor-pointer"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause music" : "Play anime music"}
                className="cel-btn-sm inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-extrabold text-white cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-white" /> Play
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => stepTrack(1)}
                aria-label="Next anime song"
                className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-900 hover:bg-white cursor-pointer"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "Unmute" : "Mute"}
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-rose-500" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                aria-label="Music volume"
                min={0}
                max={100}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  if (v > 0 && muted) setMuted(false);
                }}
                className="h-1.5 w-20 cursor-pointer accent-indigo-600"
              />
            </div>
          </div>

          {/* Playlist */}
          <div className="mt-3 max-h-48 space-y-1 overflow-y-auto border-t border-slate-100 pt-2.5">
            {ANIME_BGM_TRACKS.map((t, idx) => {
              const active = idx === trackIdx;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTrack(idx)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                    active
                      ? "border border-indigo-300 bg-indigo-50 text-indigo-950"
                      : "hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-extrabold">{t.title}</div>
                    <div className="truncate text-[10.5px] font-medium text-slate-500">
                      {t.anime}
                    </div>
                  </div>
                  <span
                    className={`flex-none rounded-md px-1.5 py-0.5 text-[9.5px] font-bold ${
                      t.kind === "synth"
                        ? "bg-emerald-100 text-emerald-800"
                        : active
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {active && isPlaying ? "Playing" : t.mood}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
