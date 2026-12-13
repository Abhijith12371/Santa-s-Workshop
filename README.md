# 🎅 Santa's Workshop — The Great Elf Debate

**Three Elves. One Perfect Gift.**

Tell the workshop about someone special. Three opinionated AI elves pitch gifts, argue about them over three rounds, and Santa reads the whole debate before picking the winner. The page is styled like a small Christmas adventure game. **DeepSeek** writes the gift ideas and the debate, called through the OpenAI-compatible Node SDK. **ElevenLabs** (optional) gives each elf and Santa a natural voice.

| Character | Personality | Cares about |
|---|---|---|
| 🤓 **Professor Pip**, the Practical Elf | Glasses, checklist, dry wit | Usefulness, quality, durability, value |
| 💖 **Holly Heart**, the Sentimental Elf | Pink scarf, teary-eyed | Personal meaning, memories, connection |
| ⚡ **Jingle Zap**, the Chaotic Elf | Messy hair, sparkler, CAPS LOCK | Surprise, creativity, fun |
| 🎅 **Santa Claus** | Wise and jolly | Reads the whole debate, then decides |

---

## ✨ Features

**Core (hackathon requirements)**
- A recipient form. Only **interests** and **budget** are required. Interests can be picked from chips or typed in. Supports INR, USD, EUR and GBP.
- One structured DeepSeek call produces **3 gift ideas within budget**, a **3-round debate** and **Santa's verdict**.
- The backend validates the reply with **Zod**. Every gift must fit the budget, prices must be positive, scores must be 0–10, there must be 3 distinct gifts (one per elf), and the winner must be one of them. Round-2 lines must name the other elves' gifts. The remaining budget is **recalculated on the server**.
- If the reply breaks a rule, the server asks the model to repair it, up to 3 attempts. Timeouts, 429s, 5xx errors and empty replies are retried with backoff, also up to a fixed limit.

**Experience**
- An illustrated workshop built from hand-made SVGs and CSS: wood panelling, a parchment UI, falling snow, twinkling lights, a tree, a fireplace you can click to stoke, and a reindeer flying past.
- Each elf is drawn differently (silhouette, prop, palette) and has 11 animated expressions.
- **The debate stage:** the elves sit around a wooden table. The text types out line by line. The camera pans to whoever is speaking and a spotlight follows them. Elves react with emotes when another elf argues with them. Round banners mark each round, gift cards pop up as gifts are pitched, and you can inspect a gift from the table.
- Playback controls: **pause / resume, next line, skip to Santa, 1× / 1.5× / 2× speed**, a transcript drawer, and keyboard shortcuts (Space, →).
- **Santa's verdict:** Santa makes a cinematic entrance, a mystery box glitters, and **"Unwrap Santa's Pick"** opens it with confetti and a fanfare. The winning elf celebrates and the losing elves sulk in their own funny ways.
- The results show the estimated price, the remaining budget, Santa's reasoning, why the gift fits, the runner-ups, bonus ideas, and **shop search links** (Google Shopping, Amazon for your region, Etsy).
- **Ask the Elves Again:** six feedback options (cheaper, more creative, more personal, more practical, an experience, surprise me) plus a free-text note. Every idea suggested so far is sent back so the elves don't repeat themselves.
- **Santa's Nice List** is saved in LocalStorage. It supports multiple recipients, an overall Christmas budget, estimated spend vs. purchased vs. remaining, a purchased checkbox, delete (with confirmation), **Replace** (runs a new debate and swaps the item in place), and export to **CSV / JSON / copy / print**.

