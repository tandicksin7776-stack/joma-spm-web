import { generateText, Output } from "ai";
import type { z } from "zod";

export type AiProviderKind = "gemini-direct" | "vercel-ai-gateway" | "offline";

export interface GeminiImageInput {
  mimeType: string;
  data: string; // raw base64 without data: prefix
}

export interface GeminiChatMessage {
  role: "user" | "assistant";
  text: string;
  image?: GeminiImageInput;
}

export interface AiStatusInfo {
  configured: boolean;
  provider: AiProviderKind;
  model: string;
}

const DEFAULT_DIRECT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_DIRECT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-2.5-flash"];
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

export function getAiStatus(): AiStatusInfo {
  if (getDirectKey()) {
    return {
      configured: true,
      provider: "gemini-direct",
      model: (process.env.GEMINI_MODEL || DEFAULT_DIRECT_MODEL).trim(),
    };
  }
  if ((process.env.AI_GATEWAY_API_KEY || "").trim()) {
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

function getDirectModels(): string[] {
  const preferred = (process.env.GEMINI_MODEL || DEFAULT_DIRECT_MODEL).trim();
  return Array.from(new Set([preferred, ...FALLBACK_DIRECT_MODELS].filter(Boolean)));
}

function getDirectEndpoints(model: string, key: string): Array<{ label: string; url: string }> {
  const encodedModel = encodeURIComponent(model);
  const encodedKey = encodeURIComponent(key);
  const aiStudio = {
    label: "ai-studio",
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent?key=${encodedKey}`,
  };
  const vertexExpress = {
    label: "vertex-express",
    url: `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodedModel}:generateContent?key=${encodedKey}`,
  };
  // Google AI Studio keys (both AIza... and newer AQ.... keys) use generativelanguage.googleapis.com first;
  // fall back to Vertex AI Express Mode only if AI Studio rejects auth.
  return [aiStudio, vertexExpress];
}

function extractCandidateText(data: unknown): string {
  const candidates = (
    data as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    }
  )?.candidates;
  const parts = candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  const nonThought = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("")
    .trim();
  if (nonThought) return nonThought;
  return parts
    .filter((p) => typeof p.text === "string")
    .map((p) => p.text)
    .join("")
    .trim();
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return trimmed;
}

/**
 * Generate plain text via Gemini (Direct GEMINI_API_KEY first, then Vercel AI Gateway via AI SDK).
 * Returns null if no live AI backend succeeded so callers can fall back seamlessly.
 */
export async function geminiGenerateText(params: {
  instructions: string;
  prompt?: string;
  messages?: GeminiChatMessage[];
  temperature?: number;
  maxOutputTokens?: number;
}): Promise<{ text: string; provider: AiProviderKind; model: string } | null> {
  const { instructions, prompt, messages, temperature = 0.3, maxOutputTokens = 650 } = params;
  const turns: GeminiChatMessage[] =
    messages && messages.length > 0
      ? messages
      : prompt
        ? [{ role: "user", text: prompt }]
        : [];
  if (turns.length === 0) return null;

  const directKey = getDirectKey();
  if (directKey) {
    const tokenBudget = Math.max(maxOutputTokens, 1600);
    const contents = turns.map((m) => {
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (m.image?.data && m.image?.mimeType) {
        parts.push({ inlineData: { mimeType: m.image.mimeType, data: m.image.data } });
      }
      if (m.text) {
        parts.push({ text: m.text });
      }
      return {
        role: m.role === "assistant" ? "model" : "user",
        parts,
      };
    });
    for (const model of getDirectModels()) {
      for (const ep of getDirectEndpoints(model, directKey)) {
        try {
          const res = await fetch(ep.url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: instructions }] },
              contents,
              generationConfig: { temperature, maxOutputTokens: tokenBudget },
            }),
          });
          if (res.ok) {
            const data = await res.json();
            const text = extractCandidateText(data);
            if (text) {
              return { text, provider: "gemini-direct", model };
            }
          } else {
            const errSnippet = (await res.text().catch(() => "")).slice(0, 240);
            console.warn(`Direct Gemini (${ep.label}/${model}) text HTTP ${res.status}: ${errSnippet}`);
            if (res.status !== 401 && res.status !== 403) break; // Key works on this endpoint; try next model instead of vertex-express
          }
        } catch (err) {
          console.warn(
            `Direct Gemini (${ep.label}/${model}) text failed:`,
            err instanceof Error ? err.message : err
          );
        }
      }
    }
  }

  if (hasGatewayAuth()) {
    const model = (process.env.AI_GATEWAY_MODEL || DEFAULT_GATEWAY_MODEL).trim();
    try {
      const result = await generateText({
        model,
        instructions,
        messages: turns.map((m) =>
          m.role === "user" && m.image
            ? {
                role: "user" as const,
                content: [
                  {
                    type: "image" as const,
                    image: `data:${m.image.mimeType};base64,${m.image.data}`,
                  },
                  { type: "text" as const, text: m.text },
                ],
              }
            : { role: m.role, content: m.text }
        ),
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
  image?: GeminiImageInput;
  schema: T;
  jsonFormatGuide: string;
  temperature?: number;
}): Promise<{ object: z.infer<T>; provider: AiProviderKind; model: string } | null> {
  const { instructions, prompt, image, schema, jsonFormatGuide, temperature = 0.2 } = params;

  const directKey = getDirectKey();
  if (directKey) {
    const userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (image?.data && image?.mimeType) {
      userParts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
    }
    userParts.push({ text: prompt });

    for (const model of getDirectModels()) {
      for (const ep of getDirectEndpoints(model, directKey)) {
        try {
          const res = await fetch(ep.url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: `${instructions}\n\n${jsonFormatGuide}` }] },
              contents: [{ role: "user", parts: userParts }],
              generationConfig: {
                responseMimeType: "application/json",
                temperature,
                maxOutputTokens: 8192,
              },
            }),
          });
          if (res.ok) {
            const data = await res.json();
            const raw = stripJsonFences(extractCandidateText(data));
            if (raw) {
              const parsed = schema.safeParse(JSON.parse(raw));
              if (parsed.success) {
                return { object: parsed.data, provider: "gemini-direct", model };
              }
              console.warn(`Direct Gemini (${ep.label}/${model}) JSON schema mismatch:`, parsed.error.issues);
            }
          } else {
            const errSnippet = (await res.text().catch(() => "")).slice(0, 240);
            console.warn(`Direct Gemini (${ep.label}/${model}) object HTTP ${res.status}: ${errSnippet}`);
            if (res.status !== 401 && res.status !== 403) break; // Key works on this endpoint; try next model instead of vertex-express
          }
        } catch (err) {
          console.warn(
            `Direct Gemini (${ep.label}/${model}) object failed:`,
            err instanceof Error ? err.message : err
          );
        }
      }
    }
  }

  if (hasGatewayAuth()) {
    const model = (process.env.AI_GATEWAY_MODEL || DEFAULT_GATEWAY_MODEL).trim();
    try {
      const result = image
        ? await generateText({
            model,
            instructions,
            messages: [
              {
                role: "user",
                content: [
                  { type: "image", image: `data:${image.mimeType};base64,${image.data}` },
                  { type: "text", text: prompt },
                ],
              },
            ],
            output: Output.object({ schema }),
            temperature,
          })
        : await generateText({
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
