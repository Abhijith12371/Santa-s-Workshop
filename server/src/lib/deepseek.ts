import OpenAI from "openai";
import { config } from "../config.js";
import { AppError, sleep } from "./errors.js";

let client: OpenAI | null = null;

/** Lazily create the DeepSeek client (OpenAI-compatible SDK). The key never leaves the server. */
export function getDeepSeek(): OpenAI {
  if (!client) {
    client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL || "https://api.deepseek.com",
      timeout: config.timeoutMs,
      maxRetries: 0, // retries are handled (and bounded) by callDeepSeekJSON
    });
  }
  return client;
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export interface JsonCallResult {
  raw: string;
  model: string;
}

let activeModel = config.model;

function isUnknownModelError(err: unknown): boolean {
  if (!(err instanceof OpenAI.APIError)) return false;
  const msg = `${err.message ?? ""}`.toLowerCase();
  return (err.status === 400 || err.status === 404) && msg.includes("model");
}

/** Translate SDK/network errors into AppErrors and say whether they are worth retrying. */
export function classifyError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof OpenAI.APIConnectionTimeoutError) {
    return new AppError(504, "AI_TIMEOUT", "The elves took too long to answer (DeepSeek timed out).", undefined, true);
  }
  if (err instanceof OpenAI.APIConnectionError) {
    return new AppError(503, "AI_UNAVAILABLE", "Couldn't reach DeepSeek. Check the network and try again.", undefined, true);
  }
  if (err instanceof OpenAI.APIError) {
    const s = err.status ?? 0;
    if (s === 401 || s === 403)
      return new AppError(502, "AI_AUTH_ERROR", "DeepSeek rejected the API key. Check DEEPSEEK_API_KEY on the server.");
    if (s === 402)
      return new AppError(502, "AI_AUTH_ERROR", "The DeepSeek account has insufficient balance.");
    if (s === 429)
      return new AppError(429, "AI_RATE_LIMITED", "DeepSeek is rate-limiting us. Give the elves a moment and try again.", undefined, true);
    if (s >= 500)
      return new AppError(503, "AI_UNAVAILABLE", "DeepSeek is having trouble right now. Please try again.", undefined, true);
    return new AppError(502, "AI_BAD_RESPONSE", `DeepSeek returned an error: ${err.message}`);
  }
  return new AppError(500, "INTERNAL_ERROR", err instanceof Error ? err.message : "Unknown error");
}

/**
 * One chat completion in JSON mode with bounded retries for recoverable failures
 * (timeouts, 429, 5xx, empty content). Unknown-model errors fall back once to the fallback model.
 */
export async function callDeepSeekJSON(messages: ChatMessage[], signal?: AbortSignal): Promise<JsonCallResult> {
  const maxTransportAttempts = 3;
  let lastErr: AppError | null = null;

  for (let attempt = 1; attempt <= maxTransportAttempts; attempt++) {
    try {
      const response = await getDeepSeek().chat.completions.create(
        {
          model: activeModel,
          messages,
          response_format: { type: "json_object" },
          max_tokens: 6000,
          temperature: 1.1,
        },
        { signal },
      );
      const raw = response.choices?.[0]?.message?.content?.trim() ?? "";
      if (!raw) {
        // DeepSeek's JSON mode can occasionally return empty content — treat as retryable.
        throw new AppError(502, "AI_BAD_RESPONSE", "DeepSeek returned an empty response.", undefined, true);
      }
      return { raw, model: response.model || activeModel };
    } catch (err) {
      if (signal?.aborted) throw new AppError(499 as number, "INTERNAL_ERROR", "Request cancelled");
      if (isUnknownModelError(err) && activeModel !== config.fallbackModel) {
        console.warn(`[deepseek] model "${activeModel}" rejected; falling back to "${config.fallbackModel}"`);
        activeModel = config.fallbackModel;
        attempt--; // model swap doesn't count as an attempt
        continue;
      }
      lastErr = classifyError(err);
      console.warn(`[deepseek] attempt ${attempt} failed: ${lastErr.code} ${lastErr.message}`);
      if (!lastErr.retryable || attempt === maxTransportAttempts) throw lastErr;
      const retryAfter = err instanceof OpenAI.APIError ? Number(err.headers?.get?.("retry-after")) : NaN;
      const backoff = Number.isFinite(retryAfter) ? Math.min(retryAfter * 1000, 8000) : 800 * 2 ** (attempt - 1);
      await sleep(backoff + Math.random() * 300);
    }
  }
  throw lastErr ?? new AppError(500, "INTERNAL_ERROR", "Unknown DeepSeek failure");
}

export function currentModel() {
  return activeModel;
}