**Extras**
- A Christmas countdown, a synthesised "ho-ho-ho", sound effects, and optional background music: a public-domain *Jingle Bells* played as a music box through the Web Audio API, with no audio files.
- **Natural character voices with ElevenLabs.** Each elf and Santa has their own voice and voice settings: calm and precise for Pip, warm for Holly, wild for Jingle, jolly for Santa. The debate waits for each line to finish, the next lines are fetched ahead of time, pause/resume control the audio, and the server caches clips so replays don't use credits.
- **3D workshop.** The whole site plays out in a three.js room (React Three Fiber) behind every page: the elves sit at their debate table, the camera moves for each step (landing, form, debate, verdict, Nice List) and flies to whichever elf is speaking, and each elf's mouth follows the voice. On the landing page, **Explore 3D Room** lets you drag to look around and click the elves, fireplace, tree or Nice List scroll. At the verdict, click the gift box on the table to unwrap Santa's pick. The elves are one static model (`client/public/models/workshop.glb`, reduced from a 135 MB Tripo export to 2.7 MB); the room is built in code.
- **Group gifting.** Switch the form to **A group** to find one gift for everyone in a team, class or family (2–200 people). Enter the budget per person or as a total (the other is shown live). The elves argue about group problems (buying 25 of something, delivery before Christmas, suiting everyone), the server keeps every unit price within the per-person budget, and Santa's verdict, the live listings and the Nice List all show unit price × group size. Buy opens the store page, where you set the quantity.
- **Live buy links (SerpApi).** Santa's pick shows real listings from Google Shopping (store, listed price, image), keeping only ones priced within the budget. **Buy** goes straight to the store's own product page (Amazon, Flipkart, Etsy…): on click, the server looks up that product's store offers and redirects to the named store, or the cheapest store within budget. Looking it up on click uses one extra SerpApi search per purchase click instead of one per listing. The other gifts have a "Find it in stores" button. The AI writes a short shopping phrase for each gift so searches find real products. Without a SerpApi key the app shows shop search links instead.
- **Meet the Workshop intro.** The first time you enter, Santa and each elf step forward and explain their role (voiced and lip-synced when voices are on), ending with a three-step "how it works". You can skip it, and the form's **Meet the elves** button replays it.
- **Lip sync.** ElevenLabs returns the exact timing of every character it speaks, so each character's mouth makes the right shape for the sound: lips pressed for M/B/P, round for O/U/W, wide for E/I, teeth on the lip for F/V. The jaw opens with the voice's real loudness, and the speech-bubble text appears in step with the voice. With browser speech, mouths follow the word-boundary events instead. Without an ElevenLabs key, or if ElevenLabs fails, the app falls back to the browser's built-in speech with a different pitch and rate for each character.
- A **shareable 1080×1350 recommendation card**, shared through the Web Share API or downloaded as a PNG.
- Easter eggs: the **Konami code** (↑↑↓↓←→←→BA), clicking the **tree star 5 times**, and typing **"hohoho"**.
- Sound, music, voice and **reduced-motion** toggles. Reduced motion follows the `prefers-reduced-motion` setting by default.
- Keyboard accessible: real buttons, ARIA switches and labels, focus rings, a live region that announces debate lines, and modal dialogs that handle focus and close on Esc.
- A **clearly labelled demo mode** whenever the server has no DeepSeek key.

---

## 🧱 Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 19 + Vite + TypeScript, Tailwind CSS, Framer Motion, Lucide React |
| Backend | Node.js + Express 5 + TypeScript |
| AI | DeepSeek (`https://api.deepseek.com`, `/chat/completions`, JSON mode) via the `openai` SDK |
| Shop listings | SerpApi Google Shopping search, called from the server |
| Voices | ElevenLabs text-to-speech, called from the server (`/v1/text-to-speech/{voice_id}`), with browser speech as a fallback |
| Validation | Zod (requests and AI replies) |
| Security | Helmet, CORS allowlist, `express-rate-limit`, 64 KB body limit; both API keys stay on the server |
| Persistence | LocalStorage (Nice List, settings, last recipient) |

```
.
├── client/                 React app
│   └── src/
│       ├── components/art/ SVG elves, Santa, tree, fireplace, snow, confetti
│       ├── components/     GiftCard, TopBar, loading/error screens
│       ├── views/          Landing, GiftForm, DebateStage, Verdict, NiceList
│       └── lib/            api, audio (Web Audio), speech (TTS), storage, share card
└── server/
    ├── src/
    │   ├── app.ts          Express app, routes, CORS, rate limits, errors
    │   ├── orchestrator.ts Multi-personality debate orchestrator + repair loop
    │   ├── prompts.ts      System prompt (4 personas + JSON example) and user prompts
    │   ├── schemas.ts      Zod schemas for requests and AI responses
    │   └── lib/            deepseek client, elevenlabs voices, validator, demo generator, shop search links
    ├── scripts/mock-deepseek.ts  Local fake DeepSeek + ElevenLabs for failure testing
    └── .env.example
```

---

## 🚀 Getting started

**Requirements:** Node.js 20+ (tested on Node 24) and npm.

