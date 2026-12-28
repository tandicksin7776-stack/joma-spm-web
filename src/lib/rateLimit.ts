/**
 * Lightweight in-memory sliding-window rate limiter per client IP.
 * Protects optional Gemini AI endpoints (/api/grade, /api/tutor) against quota spam.
 */
const buckets = new Map<string, number[]>();

export function checkRateLimit(
  req: Request,
  bucketPrefix: string,
  maxRequests = 25,
  windowMs = 60_000
): { ok: boolean; retryAfterSec: number } {
  const fwd = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "local";
  const ip = fwd.split(",")[0].trim() || "local";
  const key = `${bucketPrefix}:${ip}`;
  const now = Date.now();
  const cutoff = now - windowMs;

  const recent = (buckets.get(key) || []).filter((ts) => ts > cutoff);
  if (recent.length >= maxRequests) {
    const oldest = recent[0];
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
  }
  recent.push(now);
  buckets.set(key, recent);

  // Prevent unbounded memory growth across long-lived serverless instances
  if (buckets.size > 1000) {
    for (const [k, v] of buckets.entries()) {
      if (!v.length || v[v.length - 1] <= cutoff) buckets.delete(k);
    }
  }
  return { ok: true, retryAfterSec: 0 };
}
