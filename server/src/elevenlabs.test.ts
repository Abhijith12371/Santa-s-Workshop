import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { config } from "./config.js";
import { cleanForSpeech, synthesize } from "./lib/elevenlabs.js";
import { AppError } from "./lib/errors.js";

// Enable ElevenLabs with a fake key for these tests (fetch is mocked; nothing leaves the machine).
config.elevenLabs.enabled = true;
config.elevenLabs.apiKey = "test-key";

const okAudio = (bytes: number[]) =>
  new Response(
    JSON.stringify({
      audio_base64: Buffer.from(bytes).toString("base64"),
      alignment: { characters: ["H", "i"], character_start_times_seconds: [0, 0.1], character_end_times_seconds: [0.1, 0.2] },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

function mockFetch(handler: (url: string, init: RequestInit) => Response) {
  const calls: { url: string; body: any; headers: any }[] = [];
  const m = mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)), headers: init.headers });
    return handler(url, init);
  });
  return { calls, restore: () => m.mock.restore() };
}

test("cleanForSpeech strips stage directions and emoji", () => {
  assert.equal(cleanForSpeech("It's fine. *sniffles into scarf* 🎄 Really ✔"), "It's fine. Really");
});

test("synthesize sends the character's voice + settings and caches the result", async () => {
  const f = mockFetch(() => okAudio([1, 2, 3]));
  try {
    const a = await synthesize("Per my checklist, item one.", "practical");
    const b = await synthesize("Per my checklist, item one.", "practical");
    assert.equal(a.contentType, "audio/mpeg");
    assert.equal(a.body.length, 3);
    assert.deepEqual(a.alignment, { chars: ["H", "i"], starts: [0, 0.1], ends: [0.1, 0.2] });
    assert.equal(b, a);
    assert.equal(f.calls.length, 1, "second call must be served from cache");
    assert.ok(f.calls[0].url.includes(`/v1/text-to-speech/${config.elevenLabs.voices.practical}/with-timestamps`));
    assert.equal((f.calls[0].headers as any)["xi-api-key"], "test-key");
    assert.equal(f.calls[0].body.model_id, config.elevenLabs.model);
    assert.ok(typeof f.calls[0].body.voice_settings.stability === "number");
  } finally {
    f.restore();
  }
});

test("different speakers use different voices", async () => {
  const f = mockFetch(() => okAudio([9]));
  try {
    await synthesize("Ho ho ho, merry Christmas!", "santa");
    await synthesize("Ho ho ho, merry Christmas!", "chaotic");
    assert.notEqual(f.calls[0].url, f.calls[1].url);
  } finally {
    f.restore();
  }
});

test("bad key → AI_AUTH_ERROR without retry", async () => {
  const f = mockFetch(() => new Response("{}", { status: 401 }));
  try {
    await assert.rejects(synthesize("auth test line", "santa"), (e: unknown) => e instanceof AppError && e.code === "AI_AUTH_ERROR");
    assert.equal(f.calls.length, 1);
  } finally {
    f.restore();
  }
});

test("unknown voice → AI_BAD_RESPONSE naming the speaker", async () => {
  const f = mockFetch(() => new Response('{"detail":"voice_not_found"}', { status: 404 }));
  try {
    await assert.rejects(synthesize("voice test line", "sentimental"), (e: unknown) => e instanceof AppError && /sentimental/.test(e.message));
  } finally {
    f.restore();
  }
});

test("5xx is retried once, then succeeds", async () => {
  let n = 0;
  const f = mockFetch(() => (++n === 1 ? new Response("", { status: 503 }) : okAudio([7])));
  try {
    const a = await synthesize("retry test line", "chaotic");
    assert.equal(a.body[0], 7);
    assert.equal(f.calls.length, 2);
  } finally {
    f.restore();
  }
});

test("symbol-only text is rejected without calling ElevenLabs", async () => {
  const f = mockFetch(() => okAudio([1]));
  try {
    await assert.rejects(synthesize("🎄🎁 !!", "santa"), (e: unknown) => e instanceof AppError && e.code === "VALIDATION_ERROR");
    assert.equal(f.calls.length, 0);
  } finally {
    f.restore();
  }
});

test("missing alignment still returns audio (lip sync falls back to loudness)", async () => {
  const f = mockFetch(() => new Response(JSON.stringify({ audio_base64: Buffer.from([5, 5]).toString("base64") }), { status: 200 }));
  try {
    const a = await synthesize("no timings line", "santa");
    assert.equal(a.body.length, 2);
    assert.equal(a.alignment, null);
  } finally {
    f.restore();
  }
});

test("empty audio is retried as a bad response", async () => {
  const f = mockFetch(() => new Response(JSON.stringify({ audio_base64: "" }), { status: 200 }));
  try {
    await assert.rejects(synthesize("empty audio line", "santa"), (e: unknown) => e instanceof AppError && e.code === "AI_BAD_RESPONSE");
    assert.equal(f.calls.length, 2);
  } finally {
    f.restore();
  }
});
