import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ProgressState } from "./types";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const SIME_DARBY_TOWNSHIPS = [
  "City of Elmina",
  "Bandar Bukit Raja",
  "Ara Damansara",
  "Subang Jaya City Centre",
  "Serenia City",
  "Bandar Ainsdale",
  "Nilai Impian",
  "KLGCC / Bukit Kiara",
  "KL East / Melawati",
  "Other Malaysia",
] as const;

export interface StudentProfile {
  user_id: string;
  display_name: string;
  township: string;
  school_name: string;
  xp: number;
  streak: number;
  best_streak: number;
  answered: number;
  correct: number;
  mock_exams: number;
  updated_at?: string;
}

export interface AuthUserInfo {
  id: string;
  email: string | null;
}

export interface CommunityOverview {
  totalStudents: number;
  totalAnswered: number;
  totalXp: number;
  townshipRankings: Array<{ township: string; students: number; totalXp: number }>;
}

let client: SupabaseClient | null = null;

export function isCloudEnabled(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

export function getSupabase(): SupabaseClient | null {
  if (!isCloudEnabled()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

export async function getCurrentAuthUser(): Promise<AuthUserInfo | null> {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb.auth.getUser();
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email ?? null };
  } catch {
    return null;
  }
}

export async function signUpStudent(params: {
  email: string;
  password: string;
  displayName: string;
  township: string;
  schoolName: string;
}): Promise<{ user: AuthUserInfo | null; needsConfirmation: boolean; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { user: null, needsConfirmation: false, error: "Supabase is not configured." };
  const { data, error } = await sb.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: {
        display_name: params.displayName.trim().slice(0, 40),
        township: params.township.trim().slice(0, 60),
        school_name: params.schoolName.trim().slice(0, 80),
      },
    },
  });
  if (error) {
    return { user: null, needsConfirmation: false, error: error.message };
  }
  if (!data.session && data.user) {
    return {
      user: { id: data.user.id, email: data.user.email ?? null },
      needsConfirmation: true,
    };
  }
  return {
    user: data.user ? { id: data.user.id, email: data.user.email ?? null } : null,
    needsConfirmation: false,
  };
}

export async function signInStudent(
  email: string,
  password: string
): Promise<{ user: AuthUserInfo | null; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { user: null, error: "Supabase is not configured." };
  const { data, error } = await sb.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) return { user: null, error: error.message };
  return {
    user: data.user ? { id: data.user.id, email: data.user.email ?? null } : null,
  };
}

export async function signOutStudent(): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  try {
    await sb.auth.signOut();
  } catch {
    // Ignore sign-out errors
  }
}

export async function fetchMyProfile(userId: string): Promise<StudentProfile | null> {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("student_profiles")
      .select(
        "user_id, display_name, township, school_name, xp, streak, best_streak, answered, correct, mock_exams, updated_at"
      )
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !data) return null;
    return data as StudentProfile;
  } catch {
    return null;
  }
}

export async function upsertMyProfile(
  userId: string,
  meta: { display_name: string; township: string; school_name: string },
  state: ProgressState
): Promise<{ profile: StudentProfile | null; error?: string }> {
  const sb = getSupabase();
  if (!sb) return { profile: null, error: "Supabase is not configured." };
  const safeAnswered = Math.max(0, Math.floor(state.answered));
  const safeCorrect = Math.max(0, Math.min(safeAnswered, Math.floor(state.correct)));
  const row = {
    user_id: userId,
    display_name: meta.display_name.trim().slice(0, 40) || "SPM Scholar",
    township: meta.township.trim().slice(0, 60) || "Other Malaysia",
    school_name: meta.school_name.trim().slice(0, 80),
    xp: Math.max(0, Math.floor(state.xp)),
    streak: Math.max(0, Math.floor(state.streak)),
    best_streak: Math.max(0, Math.floor(state.bestStreak)),
    answered: safeAnswered,
    correct: safeCorrect,
    mock_exams: Array.isArray(state.examHistory) ? state.examHistory.length : 0,
  };
  const { data, error } = await sb
    .from("student_profiles")
    .upsert(row, { onConflict: "user_id" })
    .select(
      "user_id, display_name, township, school_name, xp, streak, best_streak, answered, correct, mock_exams, updated_at"
    )
    .single();
  if (error) return { profile: null, error: error.message };
  return { profile: data as StudentProfile };
}

