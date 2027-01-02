import {
  Atom,
  BookOpen,
  BookText,
  Briefcase,
  Calculator,
  Code2,
  Dna,
  FlaskConical,
  Globe,
  Landmark,
  Languages,
  Microscope,
  MoonStar,
  Receipt,
  Scale,
  Sigma,
  TrendingUp,
} from "lucide-react";

export type SubjectStream = "Core" | "STEM" | "Commerce";

export interface SubjectVisualTheme {
  paper: string; // Rich pastel notebook cover color
  spine: string; // Deep saturated spine & badge color
  stream: SubjectStream;
}

export const SUBJECT_THEMES: Record<string, SubjectVisualTheme> = {
  "bahasa-melayu": { paper: "#FFD8DF", spine: "#E11D48", stream: "Core" },
  english: { paper: "#CFEAFE", spine: "#0284C7", stream: "Core" },
  sejarah: { paper: "#FFE7A8", spine: "#D97706", stream: "Core" },
  "pendidikan-islam": { paper: "#C8F3DD", spine: "#059669", stream: "Core" },
  "pendidikan-moral": { paper: "#E5DBFF", spine: "#7C3AED", stream: "Core" },
  mathematics: { paper: "#FFD9BA", spine: "#EA580C", stream: "Core" },
  "additional-mathematics": { paper: "#FFD1D1", spine: "#DC2626", stream: "STEM" },
  physics: { paper: "#D9E0FF", spine: "#4338CA", stream: "STEM" },
  chemistry: { paper: "#C4F2EA", spine: "#0D9488", stream: "STEM" },
  biology: { paper: "#D3F7C8", spine: "#16A34A", stream: "STEM" },
  science: { paper: "#C7EFFA", spine: "#0891B2", stream: "STEM" },
  "sains-komputer": { paper: "#D2E3FF", spine: "#2563EB", stream: "STEM" },
  "prinsip-perakaunan": { paper: "#E4E8F0", spine: "#334155", stream: "Commerce" },
  ekonomi: { paper: "#E5F7B8", spine: "#4D7C0F", stream: "Commerce" },
  perniagaan: { paper: "#F7D4FF", spine: "#A21CAF", stream: "Commerce" },
  geografi: { paper: "#C5F2E4", spine: "#0F766E", stream: "Commerce" },
};

export function getSubjectTheme(slug: string): SubjectVisualTheme {
  return SUBJECT_THEMES[slug] || { paper: "#FFE7A8", spine: "#EA580C", stream: "Core" };
}

interface SubjectIconProps {
  slug: string;
  className?: string;
}

export function SubjectIcon({ slug, className = "h-4 w-4" }: SubjectIconProps) {
  switch (slug) {
    case "bahasa-melayu":
      return <BookText className={className} />;
    case "english":
      return <Languages className={className} />;
    case "sejarah":
      return <Landmark className={className} />;
    case "pendidikan-islam":
      return <MoonStar className={className} />;
    case "pendidikan-moral":
      return <Scale className={className} />;
    case "mathematics":
      return <Calculator className={className} />;
    case "additional-mathematics":
      return <Sigma className={className} />;
    case "physics":
      return <Atom className={className} />;
    case "chemistry":
      return <FlaskConical className={className} />;
    case "biology":
      return <Dna className={className} />;
    case "science":
      return <Microscope className={className} />;
    case "prinsip-perakaunan":
      return <Receipt className={className} />;
    case "ekonomi":
      return <TrendingUp className={className} />;
    case "perniagaan":
      return <Briefcase className={className} />;
    case "geografi":
      return <Globe className={className} />;
    case "sains-komputer":
      return <Code2 className={className} />;
    default:
      return <BookOpen className={className} />;
  }
}
