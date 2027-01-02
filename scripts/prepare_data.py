"""Split the audited SPM KSSM question bank and revision notes into fast,
per-subject static JSON files under public/data/ for the Next.js PWA.

Run:  c:\\Users\\TAN DICK SIN\\Documents\\antigravity_spm\\.venv\\Scripts\\python.exe scripts\\prepare_data.py
"""
from __future__ import annotations

import importlib.util
import json
import re
from pathlib import Path

SRC_DIR = Path(r"c:\Users\TAN DICK SIN\Documents\antigravity_spm")
OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "data"
Q_OUT = OUT_DIR / "questions"
N_OUT = OUT_DIR / "notes"
Q_OUT.mkdir(parents=True, exist_ok=True)
N_OUT.mkdir(parents=True, exist_ok=True)

spec = importlib.util.spec_from_file_location("syllabus", SRC_DIR / "syllabus.py")
syllabus = importlib.util.module_from_spec(spec)
spec.loader.exec_module(syllabus)

STYLE = {
    "Bahasa Melayu": ("📝", "Bahasa Melayu", "#e11d48", "#fff1f2", "Core"),
    "English": ("🔤", "English", "#0284c7", "#f0f9ff", "Core"),
    "Sejarah": ("🏛️", "Sejarah", "#d97706", "#fffbeb", "Core"),
    "Pendidikan Islam": ("🕌", "Pend. Islam", "#059669", "#ecfdf5", "Core"),
    "Pendidikan Moral": ("🤝", "Pend. Moral", "#7c3aed", "#f5f3ff", "Core"),
    "Mathematics (Matematik)": ("➗", "Mathematics", "#ea580c", "#fff7ed", "STEM"),
    "Additional Mathematics (Matematik Tambahan)": ("📐", "Add Maths", "#dc2626", "#fef2f2", "STEM"),
    "Physics (Fizik)": ("⚛️", "Physics", "#4f46e5", "#eef2ff", "STEM"),
    "Chemistry (Kimia)": ("🧪", "Chemistry", "#0d9488", "#f0fdfa", "STEM"),
    "Biology (Biologi)": ("🧬", "Biology", "#16a34a", "#f0fdf4", "STEM"),
    "Science (Sains)": ("🔬", "Science", "#0891b2", "#ecfeff", "STEM"),
    "Prinsip Perakaunan (Accounting)": ("📊", "Accounting", "#475569", "#f8fafc", "Elective"),
    "Ekonomi (Economics)": ("💹", "Ekonomi", "#65a30d", "#f7fee7", "Elective"),
    "Perniagaan (Business)": ("💼", "Perniagaan", "#c026d3", "#fdf4ff", "Elective"),
    "Geografi (Geography)": ("🌏", "Geografi", "#0f766e", "#f0fdfa", "Elective"),
    "Sains Komputer (Computer Science)": ("💻", "Sains Komputer", "#2563eb", "#eff6ff", "STEM"),
}


def slugify(subject: str) -> str:
    base = subject.split("(")[0].strip().lower()
    return re.sub(r"[^a-z0-9]+", "-", base).strip("-")


qbank = json.loads((SRC_DIR / "data" / "questions.json").read_text(encoding="utf-8"))
nbank = json.loads((SRC_DIR / "data" / "notes.json").read_text(encoding="utf-8"))

manifest_subjects = []
totals = {"subjects": 0, "chapters": 0, "mcqs": 0, "subjective": 0, "formulas": 0, "points": 0}