```bash
# 1. Install everything (root + server + client)
npm run install:all

# 2. Configure the backend
cp server/.env.example server/.env
#    then edit server/.env and set DEEPSEEK_API_KEY=sk-...
#    (leave the placeholder to run in demo mode)
#    optional: set ELEVENLABS_API_KEY=... for natural elf voices

# 3. Run API (http://localhost:5000) and web app (http://localhost:5173) together
npm run dev
```

Open **http://localhost:5173**. In development, Vite proxies `/api` to the backend.

### Environment variables (`server/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `DEEPSEEK_API_KEY` | none | Your DeepSeek key. **Server only.** Never use a `VITE_` prefix for it. |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | DeepSeek endpoint |
| `DEEPSEEK_MODEL` | `deepseek-flash` | Model name |
| `DEEPSEEK_FALLBACK_MODEL` | `deepseek-chat` | Used automatically if the API rejects `DEEPSEEK_MODEL` as unknown |
| `PORT` | `5000` | API port |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated list of browser origins allowed to call the API |
| `AI_RATE_LIMIT_PER_MINUTE` | `10` | Debates allowed per IP per minute |
| `DEEPSEEK_TIMEOUT_MS` | `120000` | Timeout for each DeepSeek attempt |
| `SERPAPI_API_KEY` | none | Optional. Turns on live shop listings. **Server only.** |
| `SHOPPING_RATE_LIMIT_PER_MINUTE` | `20` | Shop searches allowed per IP per minute |
| `ELEVENLABS_API_KEY` | none | Optional. Turns on natural voices. **Server only.** |
| `ELEVENLABS_MODEL` | `eleven_flash_v2_5` | ElevenLabs model (fast and cheap). `eleven_multilingual_v2` sounds richer but is slower. |
| `ELEVENLABS_VOICE_PRACTICAL` | `onwK4e9ZLuTAKqWW03F9` (Daniel) | Professor Pip's voice ID |
| `ELEVENLABS_VOICE_SENTIMENTAL` | `pFZP5JQG7iQjIQuC4Bku` (Lily) | Holly Heart's voice ID |
| `ELEVENLABS_VOICE_CHAOTIC` | `IKne3meq5aSn9XLyUdCD` (Charlie) | Jingle Zap's voice ID |
| `ELEVENLABS_VOICE_SANTA` | `JBFqnCBsd6RMkjVDRZzb` (George) | Santa's voice ID |
| `TTS_RATE_LIMIT_PER_MINUTE` | `80` | Voice lines allowed per IP per minute (one debate is about 14 lines) |

The frontend has one optional variable: `VITE_API_URL`, the API's base URL, for when the frontend and API are hosted separately. It never contains a secret.

### Natural voices (ElevenLabs)
1. Create an API key at [elevenlabs.io](https://elevenlabs.io) (profile → API keys) and set `ELEVENLABS_API_KEY` in `server/.env`. If you restrict the key's permissions, it needs **Text to Speech** access.
2. Restart the server. The startup log says `Voices: ElevenLabs (...)` and `/api/health` reports `"tts": "elevenlabs"`.
3. In the app, open the ⚙ menu and turn on **Elf voices (ElevenLabs)**.

The defaults are premade ElevenLabs voices. If your account doesn't have one of them, or you want different characters, copy a voice ID from your ElevenLabs Voice Library into the matching `ELEVENLABS_VOICE_*` variable. ElevenLabs charges credits per character, and one debate plus the verdict is roughly 1,500–2,500 characters. The server caches every clip in memory, so replaying a debate is free.

### Demo mode
If `DEEPSEEK_API_KEY` is missing or still the placeholder, the server runs in **demo mode**. Debates come from built-in templates. The UI shows a *Demo mode* badge and banner, and each result is labelled *Demo debate / Demo result*. Real AI mode never uses these templates. If a real AI call fails, the error screen also offers **"Use demo mode instead"** so a live demo can keep going.

---

## 🔌 API

### `GET /api/health`
```json
{ "ok": true, "mode": "ai", "provider": "deepseek", "model": "deepseek-flash", "tts": "elevenlabs", "time": "…" }
```

### `POST /api/generate-debate`
```json
{
  "recipient": {
    "name": "Maya", "relationship": "Best friend", "ageGroup": "Young adult (18–25)",
    "interests": ["Coffee", "Reading"], "personality": "Cozy, funny",
    "budget": 3000, "currency": "INR",
    "preferences": "Personal things", "avoid": "Perfume"
  }
}
```

Group gifts use the same routes: add `"groupSize": 25` to `recipient`, and `budget` becomes the per-person limit.

### `POST /api/products`
```json
{ "query": "reading journal", "budget": 3000, "currency": "INR" }
```
Returns `{ query, currency, listings: [{ title, store, price, priceText, buyUrl, image }], totalFound, fetchedAt }`. `buyUrl` is a direct store link, or `/api/buy/:id`, which redirects to the store's product page (falling back to Google's product page if no store link is found, or a shop search if the link has expired). Listings come straight from Google Shopping via SerpApi, filtered to `price ≤ budget`, the right currency and `https` links. Results are cached for 6 hours. Returns `404` when `SERPAPI_API_KEY` isn't set.

