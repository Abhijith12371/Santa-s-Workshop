import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { z } from "zod";
import { config } from "./config.js";
import { currentModel } from "./lib/deepseek.js";
import { AppError } from "./lib/errors.js";
import { synthesize, ttsRequestSchema } from "./lib/elevenlabs.js";
import { buyIdSchema, expiredLinkFallback, findProducts, productsRequestSchema, resolveBuyLink } from "./lib/products.js";
import { CURRENCIES } from "./schemas.js";
import { generateDebate, regenerateDebate } from "./orchestrator.js";
import { generateRequestSchema, regenerateRequestSchema, type DebateResult } from "./schemas.js";

/** Identical requests that arrive while one is already running share the same promise. */
const inFlight = new Map<string, Promise<DebateResult>>();

function dedupe(key: string, work: () => Promise<DebateResult>): Promise<DebateResult> {
  const existing = inFlight.get(key);
  if (existing) return existing;
  const p = work().finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  return p;
}

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body);
  if (!r.success) {
    const fields = r.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    throw new AppError(400, "VALIDATION_ERROR", fields[0]?.message ?? "Invalid request", fields);
  }
  return r.data;
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
  // CORS applies to the API only. Allowed: no Origin (server-to-server), same origin, or the configured allowlist.
  app.use(
    "/api",
    cors((req, cb) => {
      const origin = req.headers.origin;
      const self = `${(req as Request).protocol}://${req.headers.host}`;
      if (!origin || origin === self || config.corsOrigins.includes(origin)) {
        return cb(null, { origin: true, methods: ["GET", "POST"] });
      }
      cb(new AppError(403, "VALIDATION_ERROR", `Origin ${origin} is not allowed`));
    }),
  );
  app.use(express.json({ limit: "64kb" }));

  const aiLimiter = rateLimit({
    windowMs: 60_000,
    limit: config.aiRateLimitPerMinute,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({
        error: { code: "RATE_LIMITED", message: "Whoa there, reindeer! Too many debates — wait a minute and try again." },
      }),
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      mode: config.hasApiKey ? "ai" : "demo",
      provider: "deepseek",
      model: config.hasApiKey ? currentModel() : null,
      tts: config.elevenLabs.enabled ? "elevenlabs" : "browser",
      shopping: config.shopping.enabled ? "live" : "search-links",
      time: new Date().toISOString(),
    });
  });

  app.post("/api/generate-debate", aiLimiter, async (req, res, next) => {
    try {
      const body = parse(generateRequestSchema, req.body);
      const key = createHash("sha1").update("gen" + JSON.stringify(body)).digest("hex");
      res.json(await dedupe(key, () => generateDebate(body)));
    } catch (e) {
      next(e);
    }
  });

  app.post("/api/regenerate-debate", aiLimiter, async (req, res, next) => {
    try {
      const body = parse(regenerateRequestSchema, req.body);
      const key = createHash("sha1").update("regen" + JSON.stringify(body)).digest("hex");
      res.json(await dedupe(key, () => regenerateDebate(body)));
    } catch (e) {
      next(e);
    }
  });

  const ttsLimiter = rateLimit({
    windowMs: 60_000,
    limit: config.elevenLabs.ratePerMinute,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({ error: { code: "RATE_LIMITED", message: "The elves need to rest their voices for a minute." } }),
  });

  app.post("/api/tts", ttsLimiter, async (req, res, next) => {
    try {
      const { text, speaker } = parse(ttsRequestSchema, req.body);
      const audio = await synthesize(text, speaker);
      res.setHeader("Cache-Control", "private, max-age=3600");
      res.json({ audio: audio.body.toString("base64"), contentType: audio.contentType, alignment: audio.alignment });
    } catch (e) {
      next(e);
    }
  });

  const shopLimiter = rateLimit({
    windowMs: 60_000,
    limit: config.shopping.ratePerMinute,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({ error: { code: "RATE_LIMITED", message: "Too many shop searches. Try again in a minute." } }),
  });

  app.post("/api/products", shopLimiter, async (req, res, next) => {
    try {
      const { query, budget, currency } = parse(productsRequestSchema, req.body);
      res.json(await findProducts(query, budget, currency));
    } catch (e) {
      next(e);
    }
  });

  // "Buy" click: look up the product's store offers and send the buyer straight to the store's page.
  app.get("/api/buy/:id", shopLimiter, async (req, res, next) => {
    try {
      const id = buyIdSchema.safeParse(req.params.id);
      const url = id.success ? await resolveBuyLink(id.data) : null;
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Referrer-Policy", "no-referrer");
      if (url) return res.redirect(302, url);
      // Expired link (e.g. the server restarted): search for the product instead of a dead end.
      const title = typeof req.query.q === "string" ? req.query.q : "";
      const c = (CURRENCIES as readonly string[]).includes(String(req.query.c)) ? (req.query.c as (typeof CURRENCIES)[number]) : "USD";
      res.redirect(302, expiredLinkFallback(title, c));
    } catch (e) {
      next(e);
    }
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "No such workshop door." } });
  });

  // In production, serve the built frontend from the same origin.
  const here = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.resolve(here, "../../client/dist");
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist, { maxAge: "1h", index: false }));
    app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && "body" in (err as object)) {
      return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Request body must be valid JSON." } });
    }
    const appErr = err instanceof AppError ? err : new AppError(500, "INTERNAL_ERROR", "Something went wrong in the workshop.");
    if (!(err instanceof AppError)) console.error("[server] unexpected error", err);
    res.status(appErr.status >= 400 && appErr.status < 600 ? appErr.status : 500).json({
      error: {
        code: appErr.code,
        message: appErr.message,
        details: config.isProduction && appErr.code !== "VALIDATION_ERROR" ? undefined : appErr.details,
        retryable: appErr.retryable,
      },
    });
  });

  return app;
}