for subj in syllabus.SUBJECTS:
    slug = slugify(subj)
    icon, short, accent, tint, category = STYLE[subj]
    forms = syllabus.forms_of(subj)
    paper_obj, paper_written = syllabus.PAPERS[subj]
    if slug == "geografi" and not paper_written:
        paper_obj, paper_written = "Kertas 1", "Kertas 2"
    elif slug == "sains-komputer" and not paper_written:
        paper_obj, paper_written = None, "Kertas 1"

    subj_q_forms: dict = {}
    subj_n_forms: dict = {}
    chapters_by_form: dict[str, list[str]] = {}
    lang = "English"
    s_chapters = 0
    s_mcqs = 0
    s_subj = 0
    s_formulas = 0
    s_points = 0

    for form in forms:
        chs = syllabus.CHAPTERS[subj][form]
        chapters_by_form[form] = chs
        subj_q_forms[form] = {}
        subj_n_forms[form] = {}
        for ch in chs:
            q_entry = qbank["subjects"][subj][form][ch]
            n_entry = nbank["subjects"][subj][form][ch]
            lang = q_entry.get("language") or lang

            # Store clean compact MCQ & subjective records
            mcqs = [
                {
                    "question": str(q["question"]),
                    "options": {k: str(q["options"][k]) for k in ("A", "B", "C", "D")},
                    "answer": str(q["answer"]).strip().upper()[:1],
                    "explanation": str(q.get("explanation", "")),
                    "level": str(q.get("level", "Understanding")),
                    "difficulty": str(q.get("difficulty", "Medium")),
                }
                for q in q_entry["mcq"]
            ]
            subjs = [
                {
                    "question": str(s["question"]),
                    "total_marks": max(1, int(s.get("total_marks", 10))),
                    "difficulty": str(s.get("difficulty", "Medium")),
                    "marking_scheme": [str(p) for p in s.get("marking_scheme", [])],
                    "model_answer": str(s.get("model_answer", "")),
                }
                for s in q_entry["subjective"]
            ]
            subj_q_forms[form][ch] = {"language": lang, "mcq": mcqs, "subjective": subjs}
            subj_n_forms[form][ch] = {
                "language": n_entry.get("language", lang),
                "summary": str(n_entry.get("summary", "")),
                "key_points": [str(p) for p in n_entry.get("key_points", [])],
                "formulas_or_rules": [
                    {
                        "name": str(f["name"]),
                        "expression": str(f["expression"]),
                        "note": str(f.get("note", "")),
                    }
                    for f in n_entry.get("formulas_or_rules", [])
                ],
                "exam_tips": [str(t) for t in n_entry.get("exam_tips", [])],
            }

            s_chapters += 1
            s_mcqs += len(mcqs)
            s_subj += len(subjs)
            s_formulas += len(subj_n_forms[form][ch]["formulas_or_rules"])
            s_points += len(subj_n_forms[form][ch]["key_points"])

    (Q_OUT / f"{slug}.json").write_text(
        json.dumps({"subject": subj, "slug": slug, "language": lang, "forms": subj_q_forms}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    (N_OUT / f"{slug}.json").write_text(
        json.dumps({"subject": subj, "slug": slug, "language": lang, "forms": subj_n_forms}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    manifest_subjects.append({
        "name": subj,
        "slug": slug,
        "icon": icon,
        "short": short,
        "accent": accent,
        "tint": tint,
        "category": category,
        "language": lang,
        "forms": forms,
        "chapters": chapters_by_form,
        "papers": {"objective": paper_obj, "written": paper_written},
        "counts": {
            "chapters": s_chapters,
            "mcqs": s_mcqs,
            "subjective": s_subj,
            "formulas": s_formulas,
        },
    })

    totals["subjects"] += 1
    totals["chapters"] += s_chapters
    totals["mcqs"] += s_mcqs
    totals["subjective"] += s_subj
    totals["formulas"] += s_formulas
    totals["points"] += s_points

assert totals["subjects"] == 16, totals
assert totals["chapters"] == 378, totals
assert totals["mcqs"] == 3780, totals
assert totals["subjective"] == 378, totals

manifest = {
    "version": 1,
    "totals": totals,
    "subjects": manifest_subjects,
}
(OUT_DIR / "manifest.json").write_text(
    json.dumps(manifest, ensure_ascii=False, separators=(",", ":")),
    encoding="utf-8",
)

print("DATA SPLIT COMPLETE:", json.dumps(totals))
max_q = max((p.stat().st_size, p.name) for p in Q_OUT.glob("*.json"))
max_n = max((p.stat().st_size, p.name) for p in N_OUT.glob("*.json"))
print(f"manifest.json: {(OUT_DIR / 'manifest.json').stat().st_size:,} B | largest Q: {max_q[1]} ({max_q[0]:,} B) | largest N: {max_n[1]} ({max_n[0]:,} B)")
