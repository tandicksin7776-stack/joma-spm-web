import type { LoadedPdf, PdfSection } from "./types";

/**
 * 100% client-side DELIMa textbook PDF reader using pdfjs-dist.
 * Files stay strictly in browser memory — never uploaded to any server.
 */
export async function parseTextbookPdf(file: File): Promise<LoadedPdf> {
  const pdfjs = await import("pdfjs-dist");
  // Use official unpkg worker matching installed pdfjs-dist version (works seamlessly on Vercel & localhost)
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const doc = await loadingTask.promise;
  const numPages = doc.numPages;

  // Extract top-level PDF outline bookmarks into chapter page ranges
  const sections: PdfSection[] = [];
  try {
    const outline = await doc.getOutline();
    if (outline && outline.length) {
      const starts: Array<{ title: string; start: number }> = [];
      for (const item of outline) {
        let dest = item.dest;
        if (typeof dest === "string") {
          dest = await doc.getDestination(dest);
        }
        if (Array.isArray(dest) && dest[0]) {
          try {
            const pageIdx = await doc.getPageIndex(dest[0]);
            const title = String(item.title || "").trim();
            if (title) starts.push({ title, start: pageIdx + 1 });
          } catch {
            // Skip invalid bookmark destinations
          }
        }
      }
      starts.sort((a, b) => a.start - b.start);
      for (let i = 0; i < starts.length; i++) {
        const end = i + 1 < starts.length ? Math.max(starts[i].start, starts[i + 1].start - 1) : numPages;
        sections.push({ title: starts[i].title, start: starts[i].start, end });
      }
    }
  } catch {
    // No bookmarks in PDF — user selects page range manually
  }

  return {
    name: file.name,
    numPages,
    sections,
    pageTexts: new Map<number, string>(),
  };
}

export async function extractPdfPages(
  file: File,
  pdf: LoadedPdf,
  startPage: number,
  endPage: number
): Promise<Map<number, string>> {
  const s = Math.max(1, Math.min(startPage, pdf.numPages));
  const e = Math.max(s, Math.min(endPage, pdf.numPages));
  if (e - s > 40) {
    throw new Error("Please select at most 40 pages at a time for fast browser matching.");
  }

  // Check if all requested pages are already cached
  let missing = false;
  for (let p = s; p <= e; p++) {
    if (!pdf.pageTexts.has(p)) {
      missing = true;
      break;
    }
  }
  if (!missing) return pdf.pageTexts;

  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }
  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;

  for (let p = s; p <= e; p++) {
    if (pdf.pageTexts.has(p)) continue;
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const text = content.items
      .map((it) => ("str" in it ? it.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    pdf.pageTexts.set(p, text);
  }

  let hasAnyText = false;
  for (let p = s; p <= e; p++) {
    if ((pdf.pageTexts.get(p) || "").length > 10) {
      hasAnyText = true;
      break;
    }
  }
  if (!hasAnyText) {
    throw new Error("No selectable text found on those pages (it may be a scanned image PDF). Try another page range.");
  }
  return pdf.pageTexts;
}
