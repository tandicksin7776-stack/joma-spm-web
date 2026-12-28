import {
  pullUserProgressFromCloud,
  pushUserProgressToCloud,
  type StudentProfile,
} from "./supabase";
import type { ProgressState } from "./types";

const STORAGE_KEY = "joma_spm_progress_v1";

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
      chapterStats:
        parsed.chapterStats && typeof parsed.chapterStats === "object" ? parsed.chapterStats : {},
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;

export function saveProgress(
  state: ProgressState,
  cloudUser?: { id: string; profile?: StudentProfile | null } | null
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    try {
      const trimmed = {
        ...state,
        seenKeys: state.seenKeys.slice(-100),
        mistakes: state.mistakes.slice(-60),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors
    }
  }
  if (cloudUser?.id) {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      void pushUserProgressToCloud(
        cloudUser.id,
        state,
        cloudUser.profile
          ? {
              display_name: cloudUser.profile.display_name,
              township: cloudUser.profile.township,
              school_name: cloudUser.profile.school_name,
            }
          : null
      );
    }, 1200);
  }
}

/**
 * Safely merges local guest progress with remote cloud progress so signing in
 * on any device never loses XP, mistakes, exam history, or chapter mastery.
 */
export function mergeProgress(local: ProgressState, remote: ProgressState): ProgressState {
  const preferRemote = remote.xp > local.xp || remote.answered > local.answered;
  const seenSet = new Set([...remote.seenKeys, ...local.seenKeys]);
  const mistakeMap = new Map(remote.mistakes.map((m) => [m.key, m]));
  for (const m of local.mistakes) {
    if (!mistakeMap.has(m.key)) mistakeMap.set(m.key, m);
  }
  const examMap = new Map(remote.examHistory.map((e) => [e.id, e]));
  for (const e of local.examHistory) {
    if (!examMap.has(e.id)) examMap.set(e.id, e);
  }
  const chapterStats: ProgressState["chapterStats"] = { ...remote.chapterStats };
  for (const [k, st] of Object.entries(local.chapterStats)) {
    const cur = chapterStats[k];
    if (!cur || st.answered > cur.answered) {
      chapterStats[k] = st;
    }
  }
  return {
    xp: Math.max(local.xp, remote.xp),
    streak: preferRemote ? remote.streak : local.streak,
    bestStreak: Math.max(local.bestStreak, remote.bestStreak),
    answered: Math.max(local.answered, remote.answered),
    correct: Math.max(local.correct, remote.correct),
    mistakes: Array.from(mistakeMap.values()).slice(-80),
    seenKeys: Array.from(seenSet).slice(-250),
    chapterStats,
    examHistory: Array.from(examMap.values())
      .sort((a, b) => b.date - a.date)
      .slice(0, 30),
  };
}

export async function syncUserOnSignIn(
  userId: string,
  local: ProgressState,
  profileMeta?: { display_name: string; township: string; school_name: string } | null
): Promise<ProgressState> {
  const remote = await pullUserProgressFromCloud(userId);
  const merged = remote ? mergeProgress(local, remote) : local;
  saveProgress(merged);
  await pushUserProgressToCloud(userId, merged, profileMeta);
  return merged;
}

export function chapterStatKey(slug: string, form: string, chapter: string): string {
  return `${slug}|${form}|${chapter}`;
}
