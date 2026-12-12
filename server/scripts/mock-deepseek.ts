/**
 * Local mock of the DeepSeek chat-completions API, for testing failure handling without a real key.
 * Run: npm run mock:deepseek   then start the API with DEEPSEEK_API_KEY=sk-mock DEEPSEEK_BASE_URL=http://localhost:5055
 * Pick a scenario by adding an interest like "scenario-malformed" (see the switch below).
 *
 * Also mocks ElevenLabs text-to-speech (POST /v1/text-to-speech/:voiceId), returning a short
 * playable WAV tone whose pitch depends on the voice. Use ELEVENLABS_API_KEY=mock
 * ELEVENLABS_BASE_URL=http://localhost:5055. Key "bad" → 401, voice "bad-voice" → 404.
 */
import http from "node:http";
import { generateDemoReply } from "../src/lib/demo.js";
import { recipientSchema } from "../src/schemas.js";

// Scenario is chosen by the first interest of the recipient in the prompt, e.g. "scenario-malformed".
const counters: Record<string, number> = {};

/** Build a mono 16-bit WAV with a soft tone; quiet on spaces/punctuation so lip sync has pauses. */
function toneWav(seconds: number, freq: number, text = ""): Buffer {
  const rate = 16000;
  const n = Math.floor(rate * seconds);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const ch = text[Math.floor((i / n) * text.length)] ?? "a";
    const voiced = /[\p{L}\p{N}]/u.test(ch) ? 1 : 0.03;
    const env = Math.min(1, i / 400, (n - i) / 400) * voiced * (0.6 + 0.4 * Math.sin((i / rate) * Math.PI * 6));
    buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * freq * i) / rate) * 6000 * env), 44 + i * 2);
  }
  return buf;
}
const log: string[] = [];
http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    if (req.url === "/log") { res.end(JSON.stringify(log)); return; }
    // Fake SerpApi Google Shopping: GET /search.json?engine=google_shopping&q=…&gl=…
    if (req.url?.startsWith("/search.json")) {
      const u = new URL(req.url, "http://mock");
      const q = u.searchParams.get("q") ?? "";
      const gl = u.searchParams.get("gl") ?? "us";
      log.push(`shop q="${q}" gl=${gl} key=${u.searchParams.get("api_key")}`);
      if (u.searchParams.get("api_key") === "bad") { res.writeHead(401); res.end('{"error":"Invalid API key. Your API key should be here: https://serpapi.com/manage-api-key"}'); return; }
      if (u.searchParams.get("engine") === "google_immersive_product") {
        const [, i, price, store] = (u.searchParams.get("page_token") ?? "").split("_");
        log.push(`shop-stores token=${u.searchParams.get("page_token")}`);
        const p = Number(price) || 100;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ product_results: { title: "Mock product", stores: [
          { name: "Pricey Boutique", link: `https://boutique.example/p/${i}`, extracted_price: p * 50, price: `${p * 50}` },
          { name: store, link: `https://${(store ?? "shop").toLowerCase()}.example/product/${i}`, extracted_price: p, price: `${p}` },
          { name: "Google", link: "https://www.google.com/shopping/whatever" },
        ] } }));
        return;
      }
      if (/nothing/i.test(q)) { res.end('{"error":"Google hasn\'t returned any results for this query."}'); return; }
      const sym: Record<string, [string, number]> = { in: ["₹", 400], us: ["$", 8], de: ["€", 7], uk: ["£", 6] };
      const [c, base] = sym[gl] ?? sym.us;
      const stores = ["Amazon", "Flipkart", "Etsy", "Target", "Myntra", "eBay"];
      const results = [0.6, 1.4, 3, 9, 2.2, 0.9].map((m, i) => {
        const price = Math.round(base * m * (1 + (q.length % 5) / 10));
        return {
          position: i + 1,
          title: `${q.replace(/\b\w/g, (x) => x.toUpperCase())} ${["Classic", "Deluxe", "Gift Set", "Premium Edition", "Mini", "Starter Kit"][i]}`,
          source: stores[i],
          price: `${c}${price.toLocaleString("en-US")}.00`,
          extracted_price: price,
          product_link: `https://www.google.com/search?ibp=oshop&q=${encodeURIComponent(q)}&prds=productid:mock${i}`,
          immersive_product_page_token: `mocktoken_${i}_${price}_${stores[i]}`,
          thumbnail: `https://placehold.co/96x96/png?text=${encodeURIComponent(stores[i])}`,
        };
      });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ shopping_results: results }));
      return;
    }
    const j = JSON.parse(body || "{}");
    const tts = req.url?.match(/^\/v1\/text-to-speech\/([^/?]+)/);
    if (tts) {
      const voice = decodeURIComponent(tts[1]);
      log.push(`tts voice=${voice} model=${j.model_id} key=${req.headers["xi-api-key"]} chars=${j.text?.length} style=${j.voice_settings?.style} text="${String(j.text).slice(0, 40)}"`);
      if (req.headers["xi-api-key"] === "bad") { res.writeHead(401); res.end('{"detail":"invalid_api_key"}'); return; }
      if (voice === "bad-voice") { res.writeHead(404); res.end('{"detail":"voice_not_found"}'); return; }
      const freq = 220 + (voice.charCodeAt(0) % 8) * 60;
      const text = String(j.text ?? "");
      const perChar = 0.065;
      const wav = toneWav(Math.max(0.6, text.length * perChar), freq, text);
      if (req.url?.includes("/with-timestamps")) {
        const chars = [...text];
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({
          audio_base64: wav.toString("base64"),
          alignment: {
            characters: chars,
            character_start_times_seconds: chars.map((_, i) => +(i * perChar).toFixed(3)),
            character_end_times_seconds: chars.map((_, i) => +((i + 1) * perChar).toFixed(3)),
          },
        }));
        return;
      }
      res.writeHead(200, { "content-type": "audio/wav" });
      res.end(wav);
      return;
    }
    const user = j.messages?.find((m: any) => m.role === "user")?.content ?? "";
    const scen = (user.match(/scenario-([a-z0-9-]+)/) ?? [])[1] ?? "good";
    counters[scen] = (counters[scen] ?? 0) + 1;
    const n = counters[scen];
    log.push(`${scen}#${n} model=${j.model} rf=${j.response_format?.type} max_tokens=${j.max_tokens} msgs=${j.messages.length} auth=${req.headers.authorization?.slice(0, 12)}`);
    const budget = Number((user.match(/MAXIMUM budget: ([\d.]+)/) ?? [])[1] ?? 1000);
    const r = recipientSchema.parse({ interests: ["Music"], budget, currency: "INR" });
    const good = generateDemoReply(r, { seed: n });
    const reply = (content: string, status = 200) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(status === 200 ? JSON.stringify({ id: "x", object: "chat.completion", created: 0, model: j.model, choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }] }) : content);
    };
    const err = (status: number, msg: string) => reply(JSON.stringify({ error: { message: msg, type: "error" } }), status);
    switch (scen) {
      case "good": return reply(JSON.stringify(good));
      case "malformed": return reply('{"gifts": [ {"name": "broken"');
      case "malformed-then-good": return n % 2 === 1 ? reply("Sure! Here's your debate: {not json}") : reply(JSON.stringify(good));
      case "empty-then-good": return n % 2 === 1 ? reply("") : reply(JSON.stringify(good));
      case "overbudget-then-good": { if (n % 2 === 1) { good.gifts[0].estimatedPrice = budget * 5; } return reply(JSON.stringify(good)); }
      case "server-error": return err(500, "internal");
      case "flaky": return n % 2 === 1 ? err(503, "overloaded") : reply(JSON.stringify(good));
      case "ratelimit": return err(429, "rate limited");
      case "auth": return err(401, "Authentication Fails, Your api key is invalid");
      case "unknown-model": return j.model === "deepseek-flash" ? err(400, "Model Not Exist") : reply(JSON.stringify(good));
      case "slow": return setTimeout(() => reply(JSON.stringify(good)), 8000);
      default: return reply(JSON.stringify(good));
    }
  });
}).listen(5055, () => console.log("mock deepseek on 5055"));
