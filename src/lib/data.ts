import { normalizeQKey, tokenize } from "./grader";
import type {
  ChapterNote,
  Difficulty,
  Manifest,
  McqQuestion,
  SubjectMeta,
  SubjectNotesBank,
  SubjectQuestionsBank,
  SubjectiveQuestion,
} from "./types";

let manifestCache: Manifest | null = null;
const questionsCache = new Map<string, SubjectQuestionsBank>();
const notesCache = new Map<string, SubjectNotesBank>();

export const QUICK_STARTS = [
  {
    icon: "⚛️",
    title: "Physics · Heat",
    subject: "Physics (Fizik)",
    slug: "physics",
    form: "Form 4",
    chapter: "4: Heat / Haba",
  },
  {
    icon: "🏛️",
    title: "Sejarah · Pembentukan Malaysia",
    subject: "Sejarah",
    slug: "sejarah",
    form: "Form 5",
    chapter: "Bab 5: Pembentukan Malaysia",
  },
  {
    icon: "➗",
    title: "Maths · Trigonometric Ratios",
    subject: "Mathematics (Matematik)",
    slug: "mathematics",
    form: "Form 3",
    chapter: "5: Trigonometric Ratios / Nisbah Trigonometri",
  },
  {
    icon: "🧪",
    title: "Science · Acids & Alkalis",
    subject: "Science (Sains)",
    slug: "science",
    form: "Form 2",
    chapter: "6: Acids and Alkalis / Asid dan Alkali",
  },
] as const;

export const EXAMINER_TIPS = [
  "Read the command word first: 'Nyatakan / State' needs a concise fact, while 'Terangkan / Explain' needs a reason.",
  "For MCQs, eliminate the two options you know are wrong first — your accuracy jumps immediately.",
  "Always show working in calculations. You still earn method marks even if the final number slips.",
  "Match your points to the marks: a [3 marks] structured part almost always looks for 3 distinct points.",
  "Got a question wrong? Read why the distractors are wrong — that's where exam traps live.",
  "Use exact KSSM textbook terms and definitions. SPM examiners award marks for specific keywords.",
];

export async function fetchManifest(): Promise<Manifest> {
  if (manifestCache) return manifestCache;
  const res = await fetch("/data/manifest.json");
  if (!res.ok) throw new Error("Could not load SPM syllabus manifest.");
  manifestCache = (await res.json()) as Manifest;
  return manifestCache;
}

export async function fetchSubjectQuestions(slug: string): Promise<SubjectQuestionsBank> {
  const cached = questionsCache.get(slug);
  if (cached) return cached;
  const res = await fetch(`/data/questions/${slug}.json`);
  if (!res.ok) throw new Error(`Could not load questions for ${slug}.`);
  const data = (await res.json()) as SubjectQuestionsBank;
  questionsCache.set(slug, data);
  return data;
}

export async function fetchSubjectNotes(slug: string): Promise<SubjectNotesBank> {
  const cached = notesCache.get(slug);
  if (cached) return cached;
  const res = await fetch(`/data/notes/${slug}.json`);
  if (!res.ok) throw new Error(`Could not load revision notes for ${slug}.`);
  const data = (await res.json()) as SubjectNotesBank;
  notesCache.set(slug, data);
  return data;
}

function topicScore(combined: string, topic: string): number {
  const clean = topic.trim();
  if (!clean) return 0;
  const tToks = tokenize(clean);
  if (!tToks.size) return combined.toLowerCase().includes(clean.toLowerCase()) ? 1 : 0;
  const qToks = tokenize(combined);
  let score = 0;
  for (const tk of tToks) {
    if (qToks.has(tk)) score++;
  }
  if (combined.toLowerCase().includes(clean.toLowerCase())) score += 3;
  return score;
}

function matchTextbookPages(
  combined: string,
  pageTokens: Map<number, Set<string>>
): { pages: number[]; score: number } {
  if (!pageTokens.size) return { pages: [], score: 0 };
  const qToks = tokenize(combined);
  if (!qToks.size) return { pages: [], score: 0 };
  const scored: Array<{ ov: number; p: number }> = [];
  for (const [pnum, ptoks] of pageTokens.entries()) {
    let ov = 0;
    for (const tk of qToks) {
      if (ptoks.has(tk)) ov++;
    }
    if (ov >= 1) scored.push({ ov, p: pnum });
  }
  if (!scored.length) return { pages: [], score: 0 };
  scored.sort((a, b) => b.ov - a.ov || a.p - b.p);
  const best = scored[0].ov;
  const threshold = Math.max(1, Math.floor(best / 2));
  const pages = scored
    .filter((s) => s.ov >= threshold)
    .map((s) => s.p)
    .sort((a, b) => a - b)
    .slice(0, 3);
  return { pages, score: best };
}

