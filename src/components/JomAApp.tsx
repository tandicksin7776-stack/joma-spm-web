"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Calendar,
  Cloud,
  Flame,
  FlaskConical,
  Home,
  MessageSquare,
  Mic,
  Pause,
  Pin,
  Play,
  Star,
  Timer,
  Trophy,
  X,
} from "lucide-react";
import { ORAL_PROMPTS, type OralPromptSet } from "@/data/oralPrompts";
import { PAPER3_LABS, type Paper3Lab } from "@/data/paper3Labs";
import { getScholarRank, getTotalAcademyStars } from "@/lib/campusRank";
import type { CompressedImage } from "@/lib/image";
import {
  buildPageTokenMap,
  fetchSubjectNotes,
  fetchSubjectQuestions,
  formatCountdown,
  getNotesList,
  makeMcqSet,
  pickSubjective,
} from "@/lib/data";
import { markSubjectiveOffline, normalizeQKey } from "@/lib/grader";
import { extractPdfPages } from "@/lib/pdf";
import {
  DEFAULT_PROGRESS,
  chapterStatKey,
  loadProgress,
  saveProgress,
  syncUserOnSignIn,
} from "@/lib/storage";
import {
  fetchMyProfile,
  getCurrentAuthUser,
  isCloudEnabled,
  type AuthUserInfo,
  type StudentProfile,
} from "@/lib/supabase";
import type {
  ChapterNote,
  Difficulty,
  ExamRecord,
  Letter,
  LoadedPdf,
  Manifest,
  MarkResult,
  McqQuestion,
  NavTab,
  PracticeMode,
  ProgressState,
  SubjectMeta,
} from "@/lib/types";
import { AnimeBgmPlayer, type AnimeBgmPlayerHandle } from "./AnimeBgmPlayer";
import { CommunityModal } from "./CommunityModal";
import { GeminiChatSidebar, type PinnedQuestionContext } from "./GeminiChatSidebar";
import { MasteryModal } from "./MasteryModal";
import { MistakesView } from "./MistakesView";
import { MockExamView } from "./MockExamView";
import { NotesView } from "./NotesView";
import { OralTestView } from "./OralTestView";
import { Paper3LabView } from "./Paper3LabView";
import { type ActiveQuizSession, PracticeView } from "./PracticeView";
import { StudyPlanModal } from "./StudyPlanModal";

interface JomAAppProps {
  manifest: Manifest;
}

