import { randomUUID } from "node:crypto";
import {
  aiResponseSchema,
  ELVES,
  type Alternative,
  type Currency,
  type DebateLine,
  type DebateResult,
  type ElfId,
  type Gift,
  type RecipientInput,
} from "../schemas.js";
import { buildSearchLinks } from "./shopping.js";

export type ValidationOutcome =
  | { ok: true; result: DebateResult }
  | { ok: false; problems: string[] };

/** Pull a JSON object out of a model reply, tolerating code fences or stray prose. */
export function extractJson(raw: string): unknown {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(text.slice(start, end + 1)); // throws if still malformed
    }
    throw new Error("No JSON object found in the response");
  }
}

export function roundMoney(value: number, currency: Currency): number {
  // INR is usually quoted in whole rupees; others to 2 decimals.
  return currency === "INR" ? Math.round(value) : Math.round(value * 100) / 100;
}

const STOP = new Set(["with", "from", "that", "this", "your", "their", "gift", "set", "kit", "the", "and", "for", "personalized", "personalised", "custom"]);

function keywords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((w) => w.length >= 4 && !STOP.has(w));
}

function normalizeName(n: string) {
  return n.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Validate a raw DeepSeek reply against the schema and the business rules,
 * then normalise it into the shape the frontend expects.
 */
export function validateAiReply(
  raw: string,
  recipient: RecipientInput,
  opts: { mode: "ai" | "demo"; model?: string; excludedNames?: string[] } = { mode: "ai" },
): ValidationOutcome {
  const { budget, currency } = recipient;
  let json: unknown;
  try {
    json = extractJson(raw);
  } catch (e) {
    return { ok: false, problems: [`The response was not valid JSON (${(e as Error).message}).`] };
  }

  const parsed = aiResponseSchema.safeParse(json);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .slice(0, 8)
      .map((i) => `${i.path.join(".") || "root"}: ${i.message}`);
    return { ok: false, problems };
  }
  const data = parsed.data;
  const problems: string[] = [];

  /* ---- Gifts: one per elf, distinct, within budget ---- */
  const byElf = new Map<ElfId, (typeof data.gifts)[number]>();
  for (const g of data.gifts) if (!byElf.has(g.elf)) byElf.set(g.elf, g);
  for (const elf of ELVES) if (!byElf.has(elf)) problems.push(`Missing a gift from the ${elf} elf.`);

  const chosen = ELVES.map((e) => byElf.get(e)).filter(Boolean) as (typeof data.gifts)[number][];
  const names = new Set(chosen.map((g) => normalizeName(g.name)));
  if (names.size !== chosen.length) problems.push("The three gifts must be distinct ideas.");

  for (const g of chosen) {
    if (g.estimatedPrice > budget) {
      problems.push(`"${g.name}" is estimated at ${g.estimatedPrice} ${currency}, which exceeds the ${budget} ${currency} budget.`);
    }
  }

  const excluded = new Set((opts.excludedNames ?? []).map(normalizeName));
  for (const g of chosen) {
    if (excluded.has(normalizeName(g.name))) problems.push(`"${g.name}" was already rejected by the user — suggest something new.`);
  }

  /* ---- Debate: all three rounds, every elf speaks in each ---- */
  for (const round of [1, 2, 3] as const) {
    const speakers = new Set(data.debate.filter((l) => l.round === round).map((l) => l.speaker));
    for (const elf of ELVES) {
      if (!speakers.has(elf)) problems.push(`Round ${round} is missing a line from the ${elf} elf.`);
    }
  }

  // Counter-arguments must reference the actual recommendations of other elves.
  const round2 = data.debate.filter((l) => l.round === 2);
  const referencing = round2.filter((line) => {
    const text = line.dialogue.toLowerCase();
    return chosen
      .filter((g) => g.elf !== line.speaker)
      .some((g) => keywords(g.name).some((k) => text.includes(k)));
  });
  if (chosen.length === 3 && round2.length > 0 && referencing.length === 0) {
    problems.push("Round 2 lines must name and challenge the other elves' actual gift ideas.");
  }

  /* ---- Verdict must point at an existing gift ---- */
  const idToGift = new Map<string, (typeof data.gifts)[number]>();
  chosen.forEach((g, i) => {
    idToGift.set(`gift_${i + 1}`, g);
    if (g.id) idToGift.set(g.id.trim().toLowerCase(), g);
  });
  let winner = data.verdict.winningGiftId ? idToGift.get(data.verdict.winningGiftId.trim().toLowerCase()) : undefined;
  if (!winner && data.verdict.winningElf) {
    const elf = data.verdict.winningElf.toLowerCase();
    winner = chosen.find((g) => elf.includes(g.elf) || (g.elf === "practical" && elf.includes("pip")) || (g.elf === "sentimental" && elf.includes("holly")) || (g.elf === "chaotic" && elf.includes("jingle")));
  }
  if (!winner) problems.push("Santa's winningGiftId must match one of the generated gifts.");

  if (problems.length) return { ok: false, problems };

  /* ---- Normalise ---- */
  const gifts: Gift[] = chosen.map((g, i) => ({
    id: `gift_${i + 1}`,
    elf: g.elf,
    name: g.name,
    searchQuery: g.searchQuery && g.searchQuery.length >= 3 ? g.searchQuery : g.name,
    estimatedPrice: roundMoney(g.estimatedPrice, currency),
    currency,
    priceIsEstimate: true,
    description: g.description,
    reason: g.reason,
    scores: {
      practicality: round1(g.scores.practicality),
      sentimentalValue: round1(g.scores.sentimentalValue),
      creativity: round1(g.scores.creativity),
      budgetFit: round1(g.scores.budgetFit),
    },
    searchLinks: buildSearchLinks(g.searchQuery && g.searchQuery.length >= 3 ? g.searchQuery : g.name, currency),
  }));
  const winningGift = gifts[chosen.indexOf(winner!)];

  const debate: DebateLine[] = [1, 2, 3].flatMap((round) =>
    data.debate
      .filter((l) => l.round === round)
      .map((l) => ({
        round: round as 1 | 2 | 3,
        speaker: l.speaker,
        target: l.target && l.target !== l.speaker ? l.target : undefined,
        dialogue: l.dialogue,
        expression: l.expression,
      })),
  );

  const giftNames = new Set(gifts.map((g) => normalizeName(g.name)));
  const warnings: string[] = [];
  const alternatives: Alternative[] = data.alternatives
    .filter((a) => {
      if (a.estimatedPrice > budget) {
        warnings.push(`Dropped alternative "${a.name}" because it exceeded the budget.`);
        return false;
      }
      return !giftNames.has(normalizeName(a.name));
    })
    .slice(0, 3)
    .map((a) => ({
      name: a.name,
      estimatedPrice: roundMoney(a.estimatedPrice, currency),
      currency,
      description: a.description,
      searchLinks: buildSearchLinks(a.name, currency),
    }));

  const loserReactions: Partial<Record<ElfId, string>> = {};
  for (const elf of ELVES) {
    if (elf === winningGift.elf) continue;
    const r = data.verdict.loserReactions?.[elf];
    loserReactions[elf] = r?.trim() || defaultLoserLine(elf);
  }

  return {
    ok: true,
    result: {
      id: randomUUID(),
      mode: opts.mode,
      model: opts.model,
      createdAt: new Date().toISOString(),
      budget,
      currency,
      gifts,
      debate,
      verdict: {
        winningGiftId: winningGift.id,
        winningElf: winningGift.elf,
        reason: data.verdict.reason,
        matchReason: data.verdict.matchReason?.trim() || winningGift.reason,
        santaAnnouncement: data.verdict.santaAnnouncement?.trim() || "Ho ho ho! The workshop has spoken!",
        winnerCelebration: data.verdict.winnerCelebration?.trim() || "WE DID IT!",
        loserReactions,
        // Always recalculated on the server — never trust the model's arithmetic.
        remainingBudget: roundMoney(budget - winningGift.estimatedPrice, currency),
      },
      alternatives,
      warnings,
    },
  };
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function defaultLoserLine(elf: ElfId): string {
  return {
    practical: "Hmph. I'll be adding this to my list of grievances.",
    sentimental: "It's fine. I'm fine. *sniffles into scarf*",
    chaotic: "RIGGED! I demand a recount... by reindeer!",
  }[elf];
}
