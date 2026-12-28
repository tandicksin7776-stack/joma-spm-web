import type { MarkResult, RawSubjective } from "./types";

const STOP_WORDS = new Set([
  // English
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being", "to", "of", "in", "on", "at",
  "for", "by", "with", "from", "as", "into", "about", "that", "this", "these", "those", "it", "its",
  "and", "or", "but", "not", "if", "then", "than", "when", "where", "which", "who", "what", "why",
  "how", "can", "could", "will", "would", "should", "may", "might", "must", "do", "does", "did",
  "has", "have", "had", "also", "more", "most", "very", "such", "only", "one", "two", "three",
  "mark", "marks", "point", "points", "accept", "state", "explain", "describe", "correct", "answer",
  "using", "used", "between", "through", "during", "after", "before", "each", "both", "any", "all",
  // Bahasa Melayu
  "yang", "dan", "atau", "di", "ke", "dari", "daripada", "pada", "untuk", "bagi", "dengan", "oleh",
  "dalam", "adalah", "ialah", "ini", "itu", "tersebut", "akan", "telah", "boleh", "dapat", "juga",
  "serta", "kerana", "sebab", "jika", "apabila", "ketika", "seperti", "antara", "sebagai", "tidak",
  "bukan", "tiada", "ada", "lebih", "paling", "sangat", "amat", "hanya", "sahaja", "satu", "dua",
  "tiga", "markah", "jawapan", "nyatakan", "terangkan", "huraikan", "jelaskan", "betul", "tepat",
  "diterima", "mana", "lain", "setiap", "secara", "melalui", "terhadap", "kepada", "tentang", "iaitu",
]);

export function tokenize(text: string): Set<string> {
  const matches = String(text || "").toLowerCase().match(/[a-z0-9]+(?:[./-][a-z0-9]+)?/g) || [];
  const out = new Set<string>();
  for (const t of matches) {
    if (STOP_WORDS.has(t)) continue;
    if (t.length >= 3 || /\d/.test(t)) out.add(t);
  }
  return out;
}

export function normalizeQKey(questionText: string): string {
  return String(questionText || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f]+/g, " ")
    .trim();
}

const PART_RE = /^\s*(\([a-z]\)(?:\s*\([ivx]+\))?)/i;
const MARKS_RE = /[\[(](\d+)\s*mark(?:s|ah)?[\])]/gi;

function splitStudentParts(answer: string): Record<string, string> {
  const parts: Record<string, string> = {};
  const re = /(\([a-z]\)(?:\s*\([ivx]+\))?)/gi;
  const matches = [...answer.matchAll(re)];
  if (!matches.length) return parts;
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const label = m[1].replace(/\s+/g, "").toLowerCase();
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? answer.length) : answer.length;
    parts[label] = `${parts[label] || ""} ${answer.slice(start, end)}`.trim();
  }
  return parts;
}

function sumMarks(text: string): number {
  let total = 0;
  for (const m of text.matchAll(MARKS_RE)) {
    total += parseInt(m[1], 10);
  }
  return total;
}

function expandScheme(scheme: string[]): Array<{ part: string; pts: number; display: string }> {
  const expanded: Array<{ part: string; pts: number; display: string }> = [];
  for (const item of scheme) {
    const pm = item.match(PART_RE);
    const part = pm ? pm[1].replace(/\s+/g, "").toLowerCase() : "(a)";
    const rest = item.replace(PART_RE, "").trim();
    const clauses = rest.split(";").map((c) => c.trim()).filter(Boolean);
    const multiCount = clauses.filter((c) => sumMarks(c) > 0).length;
    if (clauses.length > 1 && multiCount >= 2) {
      for (const clause of clauses) {
        const pts = sumMarks(clause) || 1;
        expanded.push({ part, pts, display: `${part} ${clause}` });
      }
    } else {
      const pts = sumMarks(item) || 1;
      expanded.push({ part, pts, display: item });
    }
  }
  return expanded;
}

