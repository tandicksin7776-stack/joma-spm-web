# JomA+ · SPM KSSM Next.js PWA

A fast, installable, zero-lag Next.js Progressive Web App (PWA) for Malaysian **SPM KSSM** revision — built with Next.js 16, React 19, TypeScript, Tailwind CSS, and 100% pre-generated audited local KSSM banks.

## What's Inside
- **16 KSSM Subjects · 378 Audited Chapters · 4,158 Questions** (Form 1–5 for Mathematics & Science; Form 4–5 for the other 14 subjects), split into fast per-subject JSON bundles under `public/data/`.
- **378 Quick Revision Notes & 1,692 Formula/Rule Cards** with live full-form keyword search and one-click `.md` cheat-sheet download.
- **Timed SPM Kertas 1 Mock Exam Simulator** with countdown timer, question navigator, flag-for-review, official SPM grade prediction (`A+` to `G`), chapter weakness breakdown, and saved exam history.
- **Persistent Spaced-Repetition Mistake Review** (`localStorage` offline-first + optional Supabase cloud sync).
- **Private Browser-Side DELIMa PDF Matching** (`pdfjs-dist` reads textbook bookmarks and page ranges locally on-device).
- **Hybrid Subjective Grader & Tutor** (`/api/grade` and `/api/tutor`): works 100% zero-key offline out of the box, and automatically upgrades to live Gemini AI semantic grading when `GEMINI_API_KEY` is added.

## Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Deploy Free on Vercel (Never Sleeps)
1. Push this folder to a GitHub repository.
2. Import the repository at https://vercel.com/new and click **Deploy** (zero configuration needed).
3. *(Optional)* Add environment variables in Vercel Project Settings (see `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (after running `supabase/schema.sql`) for cross-device cloud sync.
   - `GEMINI_API_KEY` for live AI subjective marking & step-by-step AI Tutor explanations.

## Regenerating Split Data After Editing Master Banks
```bash
python scripts/prepare_data.py
```