export function buildPageTokenMap(
  pageTexts: Map<number, string>,
  startPage: number,
  endPage: number
): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>();
  for (let p = startPage; p <= endPage; p++) {
    const txt = pageTexts.get(p);
    if (txt && txt.trim()) {
      out.set(p, tokenize(txt));
    }
  }
  return out;
}

export function makeMcqSet(params: {
  bank: SubjectQuestionsBank;
  form: string;
  chapter: string;
  count: number;
  difficulty: Difficulty;
  topic?: string;
  excludeKeys?: string[];
  pageTokens?: Map<number, Set<string>>;
  pageRange?: [number, number];
}): McqQuestion[] {
  const { bank, form, chapter, count, difficulty, topic = "", excludeKeys = [], pageTokens, pageRange } = params;
  const formMap = bank.forms[form] || {};
  const entries = chapter
    ? formMap[chapter]
      ? [[chapter, formMap[chapter]] as const]
      : []
    : Object.entries(formMap);

  if (!entries.length) {
    throw new Error(`No pre-generated questions found for ${bank.subject} (${form}).`);
  }

  const filterDiff = difficulty !== "All";
  const excludeSet = new Set(excludeKeys.map(normalizeQKey));
  const hasBook = Boolean(pageTokens && pageTokens.size > 0);

  const candidates = entries.flatMap(([chName, entry]) =>
    entry.mcq.map((raw, idx) => {
      const combined = `${raw.question} ${Object.values(raw.options).join(" ")} ${raw.explanation} ${chName}`;
      const tScore = topicScore(combined, topic);
      const bookMatch = hasBook && pageTokens ? matchTextbookPages(combined, pageTokens) : { pages: [], score: 0 };
      const diffMatch = filterDiff && raw.difficulty.toLowerCase() === difficulty.toLowerCase() ? 1 : 0;
      const unseen = excludeSet.has(normalizeQKey(raw.question)) ? 0 : 1;
      return {
        chName,
        raw,
        idx,
        tScore,
        bScore: bookMatch.score,
        pages: bookMatch.pages,
        diffMatch,
        unseen,
        rand: Math.random(),
      };
    })
  );

  candidates.sort(
    (a, b) =>
      b.tScore - a.tScore ||
      b.bScore - a.bScore ||
      b.diffMatch - a.diffMatch ||
      b.unseen - a.unseen ||
      a.rand - b.rand
  );

  let picked: typeof candidates = [];
  if (!chapter && entries.length > 1) {
    const byChapter = new Map<string, typeof candidates>();
    for (const c of candidates) {
      const arr = byChapter.get(c.chName) || [];
      arr.push(c);
      byChapter.set(c.chName, arr);
    }
    const chOrder = [...byChapter.keys()];
    if (!topic.trim() && !hasBook) {
      for (let i = chOrder.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [chOrder[i], chOrder[j]] = [chOrder[j], chOrder[i]];
      }
    }
    let round = 0;
    while (picked.length < count) {
      let added = false;
      for (const ch of chOrder) {
        const bucket = byChapter.get(ch)!;
        if (round < bucket.length) {
          picked.push(bucket[round]);
          added = true;
          if (picked.length >= count) break;
        }
      }
      if (!added) break;
      round++;
    }
  } else {
    picked = candidates.slice(0, count);
  }

  const fallbackPages = hasBook && pageTokens ? [[...pageTokens.keys()].sort((a, b) => a - b)[0]] : [];
  return picked.map((c, i) => {
    const pages = c.pages.length ? c.pages : fallbackPages;
    const pageWarning = pageRange
      ? !pages.length || pages.some((p) => p < pageRange[0] || p > pageRange[1])
      : false;
    return {
      ...c.raw,
      id: `${bank.slug}-${form}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      chapter: c.chName,
      form,
      source_pages: pages,
      page_warning: pageWarning,
      textbook_point: hasBook && pages.length ? `Matched against your textbook excerpt (${c.chName})` : "",
    };
  });
}

export function makeMockExamSet(params: {
  bank: SubjectQuestionsBank;
  forms: string[];
  count: number;
  excludeKeys?: string[];
}): McqQuestion[] {
  const { bank, forms, count, excludeKeys = [] } = params;
  const excludeSet = new Set(excludeKeys.map(normalizeQKey));

  const buckets = new Map<string, Array<{ form: string; chName: string; raw: McqQuestion; unseen: number; rand: number }>>();
  for (const form of forms) {
    const formMap = bank.forms[form] || {};
    for (const [chName, entry] of Object.entries(formMap)) {
      const key = `${form}::${chName}`;
      const list = entry.mcq.map((raw, idx) => ({
        form,
        chName,
        unseen: excludeSet.has(normalizeQKey(raw.question)) ? 0 : 1,
        rand: Math.random(),
        raw: {
          ...raw,
          id: `mock-${bank.slug}-${form}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          chapter: chName,
          form,
          source_pages: [],
        },
      }));
      list.sort((a, b) => b.unseen - a.unseen || a.rand - b.rand);
      buckets.set(key, list);
    }
  }

  const keys = [...buckets.keys()];
  for (let i = keys.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }

  const picked: McqQuestion[] = [];
  let round = 0;
  while (picked.length < count) {
    let added = false;
    for (const k of keys) {
      const b = buckets.get(k)!;
      if (round < b.length) {
        picked.push(b[round].raw);
        added = true;
        if (picked.length >= count) break;
      }
    }
    if (!added) break;
    round++;
  }
  return picked;
}

