import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAiReply, extractJson } from "./lib/validate.js";
import { generateDemoReply, runDemo } from "./lib/demo.js";
import { runDebate } from "./orchestrator.js";
import { recipientSchema, regenerateRequestSchema } from "./schemas.js";
import { buildSearchLinks } from "./lib/shopping.js";
import { AppError } from "./lib/errors.js";

const recipient = recipientSchema.parse({ name: "Maya", interests: ["Music", "Coffee"], budget: 2000, currency: "INR" });
const good = () => generateDemoReply(recipient, { seed: 1 });

test("accepts a well-formed reply and recalculates remaining budget", () => {
  const reply = good();
  (reply.verdict as any).remainingBudget = 999999; // model arithmetic must be ignored
  const out = validateAiReply(JSON.stringify(reply), recipient);
  assert.ok(out.ok);
  if (!out.ok) return;
  const winner = out.result.gifts.find((g) => g.id === out.result.verdict.winningGiftId)!;
  assert.equal(out.result.verdict.remainingBudget, 2000 - winner.estimatedPrice);
  assert.equal(out.result.gifts.length, 3);
  assert.ok(out.result.gifts.every((g) => g.priceIsEstimate && g.searchLinks.length === 3));
});

test("tolerates code fences around JSON", () => {
  const out = validateAiReply("```json\n" + JSON.stringify(good()) + "\n```", recipient);
  assert.ok(out.ok);
});

test("rejects malformed JSON", () => {
  const out = validateAiReply('{"gifts": [ {"name": "oops" ', recipient);
  assert.equal(out.ok, false);
  assert.throws(() => extractJson("no json here"));
});

test("rejects empty response", () => {
  assert.equal(validateAiReply("", recipient).ok, false);
});

test("rejects gifts over budget", () => {
  const r = good();
  r.gifts[0].estimatedPrice = 5000;
  const out = validateAiReply(JSON.stringify(r), recipient);
  assert.equal(out.ok, false);
  if (!out.ok) assert.match(out.problems.join(), /exceeds/);
});

test("rejects negative/zero prices and out-of-range scores", () => {
  const r1 = good(); r1.gifts[1].estimatedPrice = -10;
  assert.equal(validateAiReply(JSON.stringify(r1), recipient).ok, false);
  const r2 = good(); r2.gifts[2].scores.creativity = 14;
  assert.equal(validateAiReply(JSON.stringify(r2), recipient).ok, false);
});

test("rejects a verdict pointing at a non-existent gift", () => {
  const r = good();
  (r.verdict as any).winningGiftId = "gift_99";
  (r.verdict as any).winningElf = "santa";
  assert.equal(validateAiReply(JSON.stringify(r), recipient).ok, false);
});

test("rejects duplicate elves / missing elf", () => {
  const r = good();
  r.gifts[2].elf = "practical";
  assert.equal(validateAiReply(JSON.stringify(r), recipient).ok, false);
});

test("rejects previously rejected ideas on regenerate", () => {
  const r = good();
  const out = validateAiReply(JSON.stringify(r), recipient, { mode: "ai", excludedNames: [r.gifts[0].name] });
  assert.equal(out.ok, false);
});

test("drops over-budget alternatives with a warning", () => {
  const r = good();
  r.alternatives.push({ name: "Gold yacht", estimatedPrice: 1e7, description: "Too much" });
  const out = validateAiReply(JSON.stringify(r), recipient);
  assert.ok(out.ok);
  if (out.ok) assert.ok(out.result.warnings.some((w) => w.includes("Gold yacht")));
});

test("input validation: invalid budgets and missing interests", () => {
  assert.equal(recipientSchema.safeParse({ interests: ["x"], budget: 0 }).success, false);
  assert.equal(recipientSchema.safeParse({ interests: ["x"], budget: -5 }).success, false);
  assert.equal(recipientSchema.safeParse({ interests: ["x"], budget: "abc" }).success, false);
  assert.equal(recipientSchema.safeParse({ interests: [], budget: 10 }).success, false);
  assert.equal(recipientSchema.safeParse({ interests: ["x"], budget: 10, currency: "JPY" }).success, false);
  assert.ok(recipientSchema.safeParse({ interests: ["x"], budget: "25", currency: "GBP" }).success);
});

test("regenerate requires feedback", () => {
  const base = { recipient: { interests: ["x"], budget: 10 }, previous: { gifts: [] } };
  assert.equal(regenerateRequestSchema.safeParse({ ...base, feedback: { options: [] } }).success, false);
  assert.ok(regenerateRequestSchema.safeParse({ ...base, feedback: { options: ["cheaper"] } }).success);
});

test("demo mode works for all currencies and tiny budgets", () => {
  for (const currency of ["INR", "USD", "EUR", "GBP"] as const) {
    for (const budget of [1, 3, 15, 250, 100000]) {
      const r = recipientSchema.parse({ interests: ["Gardening"], budget, currency });
      const res = runDemo(r);
      assert.equal(res.mode, "demo");
      assert.ok(res.gifts.every((g) => g.estimatedPrice > 0 && g.estimatedPrice <= budget), `${currency} ${budget}`);
    }
  }
  const tiny = runDemo(recipientSchema.parse({ interests: ["Art"], budget: 2, currency: "USD" }));
  assert.ok(tiny.gifts.some((g) => /hand|diy|homemade|printable/i.test(g.name)));
});

test("search links are search pages, URL-encoded", () => {
  const links = buildSearchLinks("Coffee & Vinyl Set", "GBP");
  assert.ok(links.every((l) => l.url.includes("Coffee%20%26%20Vinyl%20Set")));
  assert.ok(links.some((l) => l.url.startsWith("https://www.amazon.co.uk/s?k=")));
});

test("orchestrator retries with repair prompt after a bad answer, then succeeds", async () => {
  let calls = 0;
  const fake = async (messages: any[]) => {
    calls++;
    if (calls === 1) return { raw: "this is not json", model: "fake" };
    assert.match(messages[messages.length - 1].content, /rejected/);
    return { raw: JSON.stringify(good()), model: "fake" };
  };
  const res = await runDebate(recipient, "prompt", [], fake as any);
  assert.equal(calls, 2);
  assert.equal(res.mode, "ai");
});

test("orchestrator gives up after bounded attempts", async () => {
  let calls = 0;
  const fake = async () => { calls++; return { raw: "{}", model: "fake" }; };
  await assert.rejects(runDebate(recipient, "prompt", [], fake as any), (e: unknown) => e instanceof AppError && e.code === "AI_BAD_RESPONSE");
  assert.equal(calls, 3);
});
