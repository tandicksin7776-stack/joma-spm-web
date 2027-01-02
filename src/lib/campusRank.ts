import type { ChapterStat, SubjectMeta } from "./types";

export interface ScholarRankTier {
  level: number;
  title: string;
  minBounty: number;
  nextBounty: number | null;
  badgeColor: string;
  badgeBg: string;
}

export const SCHOLAR_RANKS: ScholarRankTier[] = [
  {
    level: 1,
    title: "Form 4 Rookie",
    minBounty: 0,
    nextBounty: 10_000,
    badgeColor: "#4F46E5",
    badgeBg: "#EEF2FF",
  },
  {
    level: 2,
    title: "Class Ace",
    minBounty: 10_000,
    nextBounty: 25_000,
    badgeColor: "#0284C7",
    badgeBg: "#E0F2FE",
  },
  {
    level: 3,
    title: "Campus Prefect",
    minBounty: 25_000,
    nextBounty: 50_000,
    badgeColor: "#0D9488",
    badgeBg: "#CCFBF1",
  },
  {
    level: 4,
    title: "Trial Top Scorer",
    minBounty: 50_000,
    nextBounty: 100_000,
    badgeColor: "#D97706",
    badgeBg: "#FEF3C7",
  },
  {
    level: 5,
    title: "District Scholar",
    minBounty: 100_000,
    nextBounty: 200_000,
    badgeColor: "#E11D48",
    badgeBg: "#FFE4E6",
  },
  {
    level: 6,
    title: "SPM A+ Legend",
    minBounty: 200_000,
    nextBounty: null,
    badgeColor: "#059669",
    badgeBg: "#D1FAE5",
  },
];

/** Convert internal XP into a shonen-inspired SPM Bounty score */
export function xpToBounty(xp: number): number {
  return Math.max(0, Math.round(xp) * 100);
}

export function getScholarRank(xp: number) {
  const bounty = xpToBounty(xp);
  let current = SCHOLAR_RANKS[0];
  for (const tier of SCHOLAR_RANKS) {
    if (bounty >= tier.minBounty) current = tier;
  }
  const next = SCHOLAR_RANKS.find((t) => t.level === current.level + 1) ?? null;
  const span = next ? next.minBounty - current.minBounty : 1;
  const gained = next ? Math.max(0, bounty - current.minBounty) : span;
  const pct = next ? Math.min(100, Math.round((gained / span) * 100)) : 100;
  const remaining = next ? Math.max(0, next.minBounty - bounty) : 0;

  return {
    bounty,
    rank: current,
    nextRank: next,
    pct,
    remaining,
  };
}

/**
 * Collectible A+ Mastery Stars per subject (0–3 stars):
 * ★ 1 star: Started practising (>=1 answered & >=50% accuracy, or >=5 answered)
 * ★★ 2 stars: Solid mastery (>=3 answered & >=75% accuracy)
 * ★★★ 3 stars: A+ Mastery (>=5 answered & >=85% accuracy)
 */
export function getSubjectStars(
  slug: string,
  chapterStats: Record<string, ChapterStat>
): { stars: 0 | 1 | 2 | 3; answered: number; correct: number; pct: number } {
  let answered = 0;
  let correct = 0;
  for (const [key, stat] of Object.entries(chapterStats)) {
    if (key.startsWith(`${slug}|`)) {
      answered += stat.answered;
      correct += stat.correct;
    }
  }
  const pct = answered > 0 ? Math.round((correct / answered) * 100) : 0;
  let stars: 0 | 1 | 2 | 3 = 0;
  if (answered >= 5 && pct >= 85) stars = 3;
  else if (answered >= 3 && pct >= 75) stars = 2;
  else if ((answered >= 1 && pct >= 50) || answered >= 5) stars = 1;
  return { stars, answered, correct, pct };
}

export function getTotalAcademyStars(
  subjects: SubjectMeta[],
  chapterStats: Record<string, ChapterStat>
): { earned: number; total: number } {
  let earned = 0;
  for (const s of subjects) {
    earned += getSubjectStars(s.slug, chapterStats).stars;
  }
  return { earned, total: subjects.length * 3 };
}

export interface BuddyQuote {
  line: string;
  tag: string;
}

export const BUDDY_QUOTES: BuddyQuote[] = [
  {
    line: "Every past-year question you clear raises your SPM Bounty. Ready to level up today?",
    tag: "Training Arc",
  },
  {
    line: "Protagonists don't skip Add Maths — clear 5 questions now and claim your next A+ Star!",
    tag: "Daily Quest",
  },
  {
    line: "Plot twist: Sejarah is actually lore. Lock in for one 25-minute Focus Domain and own it.",
    tag: "Campus Tip",
  },
  {
    line: "Your exam rival is still scrolling. One quick sprint widens your Scholar Rank lead!",
    tag: "Rival Check",
  },
  {
    line: "A+ Legends aren't born overnight — they stack streaks, fix mistakes, and never quit.",
    tag: "Main Character",
  },
  {
    line: "Stuck on a tough Physics formula? Tap the AI Tutor anytime — even heroes train with a sensei.",
    tag: "Sensei Mode",
  },
];
