import { createHash } from "node:crypto";
import { z } from "zod";
import { config } from "../config.js";
import { AppError } from "./errors.js";

/**
 * ElevenLabs text-to-speech proxy. The browser never sees the API key: it sends
 * { text, speaker } to /api/tts and gets audio bytes back.
 */

export const SPEAKERS = ["practical", "sentimental", "chaotic", "santa"] as const;
export type Speaker = (typeof SPEAKERS)[number];

export const ttsRequestSchema = z.object({
  text: z.string().trim().min(1, "Nothing to say").max(600, "Line is too long for TTS"),
  speaker: z.enum(SPEAKERS),
});

interface VoiceSettings {
  stability: number;
  similarity_boost: number;
  style: number;
  use_speaker_boost: boolean;
}

/** Per-character voice tuning. Voice IDs come from config (env-overridable). */
const SETTINGS: Record<Speaker, VoiceSettings> = {
  // Professor Pip: measured, precise
  practical: { stability: 0.6, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true },
  // Holly Heart: warm, expressive
  sentimental: { stability: 0.35, similarity_boost: 0.8, style: 0.6, use_speaker_boost: true },
  // Jingle Zap: wild, very expressive
  chaotic: { stability: 0.2, similarity_boost: 0.75, style: 0.85, use_speaker_boost: true },
  // Santa: steady, jolly
  santa: { stability: 0.55, similarity_boost: 0.85, style: 0.45, use_speaker_boost: true },
};

/** Per-character timing from ElevenLabs, used by the frontend for lip sync and text reveal. */
export interface Alignment {
  chars: string[];
  starts: number[];
  ends: number[];
}

export interface CachedAudio {
  body: Buffer;
  contentType: string;
  alignment: Alignment | null;
}

interface TimestampResponse {
  audio_base64?: string;
  alignment?: { characters?: string[]; character_start_times_seconds?: number[]; character_end_times_seconds?: number[] } | null;
  normalized_alignment?: TimestampResponse["alignment"];
}

function toAlignment(a: TimestampResponse["alignment"]): Alignment | null {
  if (!a?.characters?.length || !a.character_start_times_seconds || !a.character_end_times_seconds) return null;
  const n = Math.min(a.characters.length, a.character_start_times_seconds.length, a.character_end_times_seconds.length);
  return {
    chars: a.characters.slice(0, n),
    starts: a.character_start_times_seconds.slice(0, n),
    ends: a.character_end_times_seconds.slice(0, n),
  };
}

/** Small in-memory LRU so replays don't spend credits twice. */
const MAX_CACHE = 300;
const cache = new Map<string, CachedAudio>();
const inFlight = new Map<string, Promise<CachedAudio>>();

function cacheGet(key: string) {
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
  }
  return hit;
}
function cacheSet(key: string, v: CachedAudio) {
  cache.set(key, v);
  while (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
}

/** Strip stage directions (*sniffles*) and emoji that TTS would read awkwardly. */
export function cleanForSpeech(text: string) {
  return text
    .replace(/\*[^*]+\*/g, "")
    .replace(/[\p{Extended_Pictographic}✔✨]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchFromElevenLabs(text: string, speaker: Speaker): Promise<CachedAudio> {
  const voiceId = config.elevenLabs.voices[speaker];
  // The with-timestamps endpoint returns audio plus per-character timings (for lip sync).
  const url = `${config.elevenLabs.baseURL}/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=mp3_44100_128`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  let lastErr: AppError | null = null;

  try {
    for (let attempt = 1; attempt <= 2; attempt++) {
      let res: Response;
      try {
        res = await fetch(url, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "xi-api-key": config.elevenLabs.apiKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ text, model_id: config.elevenLabs.model, voice_settings: SETTINGS[speaker] }),
        });
      } catch {
        if (controller.signal.aborted) throw new AppError(504, "AI_TIMEOUT", "The voice service took too long.");
        lastErr = new AppError(503, "AI_UNAVAILABLE", "Couldn't reach ElevenLabs.", undefined, true);
        continue;
      }

      if (res.ok) {
        let data: TimestampResponse;
        try {
          data = (await res.json()) as TimestampResponse;
        } catch {
          lastErr = new AppError(502, "AI_BAD_RESPONSE", "ElevenLabs returned an unreadable response.", undefined, true);
          continue;
        }
        const body = Buffer.from(data.audio_base64 ?? "", "base64");
        if (!body.length) {
          lastErr = new AppError(502, "AI_BAD_RESPONSE", "ElevenLabs returned empty audio.", undefined, true);
          continue;
        }
        return { body, contentType: "audio/mpeg", alignment: toAlignment(data.alignment) ?? toAlignment(data.normalized_alignment) };
      }

      const detail = (await res.text().catch(() => "")).slice(0, 300);
      console.warn(`[elevenlabs] ${res.status} for ${speaker}: ${detail}`);
      if (res.status === 401 || res.status === 403) {
        // Free ElevenLabs accounts are often blocked from cloud-server IPs ("unusual activity").
        if (/unusual_activity|unusual activity/i.test(detail))
          throw new AppError(502, "AI_AUTH_ERROR", "ElevenLabs blocked this server (free plans are often blocked on cloud hosts). A paid ElevenLabs plan fixes this; browser voices are used meanwhile.");
        throw new AppError(502, "AI_AUTH_ERROR", "ElevenLabs rejected the API key (check ELEVENLABS_API_KEY).");
      }
      if (res.status === 429) {
        lastErr = new AppError(429, "AI_RATE_LIMITED", "ElevenLabs is rate-limiting or out of credits.", undefined, true);
      } else if (res.status >= 500) {
        lastErr = new AppError(503, "AI_UNAVAILABLE", "ElevenLabs is having trouble.", undefined, true);
      } else {
        throw new AppError(502, "AI_BAD_RESPONSE", `ElevenLabs couldn't voice this line (${res.status}). Check the voice ID for "${speaker}".`);
      }
      await new Promise((r) => setTimeout(r, 700));
    }
  } finally {
    clearTimeout(timer);
  }
  throw lastErr ?? new AppError(502, "AI_BAD_RESPONSE", "ElevenLabs failed.");
}

export async function synthesize(rawText: string, speaker: Speaker): Promise<CachedAudio> {
  if (!config.elevenLabs.enabled) throw new AppError(404, "NOT_FOUND", "ElevenLabs voices are not configured on this server.");
  const text = cleanForSpeech(rawText);
  // Don't spend credits on lines with nothing speakable (only symbols/punctuation).
  if (!/[\p{L}\p{N}]/u.test(text)) throw new AppError(400, "VALIDATION_ERROR", "Nothing to say");
  const key = createHash("sha1").update(`${speaker}|${config.elevenLabs.voices[speaker]}|${config.elevenLabs.model}|${text}`).digest("hex");
  const hit = cacheGet(key);
  if (hit) return hit;
  const pending = inFlight.get(key);
  if (pending) return pending;
  const p = fetchFromElevenLabs(text, speaker)
    .then((audio) => {
      cacheSet(key, audio);
      return audio;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  return p;
}
