import dotenv from "dotenv";

dotenv.config({ quiet: true } as dotenv.DotenvConfigOptions);

const PLACEHOLDER_KEYS = new Set(["", "your_api_key_here", "your_elevenlabs_key_here", "your_serpapi_key_here", "changeme", "sk-xxx"]);

const rawKey = (process.env.DEEPSEEK_API_KEY ?? "").trim();
const elevenKey = (process.env.ELEVENLABS_API_KEY ?? "").trim();
const serpKey = (process.env.SERPAPI_API_KEY ?? "").trim();

export const config = {
  port: Number(process.env.PORT) || 5000,
  apiKey: rawKey,
  hasApiKey: !PLACEHOLDER_KEYS.has(rawKey),
  baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
  model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
  fallbackModel: process.env.DEEPSEEK_FALLBACK_MODEL || "deepseek-chat",
  timeoutMs: Number(process.env.DEEPSEEK_TIMEOUT_MS) || 120_000,
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  aiRateLimitPerMinute: Number(process.env.AI_RATE_LIMIT_PER_MINUTE) || 10,
  maxAttempts: 3,
  shopping: {
    apiKey: serpKey,
    enabled: !PLACEHOLDER_KEYS.has(serpKey),
    baseURL: (process.env.SERPAPI_BASE_URL || "https://serpapi.com").replace(/\/$/, ""),
    ratePerMinute: Number(process.env.SHOPPING_RATE_LIMIT_PER_MINUTE) || 20,
  },
  elevenLabs: {
    apiKey: elevenKey,
    enabled: !PLACEHOLDER_KEYS.has(elevenKey) && process.env.ELEVENLABS_ENABLED !== "false",
    baseURL: (process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io").replace(/\/$/, ""),
    model: process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5",
    ratePerMinute: Number(process.env.TTS_RATE_LIMIT_PER_MINUTE) || 80,
    // Default voices from ElevenLabs' premade library; override with your own voice IDs.
    voices: {
      practical: process.env.ELEVENLABS_VOICE_PRACTICAL || "onwK4e9ZLuTAKqWW03F9", // Daniel — crisp British professor
      sentimental: process.env.ELEVENLABS_VOICE_SENTIMENTAL || "pFZP5JQG7iQjIQuC4Bku", // Lily — warm and gentle
      chaotic: process.env.ELEVENLABS_VOICE_CHAOTIC || "IKne3meq5aSn9XLyUdCD", // Charlie — energetic
      santa: process.env.ELEVENLABS_VOICE_SANTA || "JBFqnCBsd6RMkjVDRZzb", // George — warm storyteller
    },
  },
  isProduction: process.env.NODE_ENV === "production",
};
