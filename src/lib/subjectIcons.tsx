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