export function JomAApp({ manifest }: JomAAppProps) {
  const subjects = manifest.subjects;
  const [activeTab, setActiveTab] = useState<NavTab>("practice");

  // Campus Hub -> Subject Chapter Picker -> Minimalist Quiz state
  const [subjectSlug, setSubjectSlug] = useState<string>(subjects[0].slug);
  const [subjectStudioOpen, setSubjectStudioOpen] = useState<boolean>(false);
  const subject: SubjectMeta =
    subjects.find((s) => s.slug === subjectSlug) || subjects[0];
  const [form, setForm] = useState<string>(
    subject.forms.includes("Form 4") ? "Form 4" : subject.forms[0]
  );
  const [chapter, setChapter] = useState<string>("");
  const [count, setCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<Difficulty>("All");
  const [source, setSource] = useState<"syllabus" | "textbook">("syllabus");
  const [topic, setTopic] = useState<string>("");

  // Client-side DELIMa PDF state
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfMeta, setPdfMeta] = useState<LoadedPdf | null>(null);
  const [pageFrom, setPageFrom] = useState<number>(1);
  const [pageTo, setPageTo] = useState<number>(10);

  // Focus Domain (25m) live study timer + BGM ref
  const [focusDurationMin, setFocusDurationMin] = useState<number>(25);
  const [focusRemaining, setFocusRemaining] = useState<number>(25 * 60);
  const [focusRunning, setFocusRunning] = useState<boolean>(false);
  const [focusPlayBgm, setFocusPlayBgm] = useState<boolean>(true);
  const bgmRef = useRef<AnimeBgmPlayerHandle | null>(null);
  const [mockExamRunning, setMockExamRunning] = useState<boolean>(false);

  // Active Practice session state
  const [session, setSession] = useState<ActiveQuizSession | null>(null);
  const [answers, setAnswers] = useState<Record<number, Letter>>({});
  const [elapsedDone, setElapsedDone] = useState<number | null>(null);
  const [markResult, setMarkResult] = useState<MarkResult | null>(null);
  const [submittedAnswer, setSubmittedAnswer] = useState<string>("");
  const [submittedImage, setSubmittedImage] = useState<string | null>(null);
  const [grading, setGrading] = useState<boolean>(false);
  const [loadingQuiz, setLoadingQuiz] = useState<boolean>(false);
  const [generatingAi, setGeneratingAi] = useState<boolean>(false);
  const [aiStatus, setAiStatus] = useState<{
    configured: boolean;
    provider: string;
    model: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live Notes tab state
  const [notesState, setNotesState] = useState<{ key: string; items: ChapterNote[] }>({
    key: "",
    items: [],
  });
  const currentNotesKey = `${subject.slug}|${form}|${chapter}`;
  const notesLoading = activeTab === "notes" && notesState.key !== currentNotesKey;
  const notesList = notesState.key === currentNotesKey ? notesState.items : [];

  // Persistent student progress (localStorage + optional Supabase sync)
  const [progress, setProgress] = useState<ProgressState>(DEFAULT_PROGRESS);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [masteryOpen, setMasteryOpen] = useState<boolean>(false);
  const [studyPlanOpen, setStudyPlanOpen] = useState<boolean>(false);
  const [communityModal, setCommunityModal] = useState<{
    open: boolean;
    tab: "leaderboard" | "account";
  }>({ open: false, tab: "leaderboard" });
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [myProfile, setMyProfile] = useState<StudentProfile | null>(null);
  const authRef = useRef<{ id: string; profile: StudentProfile | null } | null>(null);

  const [chatDesktopOpen, setChatDesktopOpen] = useState<boolean>(false);
  const [chatMobileOpen, setChatMobileOpen] = useState<boolean>(false);
  const [pinnedQuestion, setPinnedQuestion] = useState<PinnedQuestionContext | null>(null);
  const [chatFocusTrigger, setChatFocusTrigger] = useState<number>(0);
  const [activeLab, setActiveLab] = useState<Paper3Lab>(PAPER3_LABS[0]);
  const [revisedLabs, setRevisedLabs] = useState<Record<string, boolean>>({});
  const [activeOral, setActiveOral] = useState<OralPromptSet>(ORAL_PROMPTS[0]);
  const [completedOrals, setCompletedOrals] = useState<Record<string, boolean>>({});
  const cloudEnabled = isCloudEnabled();

  useEffect(() => {
    authRef.current = authUser ? { id: authUser.id, profile: myProfile } : null;
  }, [authUser, myProfile]);

  // Focus Domain countdown ticker
  useEffect(() => {
    if (!focusRunning) return;
    const id = setInterval(() => {
      setFocusRemaining((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [focusRunning]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const local = loadProgress();
      if (!active) return;
      setProgress(local);
      setHydrated(true);
      try {
        const rawLabs = window.localStorage.getItem("joma_spm_paper3_revised_v1");
        if (rawLabs) setRevisedLabs(JSON.parse(rawLabs) as Record<string, boolean>);
        const rawOrals = window.localStorage.getItem("joma_spm_oral_done_v1");
        if (rawOrals) setCompletedOrals(JSON.parse(rawOrals) as Record<string, boolean>);
      } catch {
        // Ignore storage errors
      }

      if (isCloudEnabled()) {
        const user = await getCurrentAuthUser();
        if (active && user) {
          const prof = await fetchMyProfile(user.id);
          const merged = await syncUserOnSignIn(
            user.id,
            local,
            prof
              ? {
                  display_name: prof.display_name,
                  state: prof.state,
                  school_name: prof.school_name,
                }
              : null
          );
          if (active) {
            setAuthUser(user);
            setMyProfile(prof);
            setProgress(merged);
            authRef.current = { id: user.id, profile: prof };
          }
        }
      }

      try {
        const res = await fetch("/api/ai-status");
        if (res.ok && active) {
          setAiStatus(await res.json());
        }
      } catch {
        // Ignore offline
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const updateProgress = useCallback((updater: (prev: ProgressState) => ProgressState) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next, authRef.current);
      return next;
    });
  }, []);

  useEffect(() => {
    if (activeTab !== "notes") return;
    let cancelled = false;
    fetchSubjectNotes(subject.slug)
      .then((bank) => {
        if (!cancelled) {
          setNotesState({
            key: currentNotesKey,
            items: getNotesList(bank, subject, form, chapter),
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setNotesState({ key: currentNotesKey, items: [] });
          setErrorMsg(err instanceof Error ? err.message : "Could not load notes.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, subject, form, chapter, currentNotesKey]);

  function handleSelectFocusPreset(minutes: number) {
    setFocusRunning(false);
    setFocusDurationMin(minutes);
    setFocusRemaining(minutes * 60);
  }

  function handleToggleFocusTimer() {
    if (focusRemaining === 0) {
      setFocusRemaining(focusDurationMin * 60);
      setFocusRunning(true);
      if (focusPlayBgm) bgmRef.current?.startPlaying();
      return;
    }
    const next = !focusRunning;
    setFocusRunning(next);
    if (next && focusPlayBgm) bgmRef.current?.startPlaying();
  }

  function handleResetFocusTimer() {
    setFocusRunning(false);
    setFocusRemaining(focusDurationMin * 60);
  }

  function handleSubjectChange(nextSlug: string) {
    const nextSubj = subjects.find((s) => s.slug === nextSlug) || subjects[0];
    setSubjectSlug(nextSubj.slug);
    const nextForm = nextSubj.forms.includes(form)
      ? form
      : nextSubj.forms.includes("Form 4")
        ? "Form 4"
        : nextSubj.forms[0];
    setForm(nextForm);
    setChapter("");
    setPinnedQuestion(null);
  }

  function handleFormChange(nextForm: string) {
    setForm(nextForm);
    setChapter("");
    setPinnedQuestion(null);
  }

  const runGeneration = useCallback(
    async (override?: {
      slug?: string;
      form?: string;
      chapter?: string;
      mode?: PracticeMode;
      count?: number;
      difficulty?: Difficulty;
      useSyllabus?: boolean;
    }) => {
      setErrorMsg(null);
      setPinnedQuestion(null);
      setLoadingQuiz(true);
      try {
        const targetSlug = override?.slug ?? subject.slug;
        const targetSubj = subjects.find((s) => s.slug === targetSlug) || subject;
        const targetForm = override?.form ?? form;
        const targetCh = override?.chapter ?? chapter;
        const targetMode = override?.mode ?? "mcq";
        const targetCount = override?.count ?? count;
        const targetDiff = override?.difficulty ?? difficulty;
        const useBook =
          !override?.useSyllabus && source === "textbook" && Boolean(pdfFile && pdfMeta);

        let pageTokens: Map<number, Set<string>> | undefined;
        let pageRange: [number, number] | undefined;
        let bookLabel = "";
        if (useBook && pdfFile && pdfMeta) {
          const pageTexts = await extractPdfPages(pdfFile, pdfMeta, pageFrom, pageTo);
          pageTokens = buildPageTokenMap(pageTexts, pageFrom, pageTo);
          pageRange = [pageFrom, pageTo];
          bookLabel = `${pdfMeta.name} · p. ${pageFrom}–${pageTo}`;
        }

        const [qBank, nBank] = await Promise.all([
          fetchSubjectQuestions(targetSubj.slug),
          targetCh ? fetchSubjectNotes(targetSubj.slug).catch(() => null) : Promise.resolve(null),
        ]);

        const cheatNote =
          nBank && targetCh ? getNotesList(nBank, targetSubj, targetForm, targetCh)[0] || null : null;

        if (targetMode === "mcq") {
          const qs = makeMcqSet({
            bank: qBank,
            form: targetForm,
            chapter: targetCh,
            count: targetCount,
            difficulty: targetDiff,
            topic: override ? "" : topic,
            excludeKeys: progress.seenKeys,
            pageTokens,
            pageRange,
          });
          const newKeys = qs.map((q) => normalizeQKey(q.question));
          updateProgress((prev) => {
            const merged = [...prev.seenKeys];
            for (const k of newKeys) {
              if (!merged.includes(k)) merged.push(k);
            }
            return { ...prev, seenKeys: merged.slice(-300) };
          });
          setSession({
            id: `mcq_${Date.now()}`,
            kind: "mcq",
            subject: targetSubj,
            form: targetForm,
            chapter: targetCh,
            difficulty: targetDiff,
            bookLabel,
            startedAt: Date.now(),
            questions: qs,
            cheatNote,
          });
        } else {
          const sq = pickSubjective({
            bank: qBank,
            form: targetForm,
            chapter: targetCh,
            difficulty: targetDiff,
            topic: override ? "" : topic,
            pageTokens,
            pageRange,
          });
          const sqNote =
            cheatNote ||
            (await fetchSubjectNotes(targetSubj.slug)
              .then((nb) => getNotesList(nb, targetSubj, targetForm, sq.chapter)[0] || null)
              .catch(() => null));
          setSession({
            id: `subj_${Date.now()}`,
            kind: "subjective",
            subject: targetSubj,
            form: targetForm,
            chapter: sq.chapter,
            difficulty: targetDiff,
            bookLabel,
            startedAt: Date.now(),
            subjective: sq,
            cheatNote: sqNote,
          });
        }

        setAnswers({});
        setElapsedDone(null);
        setMarkResult(null);
        setSubmittedAnswer("");
        setSubjectStudioOpen(true);
        setActiveTab("practice");
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Could not load questions.");
      } finally {
        setLoadingQuiz(false);
      }
    },
    [
      subject,
      subjects,
      form,
      chapter,
      count,
      difficulty,
      source,
      pdfFile,
      pdfMeta,
      pageFrom,
      pageTo,
      topic,
      progress.seenKeys,
      updateProgress,
    ]
  );

  function handleQuickStart(slug: string, f: string, ch: string) {
    setSubjectSlug(slug);
    setForm(f);
    setChapter(ch);
    setCount(5);
    setDifficulty("All");
    setSource("syllabus");
    setSubjectStudioOpen(true);
    void runGeneration({
      slug,
      form: f,
      chapter: ch,
      mode: "mcq",
      count: 5,
      difficulty: "All",
      useSyllabus: true,
    });
  }

  function handleDailyQuest() {
    const dayIdx = Math.floor(Date.now() / 86_400_000) % subjects.length;
    const pick = subjects[dayIdx] || subjects[0];
    const targetForm = pick.forms.includes("Form 4") ? "Form 4" : pick.forms[0];
    setSubjectSlug(pick.slug);
    setForm(targetForm);
    setChapter("");
    setSubjectStudioOpen(true);
    void runGeneration({
      slug: pick.slug,
      form: targetForm,
      chapter: "",
      mode: "mcq",
      count: 5,
      difficulty: "All",
      useSyllabus: true,
    });
  }

  function handleAnswerMcq(qIndex: number, letter: Letter) {
    if (!session?.questions || answers[qIndex]) return;
    const q = session.questions[qIndex];
    const nextAnswers = { ...answers, [qIndex]: letter };
    setAnswers(nextAnswers);

    const isRight = letter === q.answer;
    const qKey = normalizeQKey(q.question);
    const statKey = chapterStatKey(session.subject.slug, session.form, q.chapter);
    const allDone = Object.keys(nextAnswers).length === session.questions.length;
    let bonusXp = 0;
    if (allDone) {
      const elapsed = Math.max(1, Math.round((Date.now() - session.startedAt) / 1000));
      setElapsedDone(elapsed);
      const totalRight = session.questions.reduce(
        (acc, item, idx) => acc + (nextAnswers[idx] === item.answer ? 1 : 0),
        0
      );
      if (totalRight / session.questions.length >= 0.8) bonusXp = 25;
    }

    updateProgress((prev) => {
      const nextStreak = isRight ? prev.streak + 1 : 0;
      const curStat = prev.chapterStats[statKey] || { answered: 0, correct: 0 };
      const nextMistakes = isRight
        ? prev.mistakes.filter((m) => m.key !== qKey)
        : prev.mistakes.some((m) => m.key === qKey)
          ? prev.mistakes
          : [
              ...prev.mistakes,
              {
                key: qKey,
                subject: session.subject.name,
                slug: session.subject.slug,
                form: session.form,
                chapter: q.chapter,
                addedAt: Date.now(),
                q,
              },
            ];
      return {
        ...prev,
        xp: prev.xp + (isRight ? 10 : 0) + bonusXp,
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        answered: prev.answered + 1,
        correct: prev.correct + (isRight ? 1 : 0),
        mistakes: nextMistakes,
        chapterStats: {
          ...prev.chapterStats,
          [statKey]: {
            answered: curStat.answered + 1,
            correct: curStat.correct + (isRight ? 1 : 0),
          },
        },
      };
    });
  }

  async function handleSubmitSubjective(
    answerText: string,
    answerImage?: CompressedImage | null
  ) {
    if (!session?.subjective) return;
    setGrading(true);
    setErrorMsg(null);
    setSubmittedAnswer(answerText);
    setSubmittedImage(answerImage?.dataUrl ?? null);
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: session.subject.name,
          form: session.form,
          language: session.subject.language,
          question: session.subjective,
          studentAnswer: answerText,
          answerImage: answerImage
            ? { mimeType: answerImage.mimeType, data: answerImage.data }
            : null,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (!answerText.trim() && answerImage) {
          throw new Error(
            errData.error ||
              "Could not read your photo right now. Please try again in a few seconds."
          );
        }
        const offline = markSubjectiveOffline(
          session.subject.language,
          session.subjective,
          answerText
        );
        setMarkResult(offline);
        updateProgress((prev) => ({ ...prev, xp: prev.xp + offline.score * 5 }));
        return;
      }
      const result: MarkResult = await res.json();
      setMarkResult(result);
      updateProgress((prev) => ({ ...prev, xp: prev.xp + result.score * 5 }));
    } catch (err) {
      if (!answerText.trim() && answerImage) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Could not mark handwritten photo right now. Please try again."
        );
        return;
      }
      const offline = markSubjectiveOffline(session.subject.language, session.subjective, answerText);
      setMarkResult(offline);
      updateProgress((prev) => ({ ...prev, xp: prev.xp + offline.score * 5 }));
    } finally {
      setGrading(false);
    }
  }

  function handleRetryMissed(missed: McqQuestion[]) {
    if (!session) return;
    setSession({
      ...session,
      id: `retry_${Date.now()}`,
      startedAt: Date.now(),
      questions: missed,
      retryMode: true,
    });
    setAnswers({});
    setElapsedDone(null);
  }

  async function handleGenerateFreshAi(targetChapterOverride?: string) {
    setErrorMsg(null);
    setGeneratingAi(true);
    try {
      const targetSubj = session?.subject ?? subject;
      const targetForm = session?.form ?? form;
      const targetCh = targetChapterOverride ?? session?.chapter ?? chapter;
      const existing = (session?.questions || []).map((q) => q.question);

      const [res, nBank] = await Promise.all([
        fetch("/api/generate-mcq", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject: targetSubj.name,
            slug: targetSubj.slug,
            form: targetForm,
            chapter: targetCh,
            language: targetSubj.language,
            difficulty,
            count: 5,
            existingQuestions: existing,
          }),
        }),
        targetCh ? fetchSubjectNotes(targetSubj.slug).catch(() => null) : Promise.resolve(null),
      ]);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate fresh AI questions.");
      }
      const cheatNote =
        nBank && targetCh ? getNotesList(nBank, targetSubj, targetForm, targetCh)[0] || null : null;
      setSession({
        id: `ai_${Date.now()}`,
        kind: "mcq",
        subject: targetSubj,
        form: targetForm,
        chapter: targetCh,
        difficulty,
        bookLabel: "",
        startedAt: Date.now(),
        questions: data.questions as McqQuestion[],
        cheatNote,
        aiGenerated: true,
        aiModel: data.model,
      });
      setAnswers({});
      setElapsedDone(null);
      setMarkResult(null);
      setSubmittedAnswer("");
      setSubmittedImage(null);
      setPinnedQuestion(null);
      setSubjectStudioOpen(true);
      setActiveTab("practice");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not generate AI questions.");
    } finally {
      setGeneratingAi(false);
    }
  }

  function handleOpenNotesFor(slug: string, f: string, ch: string) {
    setSubjectSlug(slug);
    setForm(f);
    setChapter(ch);
    setPinnedQuestion(null);
    setActiveTab("notes");
  }

  function handleExamComplete(
    record: ExamRecord,
    examQs: McqQuestion[],
    examAnswers: Record<number, Letter>
  ) {
    updateProgress((prev) => {
      let nextMistakes = [...prev.mistakes];
      const nextStats = { ...prev.chapterStats };
      const nextSeen = [...prev.seenKeys];

      examQs.forEach((q, idx) => {
        const chosen = examAnswers[idx];
        const ok = chosen === q.answer;
        const qKey = normalizeQKey(q.question);
        if (!nextSeen.includes(qKey)) nextSeen.push(qKey);
        const sKey = chapterStatKey(record.slug, q.form, q.chapter);
        const cur = nextStats[sKey] || { answered: 0, correct: 0 };
        nextStats[sKey] = { answered: cur.answered + 1, correct: cur.correct + (ok ? 1 : 0) };

        if (ok) {
          nextMistakes = nextMistakes.filter((m) => m.key !== qKey);
        } else if (!nextMistakes.some((m) => m.key === qKey)) {
          nextMistakes.push({
            key: qKey,
            subject: record.subject,
            slug: record.slug,
            form: q.form,
            chapter: q.chapter,
            addedAt: Date.now(),
            q,
          });
        }
      });

      const bonus = record.pct >= 80 ? 50 : 20;
      return {
        ...prev,
        xp: prev.xp + record.score * 10 + bonus,
        answered: prev.answered + record.total,
        correct: prev.correct + record.score,
        mistakes: nextMistakes,
        seenKeys: nextSeen.slice(-300),
        chapterStats: nextStats,
        examHistory: [...prev.examHistory, record].slice(-30),
      };
    });
  }

  function handleMistakeAttempt(_key: string, correct: boolean) {
    updateProgress((prev) => {
      const nextStreak = correct ? prev.streak + 1 : 0;
      return {
        ...prev,
        xp: prev.xp + (correct ? 10 : 0),
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        answered: prev.answered + 1,
        correct: prev.correct + (correct ? 1 : 0),
      };
    });
  }

  function handleClearMastered(keys: string[]) {
    const rm = new Set(keys);
    updateProgress((prev) => ({
      ...prev,
      mistakes: prev.mistakes.filter((m) => !rm.has(m.key)),
    }));
  }

  function handleToggleLabRevised(labId: string) {
    setRevisedLabs((prev) => {
      const wasDone = Boolean(prev[labId]);
      const next = { ...prev, [labId]: !wasDone };
      try {
        window.localStorage.setItem("joma_spm_paper3_revised_v1", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      if (!wasDone) {
        updateProgress((p) => ({ ...p, xp: p.xp + 15 }));
      }
      return next;
    });
  }

  function handleCompleteOral(promptId: string) {
    setCompletedOrals((prev) => {
      const next = { ...prev, [promptId]: true };
      try {
        window.localStorage.setItem("joma_spm_oral_done_v1", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    updateProgress((p) => ({ ...p, xp: p.xp + 25 }));
  }

  const navItems: Array<{
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: "practice", label: "Campus", shortLabel: "Campus", icon: <Home className="h-4 w-4" /> },
    { id: "mock", label: "Mock Paper", shortLabel: "Mock", icon: <Timer className="h-4 w-4" /> },
    { id: "notes", label: "Notes", shortLabel: "Notes", icon: <BookOpen className="h-4 w-4" /> },
    { id: "labs", label: "Paper 3", shortLabel: "Labs", icon: <FlaskConical className="h-4 w-4" /> },
    { id: "oral", label: "Oral", shortLabel: "Oral", icon: <Mic className="h-4 w-4" /> },
    {
      id: "mistakes",
      label: "Mistakes",
      shortLabel: "Mistakes",
      icon: <Pin className="h-4 w-4" />,
      badge: progress.mistakes.length || undefined,
    },
  ];

  function handleAskAboutQuestion(q: PinnedQuestionContext) {
    setPinnedQuestion(q);
    if (typeof window !== "undefined" && window.innerWidth >= 1280) {
      setChatDesktopOpen(true);
    } else {
      setChatMobileOpen(true);
    }
    setChatFocusTrigger((n) => n + 1);
  }

  const autoActiveQuestion: PinnedQuestionContext | null = (() => {
    if (activeTab === "labs") {
      return {
        label: `${activeLab.paperCode} Lab`,
        kind: "subjective",
        question: `${activeLab.title} — Aim: ${activeLab.aim} | MV: ${activeLab.variables.mv} | RV: ${activeLab.variables.rv} | CV: ${activeLab.variables.cv}`,
        isAnswered: false,
      };
    }
    if (activeTab === "oral") {
      return {
        label: `${activeOral.paperCode} Oral`,
        kind: "subjective",
        question: `${activeOral.partLabel} — ${activeOral.title}. Prompts: ${activeOral.questions.join(" ")}`,
        isAnswered: false,
      };
    }
    if (activeTab !== "practice" || !session) return null;
    if (session.kind === "subjective" && session.subjective) {
      return {
        label: "Subjective",
        kind: "subjective",
        question: session.subjective.question,
        isAnswered: Boolean(markResult),
      };
    }
    if (session.kind === "mcq" && session.questions?.length) {
      const idx = session.questions.findIndex((_, i) => !answers[i]);
      const targetIdx = idx === -1 ? session.questions.length - 1 : idx;
      const q = session.questions[targetIdx];
      return {
        label: `Q${targetIdx + 1}`,
        kind: "mcq",
        question: q.question,
        options: q.options,
        isAnswered: Boolean(answers[targetIdx]),
      };
    }
    return null;
  })();

  const aiOnline = Boolean(aiStatus?.configured);
  const liveProgress = hydrated ? progress : DEFAULT_PROGRESS;
  const rankInfo = getScholarRank(liveProgress.xp);
  const academyStars = getTotalAcademyStars(subjects, liveProgress.chapterStats);

  // Strict Minimalist Zone detector: Quiz sessions, live Mock Papers & Study Notes strip away gamification HUD
  const inMinimalistZone =
    activeTab === "notes" ||
    (activeTab === "practice" && session !== null) ||
    (activeTab === "mock" && mockExamRunning);
  const focusActive = focusRunning || focusRemaining < focusDurationMin * 60;

  return (
    <div
      className={`flex min-h-screen flex-col text-slate-900 ${
        inMinimalistZone ? "bg-white sm:bg-[#F8FAFC]" : "bg-[#F8FAFC]"
      }`}
    >
      {/* Top Navigation Bar — Engaging Outside, Quiet & Minimal Inside */}
      <header className="sticky top-0 z-30 border-b-[1.5px] border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1340px] items-center justify-between gap-2 px-4 sm:px-6">
          {/* Brand + Nav */}
          <div className="flex min-w-0 items-center gap-3 lg:gap-4">
            <button
              type="button"
              onClick={() => {
                setActiveTab("practice");
                setSession(null);
                setSubjectStudioOpen(false);
                setMarkResult(null);
              }}
              className="group flex shrink-0 items-center gap-2 whitespace-nowrap text-left cursor-pointer"
            >
              <span
                className={`font-display grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-extrabold text-white transition ${
                  inMinimalistZone
                    ? "bg-slate-900"
                    : "cel-btn-sm bg-indigo-600"
                }`}
              >
                A+
              </span>
              <span className="font-display whitespace-nowrap text-lg font-extrabold tracking-tight text-slate-900">
                Jom A+
              </span>
            </button>

            <nav aria-label="Main Navigation" className="hidden items-center gap-0.5 md:flex">
              {navItems.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.id === "practice" && activeTab === "practice") {
                        setSession(null);
                        setSubjectStudioOpen(false);
                      }
                      setActiveTab(tab.id);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[13px] font-bold transition cursor-pointer ${
                      active
                        ? inMinimalistZone
                          ? "bg-slate-100 text-slate-900"
                          : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                        : "text-slate-500 hover:bg-slate-100/80 hover:text-slate-900"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.badge && !inMinimalistZone ? (
                      <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                        {tab.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            {/* Persistent Anime Study Radio BGM Pill (plays seamlessly across all tabs!) */}
            <AnimeBgmPlayer ref={bgmRef} minimalist={inMinimalistZone} />

            {/* Persistent Focus Domain Countdown Pill when active */}
            {focusActive && (
              <button
                type="button"
                onClick={handleToggleFocusTimer}
                title={focusRunning ? "Pause Focus Domain" : "Resume Focus Domain"}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-1.5 font-mono text-xs font-bold transition cursor-pointer ${
                  focusRunning
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-amber-300 bg-amber-50 text-amber-800"
                }`}
              >
                {focusRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{formatCountdown(focusRemaining)}</span>
              </button>
            )}

            {/* Gamification HUD: Shown ONLY outside the Minimalist Zone */}
            {!inMinimalistZone && (
              <>
                <button
                  type="button"
                  onClick={() => setMasteryOpen(true)}
                  title={`${rankInfo.rank.title} · Open Scholar Profile`}
                  className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border-[1.5px] border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-slate-900 transition hover:border-amber-400 hover:bg-amber-100/80 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1 text-orange-600">
                    <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
                    <span className="font-mono">{liveProgress.streak}</span>
                  </span>
                  <span className="h-3 w-px bg-amber-300/80" />
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    <span className="font-mono">{academyStars.earned}</span>
                  </span>
                  <span className="hidden h-3 w-px bg-amber-300/80 sm:inline-block" />
                  <span className="hidden font-mono text-indigo-700 sm:inline">
                    {rankInfo.bounty.toLocaleString()}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudyPlanOpen(true)}
                  className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-[1.5px] border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-indigo-400 hover:text-indigo-700 lg:inline-flex cursor-pointer"
                >
                  <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                  <span>Plan</span>
                </button>

                {cloudEnabled && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCommunityModal({ open: true, tab: "leaderboard" })}
                      className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-[1.5px] border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-amber-400 hover:text-amber-700 xl:inline-flex cursor-pointer"
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-500" />
                      <span>Rank</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCommunityModal({ open: true, tab: "account" })}
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-[1.5px] px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                        authUser
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-white text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
                      }`}
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">
                        {authUser ? myProfile?.display_name || "Synced" : "Sign in"}
                      </span>
                    </button>
                  </>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined" && window.innerWidth >= 1280) {
                  setChatDesktopOpen((v) => !v);
                } else {
                  setChatMobileOpen((v) => !v);
                }
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                inMinimalistZone
                  ? chatDesktopOpen || chatMobileOpen
                    ? "border border-slate-900 bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                  : chatDesktopOpen || chatMobileOpen
                    ? "cel-btn-sm bg-slate-900 text-white"
                    : "cel-btn-sm bg-indigo-600 text-white"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>AI Tutor</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area + Optional Docked AI Tutor */}
      <div className="mx-auto flex w-full max-w-[1260px] flex-1 items-start gap-6 px-4 pt-6 pb-24 sm:px-6 md:pb-14">
        <div className="min-w-0 flex-1">
          {errorMsg && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                aria-label="Dismiss error"
                className="rounded-lg p-1 text-rose-600 hover:bg-rose-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <main>
            {activeTab === "mock" ? (
              <MockExamView
                subjects={subjects}
                defaultSubject={subject}
                seenKeys={progress.seenKeys}
                examHistory={progress.examHistory}
                onExamComplete={handleExamComplete}
                onOpenNotesFor={handleOpenNotesFor}
                onRunningChange={setMockExamRunning}
              />
            ) : activeTab === "labs" ? (
              <Paper3LabView
                activeLab={activeLab}
                revisedIds={revisedLabs}
                onSelectLab={(lab) => {
                  setActiveLab(lab);
                  setPinnedQuestion(null);
                }}
                onToggleRevised={handleToggleLabRevised}
                onAskChatbot={handleAskAboutQuestion}
              />
            ) : activeTab === "oral" ? (
              <OralTestView
                activePrompt={activeOral}
                completedIds={completedOrals}
                onSelectPrompt={(p) => {
                  setActiveOral(p);
                  setPinnedQuestion(null);
                }}
                onCompleteOral={(id) => handleCompleteOral(id)}
                onAskChatbot={handleAskAboutQuestion}
              />
            ) : activeTab === "mistakes" ? (
              <MistakesView
                mistakes={progress.mistakes}
                subjects={subjects}
                onMasterAttempt={handleMistakeAttempt}
                onClearMastered={handleClearMastered}
                onBackToPractice={() => {
                  setActiveTab("practice");
                  setSession(null);
                  setSubjectStudioOpen(false);
                }}
              />
            ) : activeTab === "notes" ? (
              <NotesView
                subjects={subjects}
                subject={subject}
                form={form}
                chapter={chapter}
                notes={notesList}
                loading={notesLoading}
                onSelectSubject={handleSubjectChange}
                onSelectForm={handleFormChange}
                onSelectChapter={setChapter}
                onPractiseChapter={(ch) => {
                  setChapter(ch);
                  setCount(5);
                  void runGeneration({ chapter: ch, mode: "mcq", count: 5, useSyllabus: true });
                }}
              />
            ) : (
              <PracticeView
                key={session?.id ?? (subjectStudioOpen ? `studio-${subject.slug}` : "home")}
                subjects={subjects}
                selectedSubject={subject}
                subjectStudioOpen={subjectStudioOpen}
                form={form}
                count={count}
                difficulty={difficulty}
                source={source}
                topic={topic}
                pdfMeta={pdfMeta}
                pageFrom={pageFrom}
                pageTo={pageTo}
                loadingQuiz={loadingQuiz}
                generatingAi={generatingAi}
                progress={liveProgress}
                focusDurationMin={focusDurationMin}
                focusRemaining={focusRemaining}
                focusRunning={focusRunning}
                focusPlayBgm={focusPlayBgm}
                onToggleFocusPlayBgm={() => setFocusPlayBgm((v) => !v)}
                onSelectFocusPreset={handleSelectFocusPreset}
                onToggleFocusTimer={handleToggleFocusTimer}
                onResetFocusTimer={handleResetFocusTimer}
                session={session}
                answers={answers}
                elapsedDone={elapsedDone}
                markResult={markResult}
                submittedAnswer={submittedAnswer}
                submittedImage={submittedImage}
                grading={grading}
                onOpenSubjectStudio={(slug) => {
                  handleSubjectChange(slug);
                  setSession(null);
                  setSubjectStudioOpen(true);
                }}
                onCloseSubjectStudio={() => {
                  setSession(null);
                  setSubjectStudioOpen(false);
                }}
                onFormChange={handleFormChange}
                onCountChange={setCount}
                onDifficultyChange={setDifficulty}
                onSourceChange={setSource}
                onTopicChange={setTopic}
                onPdfLoaded={(file, meta, from, to) => {
                  setPdfFile(file);
                  setPdfMeta(meta);
                  setPageFrom(from);
                  setPageTo(to);
                }}
                onPageRangeChange={(from, to) => {
                  setPageFrom(from);
                  setPageTo(to);
                }}
                onStartChapterMcq={(ch, qCount) => {
                  setChapter(ch);
                  void runGeneration({
                    slug: subject.slug,
                    form,
                    chapter: ch,
                    mode: "mcq",
                    count: qCount ?? count,
                  });
                }}
                onStartChapterEssay={(ch) => {
                  setChapter(ch);
                  void runGeneration({
                    slug: subject.slug,
                    form,
                    chapter: ch,
                    mode: "subjective",
                  });
                }}
                onQuickStart={handleQuickStart}
                onDailyQuest={handleDailyQuest}
                onOpenMistakes={() => setActiveTab("mistakes")}
                onOpenMock={() => setActiveTab("mock")}
                onOpenProgress={() => setMasteryOpen(true)}
                onAnswerMcq={handleAnswerMcq}
                onSubmitSubjective={(ans, img) => void handleSubmitSubjective(ans, img)}
                onLoadAnother={() => void runGeneration()}
                onGenerateFreshAi={(ch) => void handleGenerateFreshAi(ch)}
                onTryAnotherChapterEssay={() => {
                  setChapter("");
                  void runGeneration({ chapter: "", mode: "subjective" });
                }}
                onRetryMissed={handleRetryMissed}
                onOpenNotesFor={handleOpenNotesFor}
                onBackToStudio={() => {
                  setSession(null);
                  setMarkResult(null);
                  setPinnedQuestion(null);
                  setSubjectStudioOpen(true);
                }}
                onBackHome={() => {
                  setSession(null);
                  setMarkResult(null);
                  setPinnedQuestion(null);
                  setSubjectStudioOpen(false);
                  setActiveTab("practice");
                }}
                onAskChatbot={handleAskAboutQuestion}
                compactGrid={chatDesktopOpen}
              />
            )}
          </main>

          {!inMinimalistZone && (
            <footer className="mt-14 border-t border-slate-200 pt-5 text-xs font-medium text-slate-400">
              Jom A+ · KPM KSSM SPM · {manifest.totals.subjects} subjects · {manifest.totals.chapters}{" "}
              chapters
            </footer>
          )}
        </div>

        {/* Context-Aware AI Study Tutor Drawer */}
        <GeminiChatSidebar
          desktopOpen={chatDesktopOpen}
          mobileOpen={chatMobileOpen}
          onToggleDesktop={() => setChatDesktopOpen((v) => !v)}
          onSetMobileOpen={setChatMobileOpen}
          context={{
            tab: activeTab,
            subject:
              activeTab === "labs"
                ? activeLab.subjectName
                : activeTab === "oral"
                  ? `${activeOral.subjectLabel} (${activeOral.paperCode})`
                  : (session?.subject.name ?? subject.name),
            form:
              activeTab === "labs"
                ? activeLab.form
                : activeTab === "oral"
                  ? activeOral.partLabel
                  : (session?.form ?? form),
            chapter:
              activeTab === "labs"
                ? activeLab.chapter
                : activeTab === "oral"
                  ? activeOral.title
                  : (session?.chapter ?? chapter),
            language:
              activeTab === "labs"
                ? activeLab.languageTag.startsWith("BM")
                  ? "Bahasa Melayu"
                  : "English"
                : activeTab === "oral"
                  ? activeOral.subject === "bm"
                    ? "Bahasa Melayu"
                    : "English"
                  : (session?.subject.language ?? subject.language),
            activeQuestion: autoActiveQuestion,
          }}
          pinnedQuestion={pinnedQuestion}
          onClearPinnedQuestion={() => setPinnedQuestion(null)}
          aiOnline={aiOnline}
          focusTrigger={chatFocusTrigger}
        />
      </div>

      <MasteryModal
        open={masteryOpen}
        progress={progress}
        subjects={subjects}
        onClose={() => setMasteryOpen(false)}
        onOpenNotes={handleOpenNotesFor}
        onDrillChapter={(slug, f, ch) => handleQuickStart(slug, f, ch)}
        onImportProgress={(next) => {
          setProgress(next);
          saveProgress(next);
        }}
        onResetProgress={() => {
          setProgress(DEFAULT_PROGRESS);
          saveProgress(DEFAULT_PROGRESS);
          setSession(null);
        }}
      />

      <StudyPlanModal
        open={studyPlanOpen}
        progress={progress}
        subjects={subjects}
        onClose={() => setStudyPlanOpen(false)}
        onStartDrill={(slug, f, ch) => handleQuickStart(slug, f, ch)}
        onOpenNotes={handleOpenNotesFor}
        onOpenMock={() => setActiveTab("mock")}
      />

      <CommunityModal
        open={communityModal.open}
        initialTab={communityModal.tab}
        authUser={authUser}
        myProfile={myProfile}
        progress={progress}
        onClose={() => setCommunityModal((prev) => ({ ...prev, open: false }))}
        onAuthChange={(user, profile, merged) => {
          setAuthUser(user);
          setMyProfile(profile);
          authRef.current = user ? { id: user.id, profile } : null;
          if (merged) {
            setProgress(merged);
            saveProgress(merged, user ? { id: user.id, profile } : null);
          }
        }}
      />

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur md:hidden"
      >
        {navItems.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition cursor-pointer ${
                active ? "bg-indigo-50 text-indigo-700" : "text-slate-400"
              }`}
            >
              {tab.icon}
              <span>{tab.shortLabel}</span>
              {tab.badge ? (
                <span className="absolute top-0.5 right-2 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
