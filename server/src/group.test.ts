import { test } from "node:test";
import assert from "node:assert/strict";
import { buildGeneratePrompt } from "./prompts.js";
import { generateDemoReply } from "./lib/demo.js";
import { recipientSchema } from "./schemas.js";

const group = { name: "Design team", relationship: "Coworkers", interests: ["Coffee", "Tech"], budget: 500, currency: "INR", groupSize: 25 };

test("group size must be a whole number from 2 to 200", () => {
  assert.ok(recipientSchema.safeParse(group).success);
  for (const bad of [1, 0, 201, 2.5, "lots"]) assert.equal(recipientSchema.safeParse({ ...group, groupSize: bad }).success, false, `groupSize ${bad}`);
  // One-person gifts simply leave it out.
  assert.ok(recipientSchema.safeParse({ ...group, groupSize: undefined }).success);
});

test("group prompt sets a per-person limit and asks about group problems", () => {
  const p = buildGeneratePrompt(recipientSchema.parse(group));
  assert.match(p, /group of 25/);
  assert.match(p, /GROUP GIFT: the SAME gift will be bought for each of 25 people/);
  assert.match(p, /PER PERSON: 500 INR/);
  assert.match(p, /Total for all 25: 12500 INR/);
  assert.doesNotMatch(p, /Recipient name:/);
});

test("one-person prompt is unchanged", () => {
  const p = buildGeneratePrompt(recipientSchema.parse({ ...group, groupSize: undefined }));
  assert.match(p, /Recipient name: Design team/);
  assert.doesNotMatch(p, /GROUP GIFT/);
});

test("demo debate talks about the whole group and stays within the per-person budget", () => {
  const r = generateDemoReply(recipientSchema.parse(group));
  assert.ok(r.gifts.every((g) => g.estimatedPrice <= 500));
  const text = JSON.stringify(r);
  assert.match(text, /all 25/);
  assert.match(text, /can we get 25 of them/);
});
