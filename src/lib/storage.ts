import { pullProgressFromCloud, pushProgressToCloud } from "./supabase";
import type { ProgressState } from "./types";

const STORAGE_KEY = "joma_spm_progress_v1";
const DEVICE_KEY = "joma_spm_device_id_v1";

export const DEFAULT_PROGRESS: ProgressState = {
  xp: 0,
  streak: 0,
  bestStreak: 0,
  answered: 0,
  correct: 0,
  mistakes: [],
  seenKeys: [],
  chapterStats: {},
  examHistory: [],
};

export function getDeviceId(): string {
  if (typeof window === "undefined") return "ssr";
  let id = window.localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = `stu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function loadProgress(): ProgressState {
  if (typeof window === "undefined") return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      xp: Number(parsed.xp || 0),
      streak: Number(parsed.streak || 0),
      bestStreak: Number(parsed.bestStreak || 0),
      answered: Number(parsed.answered || 0),
      correct: Number(parsed.correct || 0),
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      seenKeys: Array.isArray(parsed.seenKeys) ? parsed.seenKeys : [],
      chapterStats: parsed.chapterStats && typeof parsed.chapterStats === "object" ? parsed.chapterStats : {},
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;

export function saveProgress(state: ProgressState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded — trim seenKeys and retry
    try {
      const trimmed = { ...state, seenKeys: state.seenKeys.slice(-100), mistakes: state.mistakes.slice(-60) };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore
    }
  }
  // Debounced optional Supabase mirror
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    void pushProgressToCloud(getDeviceId(), state);
  }, 1500);
}

export async function hydrateFromCloudIfNewer(local: ProgressState): Promise<ProgressState | null> {
  const remote = await pullProgressFromCloud(getDeviceId());
  if (!remote) return null;
  if (remote.xp > local.xp || remote.answered > local.answered) {
    saveProgress(remote);
    return remote;
  }
  return null;
}

export function chapterStatKey(slug: string, form: string, chapter: string): string {
  return `${slug}|${form}|${chapter}`;
}
