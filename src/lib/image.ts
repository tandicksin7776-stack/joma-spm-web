export interface CompressedImage {
  dataUrl: string;
  mimeType: string;
  data: string; // raw base64 without data: prefix
}

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BASE64_LEN = 2_800_000; // ~2.1 MB binary, well under Vercel's 4.5 MB body limit

/**
 * Server-safe validation for incoming base64 image payloads.
 */
export function sanitizeImageInput(
  raw: unknown
): { mimeType: string; data: string } | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as { mimeType?: unknown; data?: unknown };
  const mimeType = typeof obj.mimeType === "string" ? obj.mimeType.trim().toLowerCase() : "";
  const data = typeof obj.data === "string" ? obj.data.trim() : "";
  if (!ALLOWED_MIMES.has(mimeType)) return undefined;
  if (!data || data.length > MAX_BASE64_LEN) return undefined;
  // Basic base64 sanity check
  if (!/^[A-Za-z0-9+/=\s]+$/.test(data.slice(0, 256))) return undefined;
  return { mimeType, data: data.replace(/\s+/g, "") };
}

/**
 * Client-side helper: resizes & compresses any uploaded or pasted image File/Blob
 * into a crisp <=1280px JPEG so mobile camera photos upload fast to Gemini Vision.
 */
export async function compressImageFile(
  file: Blob,
  maxDim = 1280,
  quality = 0.82
): Promise<CompressedImage> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image file."));
      el.src = bitmapUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not available.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const mimeType = "image/jpeg";
    const dataUrl = canvas.toDataURL(mimeType, quality);
    const commaIdx = dataUrl.indexOf(",");
    const data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : "";
    if (!data || data.length > MAX_BASE64_LEN) {
      // Retry at slightly smaller size if still large
      const fallbackUrl = canvas.toDataURL(mimeType, 0.6);
      const idx2 = fallbackUrl.indexOf(",");
      return {
        dataUrl: fallbackUrl,
        mimeType,
        data: idx2 >= 0 ? fallbackUrl.slice(idx2 + 1) : "",
      };
    }
    return { dataUrl, mimeType, data };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
