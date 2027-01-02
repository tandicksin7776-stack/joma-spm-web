"use client";

import { useCallback, useEffect, useState } from "react";
import {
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
  MALAYSIA_STATES,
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
  const [stateFilter, setStateFilter] = useState<string>("ALL");
  const [rows, setRows] = useState<StudentProfile[]>([]);
  const [overview, setOverview] = useState<CommunityOverview>({
    totalStudents: 0,
    totalAnswered: 0,
    totalXp: 0,
    stateRankings: [],
  });
  const [loadingBoard, setLoadingBoard] = useState(false);

  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState(myProfile?.display_name || "");
  const [studentState, setStudentState] = useState<string>(myProfile?.state || MALAYSIA_STATES[0]);
  const [schoolName, setSchoolName] = useState(myProfile?.school_name || "");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBoard = useCallback(async (selectedState: string) => {
    setLoadingBoard(true);
    try {
      const [lb, ov] = await Promise.all([
        fetchLeaderboard(selectedState, 50),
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
        setStudentState(myProfile.state);
        setSchoolName(myProfile.school_name);
      }
      await loadBoard(stateFilter);
    })();
    return () => {
      active = false;
    };
  }, [open, initialTab, myProfile, stateFilter, loadBoard]);

  if (!open) return null;

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      if (authMode === "signup") {
        if (!displayName.trim()) {
          setErrorMsg("Please enter a display name.");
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
          state: studentState,
          schoolName,
        });
        if (res.error) {
          setErrorMsg(res.error);
          return;
        }
        if (res.needsConfirmation) {
          setStatusMsg("Account created. Confirm your email inbox link, then sign in.");
          setAuthMode("signin");
          return;
        }
        if (res.user) {
          const meta = {
            display_name: displayName.trim(),
            state: studentState,
            school_name: schoolName.trim(),
          };
          const merged = await syncUserOnSignIn(res.user.id, progress, meta);
          const prof = await fetchMyProfile(res.user.id);
          onAuthChange(res.user, prof, merged);
          setStatusMsg("Account synced to cloud.");
          await loadBoard(stateFilter);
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
                state: prof.state,
                school_name: prof.school_name,
              }
            : {
                display_name:
                  displayName.trim() ||
                  (res.user.email ? res.user.email.split("@")[0] : "SPM Scholar"),
                state: studentState,
                school_name: schoolName.trim(),
              };
          const merged = await syncUserOnSignIn(res.user.id, progress, fallbackMeta);
          if (!prof) prof = await fetchMyProfile(res.user.id);
          onAuthChange(res.user, prof, merged);
          setStatusMsg("Signed in and progress synced.");
          await loadBoard(stateFilter);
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
        state: studentState,
        school_name: schoolName.trim(),
      };
      const { profile, error } = await upsertMyProfile(authUser.id, meta, progress);
      if (error) {
        setErrorMsg(error);
        return;
      }
      await pushUserProgressToCloud(authUser.id, progress, meta);
      onAuthChange(authUser, profile);
      setStatusMsg("Profile and progress synced.");
      await loadBoard(stateFilter);
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    try {
      await signOutStudent();
      onAuthChange(null, null);
      setStatusMsg("Signed out. Local progress remains on this device.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-3 backdrop-blur-[1px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="SPM Leaderboard and Cloud Sync"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl animate-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-stone-900">
              Leaderboard &amp; Cloud Sync
            </h2>
            <p className="text-xs text-stone-500">
              Malaysia SPM rankings and multi-device progress backup.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 border-b border-stone-200 bg-[#FAF9F6] p-1.5">
          <button
            type="button"
            onClick={() => setTab("leaderboard")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === "leaderboard"
                ? "bg-white text-stone-900 shadow-2xs"
                : "text-stone-500 hover:text-stone-800"
            }`}
          >
            <Trophy className="h-3.5 w-3.5" /> Leaderboard
          </button>
          <button
            type="button"
            onClick={() => setTab("account")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === "account"
                ? "bg-white text-stone-900 shadow-2xs"
                : "text-stone-500 hover:text-stone-800"
            }`}
          >
            <Cloud className="h-3.5 w-3.5" />
            {authUser ? "Account (Synced)" : "Sign In / Sync"}
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {tab === "leaderboard" ? (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3">
                  <div className="font-mono text-lg font-bold text-stone-900">
                    {overview.totalStudents}
                  </div>
                  <div className="text-[11px] text-stone-500">Students</div>
                </div>
                <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3">
                  <div className="font-mono text-lg font-bold text-stone-900">
                    {overview.totalAnswered.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500">Solved</div>
                </div>
                <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3">
                  <div className="font-mono text-lg font-bold text-stone-900">
                    {overview.totalXp.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-stone-500">Total XP</div>
                </div>
              </div>

              {!authUser && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FAF9F6] px-4 py-3">
                  <div className="text-xs text-stone-700">
                    Sign in to sync your{" "}
                    <strong className="font-mono text-stone-900">{progress.xp} XP</strong> across
                    devices and appear on the leaderboard.
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("account")}
                    className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer"
                  >
                    Sign in
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setStateFilter("ALL")}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                      stateFilter === "ALL"
                        ? "border-stone-900 bg-stone-900 text-white"
                        : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                    }`}
                  >
                    All States
                  </button>
                  {MALAYSIA_STATES.slice(0, 6).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStateFilter(st)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                        stateFilter === st
                          ? "border-stone-900 bg-stone-900 text-white"
                          : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void loadBoard(stateFilter)}
                  disabled={loadingBoard}
                  className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-600 hover:border-stone-400 cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingBoard ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>

              {loadingBoard ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-stone-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading rankings...
                </div>
              ) : rows.length === 0 ? (
                <div className="rounded-lg border border-dashed border-stone-300 bg-[#FAF9F6] p-8 text-center">
                  <Users className="mx-auto h-6 w-6 text-stone-400" />
                  <div className="mt-2 text-sm font-semibold text-stone-800">
                    No students ranked yet for {stateFilter === "ALL" ? "Malaysia" : stateFilter}
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    Create a free student account to claim the first spot.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("account")}
                    className="mt-3 rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 cursor-pointer"
                  >
                    Create account
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-stone-100 rounded-lg border border-stone-200 bg-white">
                  {rows.map((r, idx) => {
                    const isMe = authUser?.id === r.user_id;
                    const acc = r.answered > 0 ? Math.round((r.correct / r.answered) * 100) : 0;
                    return (
                      <div
                        key={r.user_id}
                        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                          isMe ? "bg-teal-50/50" : ""
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="font-mono w-7 text-xs font-semibold text-stone-400">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-semibold text-stone-900">
                                {r.display_name}
                              </span>
                              {isMe && (
                                <span className="rounded bg-stone-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              {r.state}
                              {r.school_name ? ` · ${r.school_name}` : ""}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 font-mono text-xs">
                          <span className="text-stone-500">{acc}%</span>
                          <span className="font-semibold text-stone-900">
                            {r.xp.toLocaleString()} XP
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : authUser ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="flex items-center gap-3">
                  <UserCheck className="h-5 w-5 text-emerald-700" />
                  <div>
                    <div className="text-sm font-semibold text-stone-900">
                      {myProfile?.display_name || "SPM Scholar"}
                    </div>
                    <div className="text-xs text-stone-600">{authUser.email} · Cloud sync on</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-rose-300 hover:text-rose-700 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
              </div>

              <form
                onSubmit={(e) => void handleSaveProfile(e)}
                className="space-y-3 rounded-lg border border-stone-200 bg-[#FAF9F6] p-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-600">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-600">State</label>
                    <select
                      value={studentState}
                      onChange={(e) => setStudentState(e.target.value)}
                      className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                    >
                      {MALAYSIA_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    School Name (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="e.g., SMK Subang Utama"
                    className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Save &amp; sync
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 rounded-lg border border-stone-200 bg-[#FAF9F6] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setErrorMsg(null);
                  }}
                  className={`rounded-md py-1.5 text-xs font-semibold transition cursor-pointer ${
                    authMode === "signup"
                      ? "bg-white text-stone-900 shadow-2xs"
                      : "text-stone-500"
                  }`}
                >
                  Create account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signin");
                    setErrorMsg(null);
                  }}
                  className={`rounded-md py-1.5 text-xs font-semibold transition cursor-pointer ${
                    authMode === "signin"
                      ? "bg-white text-stone-900 shadow-2xs"
                      : "text-stone-500"
                  }`}
                >
                  Sign in
                </button>
              </div>

              <form
                onSubmit={(e) => void handleAuthSubmit(e)}
                className="space-y-3 rounded-lg border border-stone-200 bg-white p-4"
              >
                {authMode === "signup" && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-stone-600">
                        Display Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g., Aiman F5"
                        className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-stone-600">State</label>
                      <select
                        value={studentState}
                        onChange={(e) => setStudentState(e.target.value)}
                        className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                      >
                        {MALAYSIA_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-stone-600">
                        School Name (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="e.g., SMK Subang Utama"
                        className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-600">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.com"
                      className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-600">Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cloud className="h-3.5 w-3.5" />}
                  {authMode === "signup" ? "Create account & sync" : "Sign in & restore"}
                </button>
              </form>
            </div>
          )}

          {statusMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