export function pickSubjective(params: {
  bank: SubjectQuestionsBank;
  form: string;
  chapter: string;
  difficulty: Difficulty;
  topic?: string;
  pageTokens?: Map<number, Set<string>>;
  pageRange?: [number, number];
}): SubjectiveQuestion {
  const { bank, form, chapter, difficulty, topic = "", pageTokens, pageRange } = params;
  const formMap = bank.forms[form] || {};
  const entries = chapter
    ? formMap[chapter]
      ? [[chapter, formMap[chapter]] as const]
      : []
    : Object.entries(formMap);

  const hasBook = Boolean(pageTokens && pageTokens.size > 0);
  const filterDiff = difficulty !== "All";

  const candidates = entries.flatMap(([chName, entry]) =>
    entry.subjective.map((raw) => {
      const combined = `${raw.question} ${raw.marking_scheme.join(" ")} ${chName}`;
      const tScore = topicScore(combined, topic);
      const bookMatch = hasBook && pageTokens ? matchTextbookPages(combined, pageTokens) : { pages: [], score: 0 };
      const diffMatch = filterDiff && raw.difficulty.toLowerCase() === difficulty.toLowerCase() ? 1 : 0;
      return { chName, raw, tScore, bScore: bookMatch.score, pages: bookMatch.pages, diffMatch, rand: Math.random() };
    })
  );

  if (!candidates.length) {
    throw new Error(`No subjective question available for ${bank.subject} (${form}).`);
  }

  candidates.sort((a, b) => b.tScore - a.tScore || b.bScore - a.bScore || b.diffMatch - a.diffMatch || a.rand - b.rand);
  const chosen = candidates[0];
  const fallbackPages = hasBook && pageTokens ? [[...pageTokens.keys()].sort((a, b) => a - b)[0]] : [];
  const pages = chosen.pages.length ? chosen.pages : fallbackPages;
  const pageWarning = pageRange
    ? !pages.length || pages.some((p) => p < pageRange[0] || p > pageRange[1])
    : false;

  return {
    ...chosen.raw,
    chapter: chosen.chName,
    form,
    source_pages: pages,
    page_warning: pageWarning,
  };
}

export function getNotesList(
  notesBank: SubjectNotesBank,
  meta: SubjectMeta,
  form: string,
  chapter: string
): ChapterNote[] {
  const formMap = notesBank.forms[form] || {};
  if (chapter) {
    const entry = formMap[chapter];
    return entry ? [{ subject: meta.name, form, chapter, ...entry }] : [];
  }
  const orderedChs = meta.chapters[form] || Object.keys(formMap);
  return orderedChs
    .filter((ch) => Boolean(formMap[ch]))
    .map((ch) => ({ subject: meta.name, form, chapter: ch, ...formMap[ch] }));
}

export function formatNoteMarkdown(note: ChapterNote): string {
  const lines = [
    `# ${note.subject} (${note.form})`,
    `## ${note.chapter}`,
    "",
    note.summary,
    "",
  ];
  if (note.formulas_or_rules?.length) {
    lines.push("### Key Formulas & Essential Rules");
    for (const f of note.formulas_or_rules) {
      const nt = f.note ? ` — ${f.note}` : "";
      lines.push(`- **${f.name}**: \`${f.expression}\`${nt}`);
    }
    lines.push("");
  }
  if (note.key_points?.length) {
    lines.push("### Main Revision Points");
    note.key_points.forEach((p, idx) => lines.push(`${idx + 1}. ${p}`));
    lines.push("");
  }
  if (note.exam_tips?.length) {
    lines.push("### SPM Exam Tips & Common Traps");
    for (const t of note.exam_tips) lines.push(`- ${t}`);
    lines.push("");
  }
  return lines.join("\n");
}

export function shortChapter(ch: string, maxLen = 38): string {
  const part = String(ch || "").split(" / ")[0].trim();
  return part.length <= maxLen ? part : `${part.slice(0, maxLen - 1).trimEnd()}…`;
}

export function pagesText(pages: number[]): string {
  if (!pages || !pages.length) return "";
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  if (sorted.length === 1) return `p. ${sorted[0]}`;
  const consecutive = sorted.every((p, i) => i === 0 || p === sorted[i - 1] + 1);
  return consecutive ? `p. ${sorted[0]}–${sorted[sorted.length - 1]}` : `p. ${sorted.join(", ")}`;
}

export function formatElapsed(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, "0")}s`;
}

export function formatCountdown(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}
