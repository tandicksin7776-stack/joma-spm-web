import { generateText, Output } from "ai";
import type { z } from "zod";

export type AiProviderKind = "gemini-direct" | "vercel-ai-gateway" | "offline";

export interface AiStatusInfo {
  configured: boolean;
  provider: AiProviderKind;
  model: string;
}

const DEFAULT_DIRECT_MODEL = "gemini-2.5-flash";
const DEFAULT_GATEWAY_MODEL = "google/gemini-2.5-flash";
const VERCEL_REQ_CTX_SYMBOL = Symbol.for("@vercel/request-context");

function getDirectKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "").trim();
}

function getRuntimeOidcToken(reqHeaders?: Headers): string {
  const fromReq = reqHeaders?.get("x-vercel-oidc-token")?.trim();
  if (fromReq) return fromReq;
  const ctx = (
    globalThis as Record<
      symbol,
      { get?: () => { headers?: Record<string, string | undefined> } } | undefined
    >
  )[VERCEL_REQ_CTX_SYMBOL]?.get?.();
  const fromCtx = ctx?.headers?.["x-vercel-oidc-token"]?.trim();
  if (fromCtx) return fromCtx;
  return (process.env.VERCEL_OIDC_TOKEN || "").trim();
}

function hasGatewayAuth(reqHeaders?: Headers): boolean {
  return Boolean((process.env.AI_GATEWAY_API_KEY || "").trim() || getRuntimeOidcToken(reqHeaders));
}

export function getAiStatus(reqHeaders?: Headers): AiStatusInfo {
  if (getDirectKey()) {
    return {
      configured: true,
      provider: "gemini-direct",
      model: (process.env.GEMINI_MODEL || DEFAULT_DIRECT_MODEL).trim(),
    };
  }
  if (hasGatewayAuth(reqHeaders)) {
    return {
      configured: true,
      provider: "vercel-ai-gateway",
      model: (process.env.AI_GATEWAY_MODEL || DEFAULT_GATEWAY_MODEL).trim(),
    };
  }
  return {
    configured: false,
    provider: "offline",
    model: "offline-rubric",
  };
}

/**
 * Generate plain text via Gemini (Direct GEMINI_API_KEY first, then Vercel AI Gateway via AI SDK).
 * Returns null if no live AI backend succeeded so callers can fall back seamlessly.
 */
export async function geminiGenerateText(params: {
  instructions: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
}): Promise<{ text: string; provider: AiProviderKind; model: string } | null> {
  const { instructions, prompt, temperature = 0.3, maxOutputTokens = 650 } = params;

  const directKey = getDirectKey();
  if (directKey) {
    const model = (process.env.GEMINI_MODEL || DEFAULT_DIRECT_MODEL).trim();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(directKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: instructions }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature, maxOutputTokens },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof text === "string" && text.trim()) {
          return { text: text.trim(), provider: "gemini-direct", model };
        }
      } else {
        console.warn(`Direct Gemini text HTTP ${res.status}`);
      }
    } catch (err) {
      console.warn("Direct Gemini text failed:", err);
    }
  }

  if (hasGatewayAuth()) {
    const model = (process.env.AI_GATEWAY_MODEL || DEFAULT_GATEWAY_MODEL).trim();
    try {
      const result = await generateText({
        model,
        instructions,
        prompt,
        temperature,
        maxOutputTokens,
      });
      if (result.text?.trim()) {
        return { text: result.text.trim(), provider: "vercel-ai-gateway", model };
      }
    } catch (err) {
      console.warn("Vercel AI Gateway text failed:", err);
    }
  }

  return null;
}

/**
 * Generate Zod-validated structured JSON via Gemini (Direct GEMINI_API_KEY first,
 * then Vercel AI Gateway using AI SDK 7 Output.object()).
 */
export async function geminiGenerateObject<T extends z.ZodType>(params: {
  instructions: string;
  prompt: string;
  schema: T;
  jsonFormatGuide: string;
  temperature?: number;
}): Promise<{ object: z.infer<T>; provider: AiProviderKind; model: string } | null> {
  const { instructions, prompt, schema, jsonFormatGuide, temperature = 0.2 } = params;

  const directKey = getDirectKey();
  if (directKey) {
    const model = (process.env.GEMINI_MODEL || DEFAULT_DIRECT_MODEL).trim();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(directKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: `${instructions}\n\n${jsonFormatGuide}` }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature,
            },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof raw === "string" && raw.trim()) {
          const parsed = schema.safeParse(JSON.parse(raw));
          if (parsed.success) {
            return { object: parsed.data, provider: "gemini-direct", model };
          }
          console.warn("Direct Gemini JSON schema validation failed:", parsed.error.issues);
        }
      } else {
        console.warn(`Direct Gemini object HTTP ${res.status}`);
      }
    } catch (err) {
      console.warn("Direct Gemini object failed:", err);
    }
  }

  if (hasGatewayAuth()) {
    const model = (process.env.AI_GATEWAY_MODEL || DEFAULT_GATEWAY_MODEL).trim();
    try {
      const result = await generateText({
        model,
        instructions,
        prompt,
        output: Output.object({ schema }),
        temperature,
      });
      if (result.output) {
        return { object: result.output as z.infer<T>, provider: "vercel-ai-gateway", model };
      }
    } catch (err) {
      console.warn("Vercel AI Gateway object failed:", err);
    }
  }

  return null;
}
