"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Cloud,
  Loader2,
  LogOut,
  RefreshCw,
  Trophy,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  SIME_DARBY_TOWNSHIPS,
  fetchCommunityOverview,
  fetchLeaderboard,
  fetchMyProfile,
  pushUserProgressToCloud,
  signInStudent,
  signOutStudent,
  signUpStudent,
  upsertMyProfile,
  type AuthUserInfo,
  type CommunityOverview,
  type StudentProfile,
} from "@/lib/supabase";
import { syncUserOnSignIn } from "@/lib/storage";
import type { ProgressState } from "@/lib/types";

interface CommunityModalProps {
  open: boolean;
  initialTab: "leaderboard" | "account";
  authUser: AuthUserInfo | null;
  myProfile: StudentProfile | null;
  progress: ProgressState;
  onClose: () => void;
  onAuthChange: (
    user: AuthUserInfo | null,
    profile: StudentProfile | null,
    mergedProgress?: ProgressState
  ) => void;
}

export function CommunityModal({
  open,
  initialTab,
  authUser,
  myProfile,
  progress,
  onClose,
  onAuthChange,
}: CommunityModalProps) {
  const [tab, setTab] = useState<"leaderboard" | "account">(initialTab);
  const [townshipFilter, setTownshipFilter] = useState<string>("ALL");
  const [rows, setRows] = useState<StudentProfile[]>([]);
  const [overview, setOverview] = useState<CommunityOverview>({
    totalStudents: 0,
    totalAnswered: 0,
    totalXp: 0,
    townshipRankings: [],
  });
  const [loadingBoard, setLoadingBoard] = useState(false);

  // Auth form state
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState(myProfile?.display_name || "");
  const [township, setTownship] = useState<string>(myProfile?.township || SIME_DARBY_TOWNSHIPS[0]);
  const [schoolName, setSchoolName] = useState(myProfile?.school_name || "");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBoard = useCallback(async (selectedTownship: string) => {
    setLoadingBoard(true);
    try {
      const [lb, ov] = await Promise.all([
        fetchLeaderboard(selectedTownship, 50),
        fetchCommunityOverview(),
      ]);
      setRows(lb);
      setOverview(ov);
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      setTab(initialTab);
      if (myProfile) {
        setDisplayName(myProfile.display_name);
        setTownship(myProfile.township);
        setSchoolName(myProfile.school_name);
      }
      await loadBoard(townshipFilter);
    })();
    return () => {
      active = false;
    };
  }, [open, initialTab, myProfile, townshipFilter, loadBoard]);

  if (!open) return null;

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      if (authMode === "signup") {
        if (!displayName.trim()) {
          setErrorMsg("Please enter a student display name (e.g., Aiman F5).");
          return;
        }
        if (password.length < 6) {
          setErrorMsg("Password must be at least 6 characters.");
          return;
        }
        const res = await signUpStudent({
          email,
          password,
          displayName,
          township,
          schoolName,
        });
        if (res.error) {
          setErrorMsg(res.error);
          return;
        }
        if (res.needsConfirmation) {
          setStatusMsg(
            "Account created! Please check your email inbox to confirm your link, then sign in here."
          );
          setAuthMode("signin");
          return;
        }
        if (res.user) {
          const meta = {
            display_name: displayName.trim(),
            township,
            school_name: schoolName.trim(),
          };
          const merged = await syncUserOnSignIn(res.user.id, progress, meta);
          const prof = await fetchMyProfile(res.user.id);
          onAuthChange(res.user, prof, merged);
          setStatusMsg("Signed up & synced to Supabase Cloud! You are live on the leaderboard.");
          await loadBoard(townshipFilter);
        }
      } else {
        const res = await signInStudent(email, password);
        if (res.error) {
          setErrorMsg(res.error);
          return;
        }
        if (res.user) {
          let prof = await fetchMyProfile(res.user.id);
          const fallbackMeta = prof
            ? {
                display_name: prof.display_name,
                township: prof.township,
                school_name: prof.school_name,
              }
            : {
                display_name:
                  displayName.trim() ||
                  (res.user.email ? res.user.email.split("@")[0] : "SPM Scholar"),
                township,
                school_name: schoolName.trim(),
              };
          const merged = await syncUserOnSignIn(res.user.id, progress, fallbackMeta);
          if (!prof) prof = await fetchMyProfile(res.user.id);
          onAuthChange(res.user, prof, merged);
          setStatusMsg("Welcome back! Progress synced from Supabase Cloud.");
          await loadBoard(townshipFilter);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!authUser) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const meta = {
        display_name: displayName.trim() || "SPM Scholar",
        township,
        school_name: schoolName.trim(),
      };
      const { profile, error } = await upsertMyProfile(authUser.id, meta, progress);
      if (error) {
        setErrorMsg(error);
        return;
      }
      await pushUserProgressToCloud(authUser.id, progress, meta);
      onAuthChange(authUser, profile);
      setStatusMsg("Profile & progress synced to Supabase Cloud!");
      await loadBoard(townshipFilter);
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    try {
      await signOutStudent();
      onAuthChange(null, null);
      setStatusMsg("Signed out. Your local progress remains saved on this device.");
    } finally {
      setBusy(false);
    }
  }

  const rankBadge = (idx: number) => {
    if (idx === 0) return "🥇";
    if (idx === 1) return "🥈";
    if (idx === 2) return "🥉";
    return `#${idx + 1}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Township Leaderboard and Supabase Cloud Sync"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#4338ca] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/25 bg-white/15">
              <Trophy className="h-5 w-5 text-amber-200" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-tight">
                Township Community &amp; Cloud Sync
              </h2>
              <p className="text-xs text-indigo-200">
                Powered by Supabase Postgres · Multi-device sync &amp; Sime Darby Township Leaderboard
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close community modal"
            className="grid h-9 w-9 place-items-center rounded-xl text-indigo-100 transition hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-slate-200 bg-slate-50 p-2">
          <button
            type="button"
            onClick={() => setTab("leaderboard")}
            className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
              tab === "leaderboard"
                ? "bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200"
                : "text-slate-600 hover:text-indigo-700"
            }`}
          >
            <Trophy className="h-3.5 w-3.5" /> Township Leaderboard
          </button>
          <button
            type="button"
            onClick={() => setTab("account")}
            className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
              tab === "account"
                ? "bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200"
                : "text-slate-600 hover:text-indigo-700"
            }`}
          >
            <Cloud className="h-3.5 w-3.5" />
            {authUser ? "Cloud Account (Synced)" : "Sign In & Cloud Sync"}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {tab === "leaderboard" ? (
            <>
              {/* Live Supabase Community Stats */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3 text-center">
                  <div className="font-display text-xl font-extrabold text-indigo-900">
                    {overview.totalStudents}
                  </div>
                  <div className="text-[10.5px] font-bold tracking-wide text-indigo-700 uppercase">
                    Synced Students
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3 text-center">
                  <div className="font-display text-xl font-extrabold text-emerald-900">
                    {overview.totalAnswered.toLocaleString()}
                  </div>
                  <div className="text-[10.5px] font-bold tracking-wide text-emerald-700 uppercase">
                    Questions Solved
                  </div>
                </div>
                <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-3 text-center">
                  <div className="font-display text-xl font-extrabold text-amber-900">
                    {overview.totalXp.toLocaleString()}
                  </div>
                  <div className="text-[10.5px] font-bold tracking-wide text-amber-700 uppercase">
                    Community XP
                  </div>
                </div>
              </div>

              {/* Top Townships Mini Strip */}
              {overview.townshipRankings.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-slate-600 uppercase">
                    <Building2 className="h-3.5 w-3.5 text-indigo-600" /> Top Townships by Total XP
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {overview.townshipRankings.map((tr, i) => (
                      <button
                        key={tr.township}
                        type="button"
                        onClick={() => setTownshipFilter(tr.township)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-2xs transition hover:border-indigo-400 cursor-pointer"
                      >
                        <span>{rankBadge(i)}</span>
                        <span>{tr.township}</span>
                        <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-700">
                          {tr.totalXp.toLocaleString()} XP
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Guest CTA */}
              {!authUser && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3">
                  <div className="text-xs font-semibold text-indigo-950">
                    <strong className="font-extrabold">Join your township on the board!</strong>{" "}
                    Sign in free to sync your {progress.xp} XP across devices and represent your school.
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("account")}
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-indigo-700 cursor-pointer"
                  >
                    Sign In / Join Free →
                  </button>
                </div>
              )}

              {/* Filter + Refresh */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTownshipFilter("ALL")}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition cursor-pointer ${
                      townshipFilter === "ALL"
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
                    }`}
                  >
                    All Townships
                  </button>
                  {SIME_DARBY_TOWNSHIPS.slice(0, 6).map((tw) => (
                    <button
                      key={tw}
                      type="button"
                      onClick={() => setTownshipFilter(tw)}
                      className={`rounded-full border px-3 py-1 text-xs font-bold transition cursor-pointer ${
                        townshipFilter === tw
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
                      }`}
                    >
                      {tw}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void loadBoard(townshipFilter)}
                  disabled={loadingBoard}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingBoard ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              {/* Leaderboard List */}
              {loadingBoard ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                  Loading live Supabase leaderboard…
                </div>
              ) : rows.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                  <Users className="mx-auto h-8 w-8 text-slate-400" />
                  <div className="mt-2 text-sm font-extrabold text-slate-800">
                    Be the first SPM scholar from{" "}
                    {townshipFilter === "ALL" ? "Malaysia" : townshipFilter}!
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Create a free student account in 10 seconds to claim the #1 spot on Supabase.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("account")}
                    className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
                  >
                    Claim #1 Spot →
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {rows.map((r, idx) => {
                    const isMe = authUser?.id === r.user_id;
                    const acc = r.answered > 0 ? Math.round((r.correct / r.answered) * 100) : 0;
                    return (
                      <div
                        key={r.user_id}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                          isMe
                            ? "border-indigo-400 bg-indigo-50/70 ring-1 ring-indigo-300"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-slate-100 text-sm font-extrabold text-slate-800">
                            {rankBadge(idx)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-extrabold text-slate-900">
                                {r.display_name}
                              </span>
                              {isMe && (
                                <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-700">
                                📍 {r.township}
                              </span>
                              {r.school_name && <span className="truncate">· {r.school_name}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 text-right text-xs">
                          <div>
                            <div className="font-extrabold text-slate-800">🎯 {acc}%</div>
                            <div className="text-[10px] font-semibold text-slate-400">
                              {r.answered} Qs
                            </div>
                          </div>
                          <div>
                            <div className="font-extrabold text-amber-600">🔥 {r.best_streak}</div>
                            <div className="text-[10px] font-semibold text-slate-400">Streak</div>
                          </div>
                          <div className="min-w-[68px] rounded-xl bg-indigo-600 px-2.5 py-1.5 text-center text-white">
                            <div className="font-display text-sm font-extrabold">
                              {r.xp.toLocaleString()}
                            </div>
                            <div className="text-[9px] font-bold tracking-wider text-indigo-100 uppercase">
                              XP
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : authUser ? (
            /* Signed-in Cloud Profile & Sync Editor */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-600 text-white">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-emerald-950">
                      Cloud Sync Active · {myProfile?.display_name || "SPM Scholar"}
                    </div>
                    <div className="text-xs font-medium text-emerald-800">
                      {authUser.email} · All XP, streaks, mistakes &amp; mock exams sync automatically
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>

              <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-xs font-extrabold tracking-wider text-slate-600 uppercase">
                  Public Leaderboard Profile
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Aiman F5"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Township / Community
                    </label>
                    <select
                      value={township}
                      onChange={(e) => setTownship(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      {SIME_DARBY_TOWNSHIPS.map((tw) => (
                        <option key={tw} value={tw}>
                          {tw}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    School Name (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="e.g., SMK Subang Utama"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Save Profile &amp; Sync Now
                </button>
              </form>
            </div>
          ) : (
            /* Sign Up / Sign In Form */
            <div className="space-y-4">
              <div className="flex gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setErrorMsg(null);
                  }}
                  className={`flex-1 rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                    authMode === "signup"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-indigo-700"
                  }`}
                >
                  Create Free Student Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signin");
                    setErrorMsg(null);
                  }}
                  className={`flex-1 rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                    authMode === "signin"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-indigo-700"
                  }`}
                >
                  Sign In Existing Account
                </button>
              </div>

              <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                {authMode === "signup" && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Student Display Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g., Aiman F5"
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Township / Community
                      </label>
                      <select
                        value={township}
                        onChange={(e) => setTownship(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      >
                        {SIME_DARBY_TOWNSHIPS.map((tw) => (
                          <option key={tw} value={tw}>
                            {tw}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        School Name (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="e.g., SMK Subang Utama"
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.com"
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-extrabold text-white shadow-md shadow-indigo-600/25 transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Cloud className="h-4 w-4" />}
                  {authMode === "signup"
                    ? "Create Account & Sync Progress"
                    : "Sign In & Restore Progress"}
                </button>
                <p className="text-center text-[11px] text-slate-500">
                  Secured by Supabase Auth &amp; Row-Level Security (RLS). Your email is never shown on the leaderboard.
                </p>
              </form>
            </div>
          )}

          {statusMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
              ✅ {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
              ⚠️ {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
