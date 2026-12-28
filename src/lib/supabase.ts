import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ProgressState } from "./types";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

let client: SupabaseClient | null = null;

export function isCloudEnabled(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabase(): SupabaseClient | null {
  if (!isCloudEnabled()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return client;
}

/**
 * Optional cloud sync: when NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
 * are set (and supabase/schema.sql is applied), student progress automatically mirrors
 * to Supabase keyed by an anonymous device ID (or authenticated user ID).
 */
export async function pushProgressToCloud(deviceId: string, state: ProgressState): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  try {
    await sb.from("joma_progress").upsert(
      {
        device_id: deviceId,
        xp: state.xp,
        streak: state.streak,
        best_streak: state.bestStreak,
        answered: state.answered,
        correct: state.correct,
        payload: {
          mistakes: state.mistakes.slice(-80),
          seenKeys: state.seenKeys.slice(-250),
          chapterStats: state.chapterStats,
          examHistory: state.examHistory.slice(-30),
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "device_id" }
    );
  } catch {
    // Graceful offline fallback — localStorage remains the source of truth
  }
}

export async function pullProgressFromCloud(deviceId: string): Promise<ProgressState | null> {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("joma_progress")
      .select("xp, streak, best_streak, answered, correct, payload")
      .eq("device_id", deviceId)
      .maybeSingle();
    if (error || !data) return null;
    const payload = (data.payload || {}) as Partial<ProgressState>;
    return {
      xp: Number(data.xp || 0),
      streak: Number(data.streak || 0),
      bestStreak: Number(data.best_streak || 0),
      answered: Number(data.answered || 0),
      correct: Number(data.correct || 0),
      mistakes: Array.isArray(payload.mistakes) ? payload.mistakes : [],
      seenKeys: Array.isArray(payload.seenKeys) ? payload.seenKeys : [],
      chapterStats: payload.chapterStats || {},
      examHistory: Array.isArray(payload.examHistory) ? payload.examHistory : [],
    };
  } catch {
    return null;
  }
}
