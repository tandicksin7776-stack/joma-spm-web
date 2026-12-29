export type Letter = "A" | "B" | "C" | "D";
export type Difficulty = "All" | "Easy" | "Medium" | "Hard";
export type NavTab = "practice" | "mock" | "notes" | "labs" | "oral" | "mistakes";
export type PracticeMode = "mcq" | "subjective";

export interface SubjectMeta {
  name: string;
  slug: string;
  icon: string;
  short: string;
  accent: string;
  tint: string;
  category: "Core" | "STEM" | "Elective";
  language: "English" | "Bahasa Melayu";
  forms: string[];
  chapters: Record<string, string[]>;
  papers: {
    objective: string | null;
    written: string;
  };
  counts: {
    chapters: number;
    mcqs: number;
    subjective: number;
    formulas: number;
  };
}

export interface Manifest {
  version: number;
  totals: {
    subjects: number;
    chapters: number;
    mcqs: number;
    subjective: number;
    formulas: number;
    points: number;
  };
  subjects: SubjectMeta[];
}

export interface RawMcq {
  question: string;
  options: Record<Letter, string>;
  answer: Letter;
  explanation: string;
  level: string;
  difficulty: string;
}

export interface McqQuestion extends RawMcq {
  id: string;
  chapter: string;
  form: string;
  source_pages: number[];
  page_warning?: boolean;
  textbook_point?: string;
  aiGenerated?: boolean;
}

export interface RawSubjective {
  question: string;
  total_marks: number;
  difficulty: string;
  marking_scheme: string[];
  model_answer: string;
}

export interface SubjectiveQuestion extends RawSubjective {
  chapter: string;
  form: string;
  source_pages: number[];
  page_warning?: boolean;
}

export interface SubjectQuestionsBank {
  subject: string;
  slug: string;
  language: "English" | "Bahasa Melayu";
  forms: Record<
    string,
    Record<
      string,
      {
        language: string;
        mcq: RawMcq[];
        subjective: RawSubjective[];
      }
    >
  >;
}

export interface FormulaItem {
  name: string;
  expression: string;
  note: string;
}

export interface ChapterNote {
  subject: string;
  form: string;
  chapter: string;
  language: string;
  summary: string;
  key_points: string[];
  formulas_or_rules: FormulaItem[];
  exam_tips: string[];
}

export interface SubjectNotesBank {
  subject: string;
  slug: string;
  language: "English" | "Bahasa Melayu";
  forms: Record<
    string,
    Record<
      string,
      Omit<ChapterNote, "subject" | "form" | "chapter">
    >
  >;
}

export interface MarkResult {
  score: number;
  total_marks: number;
  part_scores: string[];
  points_earned: string[];
  points_missed: string[];
  feedback: string;
  mode?: "offline" | "ai";
  model?: string;
}

export interface MistakeItem {
  key: string;
  subject: string;
  slug: string;
  form: string;
  chapter: string;
  addedAt: number;
  q: McqQuestion;
}

export interface ChapterStat {
  answered: number;
  correct: number;
}

export interface ExamRecord {
  id: string;
  subject: string;
  slug: string;
  form: string;
  score: number;
  total: number;
  pct: number;
  grade: string;
  elapsedSecs: number;
  date: number;
}

export interface ProgressState {
  xp: number;
  streak: number;
  bestStreak: number;
  answered: number;
  correct: number;
  mistakes: MistakeItem[];
  seenKeys: string[];
  chapterStats: Record<string, ChapterStat>;
  examHistory: ExamRecord[];
}

export interface PdfSection {
  title: string;
  start: number;
  end: number;
}

export interface LoadedPdf {
  name: string;
  numPages: number;
  sections: PdfSection[];
  pageTexts: Map<number, string>;
}