export async function pushUserProgressToCloud(
  userId: string,
  state: ProgressState,
  profileMeta?: { display_name: string; township: string; school_name: string } | null
): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const safeAnswered = Math.max(0, Math.floor(state.answered));
  const safeCorrect = Math.max(0, Math.min(safeAnswered, Math.floor(state.correct)));
  try {
    const { error } = await sb.from("student_progress").upsert(
      {
        user_id: userId,
        xp: Math.max(0, Math.floor(state.xp)),
        streak: Math.max(0, Math.floor(state.streak)),
        best_streak: Math.max(0, Math.floor(state.bestStreak)),
        answered: safeAnswered,
        correct: safeCorrect,
        payload: {
          mistakes: state.mistakes.slice(-80),
          seenKeys: state.seenKeys.slice(-250),
          chapterStats: state.chapterStats,
          examHistory: state.examHistory.slice(-30),
        },
      },
      { onConflict: "user_id" }
    );
    if (error) return false;

    // Also keep public leaderboard profile stats fresh
    if (profileMeta) {
      await upsertMyProfile(userId, profileMeta, state);
    } else {
      await sb
        .from("student_profiles")
        .update({
          xp: Math.max(0, Math.floor(state.xp)),
          streak: Math.max(0, Math.floor(state.streak)),
          best_streak: Math.max(0, Math.floor(state.bestStreak)),
          answered: safeAnswered,
          correct: safeCorrect,
          mock_exams: Array.isArray(state.examHistory) ? state.examHistory.length : 0,
        })
        .eq("user_id", userId);
    }
    return true;
  } catch {
    return false;
  }
}

export async function pullUserProgressFromCloud(userId: string): Promise<ProgressState | null> {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("student_progress")
      .select("xp, streak, best_streak, answered, correct, payload")
      .eq("user_id", userId)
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
      chapterStats: payload.chapterStats && typeof payload.chapterStats === "object" ? payload.chapterStats : {},
      examHistory: Array.isArray(payload.examHistory) ? payload.examHistory : [],
    };
  } catch {
    return null;
  }
}

export async function fetchLeaderboard(
  township?: string,
  limit = 50
): Promise<StudentProfile[]> {
  const sb = getSupabase();
  if (!sb) return [];
  try {
    let query = sb
      .from("student_profiles")
      .select(
        "user_id, display_name, township, school_name, xp, streak, best_streak, answered, correct, mock_exams, updated_at"
      )
      .order("xp", { ascending: false })
      .order("best_streak", { ascending: false })
      .limit(limit);

    if (township && township !== "ALL") {
      query = query.eq("township", township);
    }
    const { data, error } = await query;
    if (error || !data) return [];
    return data as StudentProfile[];
  } catch {
    return [];
  }
}

export async function fetchCommunityOverview(): Promise<CommunityOverview> {
  const sb = getSupabase();
  if (!sb) {
    return { totalStudents: 0, totalAnswered: 0, totalXp: 0, townshipRankings: [] };
  }
  try {
    const { data, error } = await sb
      .from("student_profiles")
      .select("township, xp, answered")
      .limit(500);
    if (error || !data) {
      return { totalStudents: 0, totalAnswered: 0, totalXp: 0, townshipRankings: [] };
    }
    const rows = data as Array<{ township: string; xp: number; answered: number }>;
    let totalAnswered = 0;
    let totalXp = 0;
    const byTownship = new Map<string, { students: number; totalXp: number }>();
    for (const r of rows) {
      totalAnswered += Number(r.answered || 0);
      totalXp += Number(r.xp || 0);
      const t = r.township || "Other Malaysia";
      const cur = byTownship.get(t) || { students: 0, totalXp: 0 };
      cur.students += 1;
      cur.totalXp += Number(r.xp || 0);
      byTownship.set(t, cur);
    }
    const townshipRankings = Array.from(byTownship.entries())
      .map(([township, st]) => ({ township, ...st }))
      .sort((a, b) => b.totalXp - a.totalXp)
      .slice(0, 5);
    return {
      totalStudents: rows.length,
      totalAnswered,
      totalXp,
      townshipRankings,
    };
  } catch {
    return { totalStudents: 0, totalAnswered: 0, totalXp: 0, townshipRankings: [] };
  }
}