### `POST /api/tts`
```json
{ "text": "Item one on my checklist…", "speaker": "practical" }
```
`speaker` is one of `practical | sentimental | chaotic | santa`, and `text` can be up to 600 characters. The response is JSON: `{ audio, contentType, alignment }`, where `audio` is base64 MP3 and `alignment` gives per-character start and end times (from ElevenLabs' `with-timestamps` endpoint) for lip sync. Returns `404` when ElevenLabs isn't configured; the frontend then uses browser speech.

### `POST /api/regenerate-debate`
```json
{
  "recipient": { "...": "same as above" },
  "previous": { "gifts": [{ "name": "Personalised Coffee Journal", "elf": "sentimental", "estimatedPrice": 1740 }], "winningGiftName": "Personalised Coffee Journal" },
  "feedback": { "options": ["cheaper", "experience"], "custom": "She already has a grinder" }
}
```

Both POST routes return:
```jsonc
{
  "id": "uuid", "mode": "ai", "model": "deepseek-flash", "budget": 3000, "currency": "INR",
  "gifts": [{ "id": "gift_1", "elf": "practical", "name": "…", "estimatedPrice": 1500, "currency": "INR",
              "priceIsEstimate": true, "description": "…", "reason": "…",
              "scores": { "practicality": 9, "sentimentalValue": 7, "creativity": 6, "budgetFit": 10 },
              "searchLinks": [{ "label": "Amazon", "url": "https://www.amazon.in/s?k=…" }] }],
  "debate": [{ "round": 1, "speaker": "practical", "target": "chaotic", "dialogue": "…", "expression": "confident" }],
  "verdict": { "winningGiftId": "gift_1", "winningElf": "practical", "reason": "…", "matchReason": "…",
               "santaAnnouncement": "…", "winnerCelebration": "…", "loserReactions": { "…": "…" },
               "remainingBudget": 1500 },
  "alternatives": [{ "name": "…", "estimatedPrice": 700, "currency": "INR", "description": "…", "searchLinks": [] }],
  "warnings": []
}
```

Errors look like `{ "error": { "code": "AI_TIMEOUT", "message": "…", "retryable": true } }`. The codes are: `VALIDATION_ERROR` (400), `RATE_LIMITED` / `AI_RATE_LIMITED` (429), `AI_AUTH_ERROR`, `AI_BAD_RESPONSE` (502), `AI_UNAVAILABLE` (503) and `AI_TIMEOUT` (504).

### How the orchestrator works
1. **One request per debate.** The system prompt defines all four personalities, the rules, and a full JSON example. Each request asks for `response_format: { type: "json_object" }` and sets `max_tokens: 6000`.
2. The reply is parsed. Code fences and stray text around the JSON are tolerated. The reply is then validated against the Zod schema and the business rules.
3. If any rule fails, the bad answer and a list of the problems go back to the model as a **repair prompt**, up to 3 attempts.
4. Transport errors (timeout, 429, 5xx, empty content) are retried separately, up to 3 times, with exponential backoff and support for `Retry-After`. Auth and billing errors fail immediately with a clear message.
5. The server then normalises the result: it assigns ids, fixes the winner's elf, **recomputes the remaining budget**, drops alternatives that go over budget, and builds **search-only** shop URLs.
6. Identical requests that arrive while one is already running share the same response, so a double click doesn't trigger a second DeepSeek call. The frontend also blocks duplicate submits and can cancel a request.

---

## 🧪 Testing

```bash
npm test                 # 37 backend tests (node:test)
```
The tests cover: a valid reply and the budget recalculation, code-fenced JSON, malformed JSON, an empty reply, over-budget gifts, negative prices, out-of-range scores, an invalid winner id, a missing or duplicated elf, ideas the user already rejected, over-budget alternatives, invalid budgets and currencies, every currency with tiny to huge budgets in demo mode, URL encoding of search links, and the repair loop's success and give-up paths. The ElevenLabs tests (with `fetch` mocked) cover: the right voice and settings for each character, caching, stripping stage directions and emoji, bad-key and unknown-voice errors, retrying a 5xx, and refusing text that has nothing to say.

**Failure-mode testing without a real key.** Run the local fake DeepSeek server:
```bash
cd server
npm run mock:deepseek                       # fake DeepSeek on :5055
# in another terminal:
DEEPSEEK_API_KEY=sk-mock DEEPSEEK_BASE_URL=http://localhost:5055 PORT=5077 npx tsx src/index.ts
```
Then enter an interest named after a scenario, e.g. `scenario-malformed`. The scenarios are:
`good`, `malformed`, `malformed-then-good`, `empty-then-good`, `overbudget-then-good`, `server-error`, `flaky`, `ratelimit`, `auth`, `unknown-model` and `slow`.
The same mock fakes SerpApi too: start the API with `SERPAPI_API_KEY=mock SERPAPI_BASE_URL=http://localhost:5055` to see listings, some priced over budget so you can watch the filter work. It fakes ElevenLabs too. Start the API with `ELEVENLABS_API_KEY=mock ELEVENLABS_BASE_URL=http://localhost:5055` and every line plays a short tone, a different pitch for each character. Use `ELEVENLABS_API_KEY=bad` to watch the fallback to browser voices. Each one was run end to end during development. The recoverable cases succeed after retrying, and the others show friendly error codes in the UI.

---

## ☁️ Deployment

### Option A: a single service (simplest)
The Express server also serves the built frontend, so the site and the API share one origin.
```bash
npm run install:all
npm run build            # builds server/dist and client/dist
NODE_ENV=production npm start
```
#### Render (one click with the included `render.yaml`)
1. Push this project to a GitHub repository. `.env` files are git-ignored, so your keys stay on your machine.
2. In the [Render dashboard](https://dashboard.render.com): **New → Blueprint**, then pick the repository.
3. Render reads `render.yaml` and asks for `DEEPSEEK_API_KEY`, `ELEVENLABS_API_KEY` and `SERPAPI_API_KEY`. Paste them in (leave the optional ones empty to use browser voices and search links).
4. Click **Apply**. The first build takes a few minutes, then the app is live at `https://santas-workshop-XXXX.onrender.com`. Render checks `/api/health`.

Notes:
- The free plan sleeps after about 15 minutes without visitors; the first visit after that takes 30–60 seconds to wake up.
- Each push to the repo redeploys automatically.
- Free ElevenLabs accounts are often blocked when called from cloud servers ("unusual activity"). The app then falls back to browser voices; a paid ElevenLabs plan avoids it.
- To set it up by hand instead of the Blueprint: Web Service, build command `npm ci --include=dev && npm ci --include=dev --prefix server && npm ci --include=dev --prefix client && npm run build`, start command `npm start`, plus the environment variables above.

#### Railway / Fly.io / others
- Build command: `npm run install:all && npm run build` (make sure dev dependencies are installed during the build)
- Start command: `npm start`
- Environment: `DEEPSEEK_API_KEY`, `NODE_ENV=production`, and optionally `ELEVENLABS_API_KEY` and `DEEPSEEK_MODEL`. Most hosts set `PORT` for you.

### Option B: separate frontend and API
- **API** (Render, Railway…): root `server/`, build `npm install && npm run build`, start `npm start`. Set `CORS_ORIGIN=https://your-frontend.example`.
- **Frontend** (Vercel, Netlify…): root `client/`, build `npm run build`, output `dist`. Set `VITE_API_URL=https://your-api.example`.

---

## 🔒 Safety and honesty notes
- The DeepSeek and ElevenLabs keys only exist on the server and are never sent to the browser. The voice route is rate-limited, caps each line at 600 characters, and only accepts the four character names, so the endpoint can't be used to voice arbitrary long text.
- The AI's prices are labelled **"est."**. Real listings only come from Google Shopping (via SerpApi), are shown exactly as returned with the time they were checked, and are filtered to the budget. The app never invents product listings, prices, reviews or stock levels.
- For very small budgets (≈ ₹600 / $12 / €12 / £10 or less), the prompt steers the elves towards handmade gifts and low-cost experiences.

Made with ❤️, ☕ and a lot of elf arguments.