export function markSubjectiveOffline(
  language: string,
  question: Pick<RawSubjective, "total_marks" | "marking_scheme">,
  studentAnswer: string
): MarkResult {
  const total = Math.max(1, Number(question.total_marks || 10));
  const scheme = (question.marking_scheme || []).map(String);
  const expanded = expandScheme(scheme);
  const clean = String(studentAnswer || "").trim();
  const fullTokens = tokenize(clean);
  const partMap = splitStudentParts(clean);

  const pointsEarned: string[] = [];
  const pointsMissed: string[] = [];
  const partEarned: Record<string, number> = {};
  const partPossible: Record<string, number> = {};
  const partOrder: string[] = [];
  let rawEarned = 0;
  let rawPossible = 0;

  for (const { part, pts, display } of expanded) {
    rawPossible += pts;
    if (!(part in partPossible)) {
      partOrder.push(part);
      partPossible[part] = 0;
      partEarned[part] = 0;
    }
    partPossible[part] += pts;

    const body = display.replace(PART_RE, "").replace(MARKS_RE, "").trim();
    const keyToks = tokenize(body);
    const scopeText = partMap[part] || partMap[part.slice(0, 3)] || clean;
    const scopeTokens = new Set([...tokenize(scopeText), ...fullTokens]);

    let hits = 0;
    for (const tk of keyToks) {
      if (scopeTokens.has(tk)) hits++;
    }
    const ratio = keyToks.size ? hits / keyToks.size : 0;

    let earnedHere = 0;
    if (keyToks.size === 0) {
      earnedHere = fullTokens.size >= 4 ? pts : 0;
    } else if (ratio >= 0.45 || (hits >= 3 && ratio >= 0.3) || (keyToks.size <= 2 && hits >= 1)) {
      earnedHere = pts;
    } else if (pts >= 2 && (ratio >= 0.25 || hits >= 2)) {
      earnedHere = Math.max(1, Math.floor(pts / 2));
    }

    if (earnedHere > 0) {
      rawEarned += earnedHere;
      partEarned[part] += earnedHere;
      pointsEarned.push(display);
    } else {
      pointsMissed.push(display);
    }
  }

  let score = rawPossible > 0 && rawPossible !== total ? Math.round((rawEarned * total) / rawPossible) : rawEarned;
  score = Math.max(0, Math.min(score, total));

  const partScores = partOrder.map((p) => `${p} ${partEarned[p]}/${partPossible[p]}`);
  const pct = total ? Math.round((score / total) * 100) : 0;
  const isBm = String(language).toLowerCase().startsWith("bahasa");

  let feedback: string;
  if (isBm) {
    const tone =
      pct >= 80
        ? "Cemerlang! Jawapan anda merangkumi kebanyakan isi penting dalam skema pemarkahan."
        : pct >= 50
          ? "Usaha yang baik! Beberapa isi penting telah dinyatakan, namun masih ada poin yang boleh ditambah."
          : "Teruskan usaha! Semak semula kata kunci dan fakta utama bagi topik ini.";
    feedback = `${tone} Pemarkahan luar talian ini memadankan jawapan anda dengan kata kunci skema SPM (${pointsEarned.length}/${expanded.length} poin dipadankan). Bandingkan jawapan anda dengan skema pemarkahan dan jawapan contoh di bawah.`;
  } else {
    const tone =
      pct >= 80
        ? "Great work! Your answer covers most of the key points in the SPM marking scheme."
        : pct >= 50
          ? "Good effort! You captured several key points, with room to add more detail."
          : "Keep practising! Review the key terms and facts for this chapter.";
    feedback = `${tone} This offline marker checks your answer against SPM rubric keywords (${pointsEarned.length}/${expanded.length} scheme points matched). Compare your response with the marking scheme and model answer below.`;
  }

  return {
    score,
    total_marks: total,
    part_scores: partScores,
    points_earned: pointsEarned,
    points_missed: pointsMissed,
    feedback,
    mode: "offline",
  };
}

export function spmGradeFromPct(pct: number): { grade: string; label: string; color: string } {
  if (pct >= 90) return { grade: "A+", label: "Cemerlang Tertinggi", color: "#059669" };
  if (pct >= 80) return { grade: "A", label: "Cemerlang Tinggi", color: "#16a34a" };
  if (pct >= 70) return { grade: "A-", label: "Cemerlang", color: "#22c55e" };
  if (pct >= 65) return { grade: "B+", label: "Kepujian Tertinggi", color: "#2563eb" };
  if (pct >= 60) return { grade: "B", label: "Kepujian Tinggi", color: "#4f46e5" };
  if (pct >= 55) return { grade: "C+", label: "Kepujian Atas", color: "#7c3aed" };
  if (pct >= 50) return { grade: "C", label: "Kepujian", color: "#d97706" };
  if (pct >= 45) return { grade: "D", label: "Lulus Atas", color: "#ea580c" };
  if (pct >= 40) return { grade: "E", label: "Lulus", color: "#f97316" };
  return { grade: "G", label: "Gagal — Perlu Ulang Kaji", color: "#dc2626" };
}
