import type { FeedbackOption, RecipientInput, RegenerateRequest } from "./schemas.js";

/** Rough "small budget" thresholds per currency, used to steer the elves toward handmade gifts. */
const SMALL_BUDGET: Record<string, number> = { INR: 600, USD: 12, EUR: 12, GBP: 10 };
const TINY_BUDGET: Record<string, number> = { INR: 200, USD: 4, EUR: 4, GBP: 3 };

export function budgetTier(budget: number, currency: string): "tiny" | "small" | "normal" {
  if (budget <= (TINY_BUDGET[currency] ?? 4)) return "tiny";
  if (budget <= (SMALL_BUDGET[currency] ?? 12)) return "small";
  return "normal";
}

const EXAMPLE = {
  gifts: [
    {
      id: "gift_1",
      elf: "practical",
      name: "Gift name",
      searchQuery: "coffee mug warmer",
      estimatedPrice: 1500,
      currency: "INR",
      description: "One or two sentences describing the gift.",
      reason: "Why it suits this specific recipient.",
      scores: { practicality: 9, sentimentalValue: 6, creativity: 5, budgetFit: 9 },
    },
    { id: "gift_2", elf: "sentimental", "...": "same fields" },
    { id: "gift_3", elf: "chaotic", "...": "same fields" },
  ],
  debate: [
    { round: 1, speaker: "practical", target: null, dialogue: "Pitch of gift_1 ...", expression: "confident" },
    { round: 1, speaker: "sentimental", target: null, dialogue: "Pitch of gift_2 ...", expression: "love" },
    { round: 1, speaker: "chaotic", target: null, dialogue: "Pitch of gift_3 ...", expression: "mischievous" },
    { round: 2, speaker: "sentimental", target: "practical", dialogue: "Names the other elf's gift and challenges it ...", expression: "sad" },
    { round: 2, speaker: "chaotic", target: "sentimental", dialogue: "Responds to what was just said ...", expression: "laughing" },
    { round: 2, speaker: "practical", target: "chaotic", dialogue: "...", expression: "smug" },
    { round: 2, speaker: "chaotic", target: "practical", dialogue: "...", expression: "excited" },
    { round: 2, speaker: "practical", target: "sentimental", dialogue: "...", expression: "thinking" },
    { round: 2, speaker: "sentimental", target: "chaotic", dialogue: "...", expression: "angry" },
    { round: 3, speaker: "practical", target: null, dialogue: "Closing argument ...", expression: "confident" },
    { round: 3, speaker: "sentimental", target: null, dialogue: "Closing argument ...", expression: "love" },
    { round: 3, speaker: "chaotic", target: null, dialogue: "Closing argument ...", expression: "excited" },
  ],
  verdict: {
    winningGiftId: "gift_2",
    winningElf: "sentimental",
    santaAnnouncement: "Ho ho ho! A short, warm one-line announcement.",
    reason: "Santa's reasoning, referring to specific points each elf made in the debate.",
    matchReason: "Why the winning gift matches this recipient's interests, personality and budget.",
    winnerCelebration: "Short victory line from the winning elf.",
    loserReactions: { practical: "Funny short sulk from losing elf", chaotic: "Funny short sulk from losing elf" },
    remainingBudget: 500,
  },
  alternatives: [
    { name: "Extra idea", estimatedPrice: 700, description: "One sentence." },
    { name: "Another extra idea", estimatedPrice: 400, description: "One sentence." },
  ],
};

export const SYSTEM_PROMPT = `You are the Debate Orchestrator of Santa's Workshop. You write a complete, structured gift debate between four characters and return it as ONE JSON object. Output valid JSON only — no markdown, no code fences, no commentary.

THE CHARACTERS
1. "practical" — Professor Pip, the Practical Elf. Wears round glasses, carries a checklist. Organised, logical, dry wit. Speaks in crisp points ("Item one…", "Per my checklist…"). Values usefulness, quality, durability and affordability. Challenges overpriced or impractical suggestions.
2. "sentimental" — Holly Heart, the Sentimental Elf. Pink and red accessories, sweet and emotional. Speaks warmly, gets teary ("Oh, my heart!"). Values personalised gifts, emotional connection and memorable experiences. Challenges gifts that lack meaning.
3. "chaotic" — Jingle Zap, the Chaotic Elf. Messy hair, mischievous, high energy, puns and CAPS for emphasis. Recommends unusual, surprising, creative gifts. Makes jokes and challenges boring suggestions.
4. Santa Claus — wise, jolly, fair. Speaks only in the verdict. Weighs the whole debate before choosing.

RULES
- Produce exactly 3 gifts: one per elf, in the order practical, sentimental, chaotic, with ids "gift_1", "gift_2", "gift_3". The three gifts must be clearly different ideas.
- Every estimatedPrice must be a positive number in the requested currency and MUST be less than or equal to the budget. Prices are rough estimates — never claim a verified price, a specific store listing, reviews, stock or availability. Do not include URLs.
- Every gift has a "searchQuery": 2–6 plain words a shopper would type to find that kind of product in a store (no names of people, no personalisation details, no brand unless essential). Example: gift "Maya's Cozy Reading Journal & Playlist Cards" → searchQuery "reading journal".
- If the budget is small, favour handmade gifts, DIY kits, printable/hand-written items, home-cooked treats or low-cost experiences.
- Respect the "things to avoid" list completely.
- Scores (practicality, sentimentalValue, creativity, budgetFit) are numbers from 0 to 10.
- The debate has exactly three rounds:
  Round 1 "Gift Pitch": 3 lines, each elf pitches ITS OWN gift (mention gift name and why).
  Round 2 "The Great Argument": 6 lines, each elf speaks twice. Every round-2 line MUST name another elf's gift explicitly and challenge it on practicality, emotional value, creativity, affordability or suitability. Lines must react to what was said earlier — this is a real conversation, funny and in character. "target" is the elf being addressed.
  Round 3 "Final Defense": 3 lines, each elf gives a short closing argument for its own gift.
- Keep each dialogue line to 1–3 sentences (under 60 words). Use the recipient's name when known.
- "expression" must be one of: confident, happy, excited, thinking, smug, shocked, sad, angry, laughing, love, mischievous.
- Santa evaluates the complete debate, then picks the single best gift for THIS recipient. winningGiftId must be one of the three gift ids, and winningElf must be the elf who proposed it. Santa's reason must reference specific arguments from the debate. Santa does not always pick the same elf — judge on merit.
- loserReactions contains a short, funny, good-natured reaction for each of the two losing elves only.
- alternatives: 2 additional distinct gift ideas within budget (not repeats of the three gifts).
- remainingBudget = budget − winning gift's estimatedPrice.

Return JSON with exactly this structure (example values only):
${JSON.stringify(EXAMPLE, null, 2)}`;

function groupBlock(r: RecipientInput & { groupSize: number }): string {
  const n = r.groupSize;
  const total = Math.round(r.budget * n * 100) / 100;
  return [
    `GROUP GIFT: the SAME gift will be bought for each of ${n} people. Gift for the group as a whole.`,
    `Group name: ${r.name ?? "(not given — call them 'the group')"}`,
    `Who they are: ${r.relationship ?? "not specified"}`,
    `Age group: ${r.ageGroup ?? "mixed / not specified"}`,
    `Shared interests: ${r.interests.join(", ")}`,
    `What the group is like: ${r.personality ?? "not specified"}`,
    `MAXIMUM budget PER PERSON: ${r.budget} ${r.currency} (hard limit — every estimatedPrice is the price of ONE unit and must be ≤ ${r.budget}). Total for all ${n}: ${total} ${r.currency}.`,
    `Currency: ${r.currency}`,
    `Gift preferences: ${r.preferences ?? "none given"}`,
    `Things to AVOID: ${r.avoid ?? "nothing specified"}`,
    `Group-gift rules: favour gifts that are easy to buy ${n} identical units of, suit everyone in the group (no clothing sizes or very personal tastes), and can arrive before Christmas. Pip argues for bulk-friendly, reliable, useful gifts; Holly for gifts that can carry each person's name or a shared group memory; Jingle for something fun the whole group shares or a funny group theme. In round 2 the elves must also argue about group problems: buying ${n} of something, delivery time, whether it suits everyone, and the total cost (unit price × ${n}). Santa's reason must mention the total for all ${n}. remainingBudget is per person (budget − unit price).`,
  ].join("\n");
}

function recipientBlock(r: RecipientInput): string {
  if (r.groupSize) return groupBlock(r as RecipientInput & { groupSize: number }) + budgetNote(r);
  const lines = [
    `Recipient name: ${r.name ?? "(not given — refer to them as 'your giftee')"}`,
    `Relationship to the gift giver: ${r.relationship ?? "not specified"}`,
    `Age group: ${r.ageGroup ?? "not specified"}`,
    `Interests and hobbies: ${r.interests.join(", ")}`,
    `Personality: ${r.personality ?? "not specified"}`,
    `MAXIMUM budget: ${r.budget} ${r.currency} (hard limit — every gift price must be ≤ ${r.budget})`,
    `Currency: ${r.currency}`,
    `Gift preferences: ${r.preferences ?? "none given"}`,
    `Things to AVOID: ${r.avoid ?? "nothing specified"}`,
  ];
  return lines.join("\n") + budgetNote(r);
}

function budgetNote(r: RecipientInput): string {
  const tier = budgetTier(r.budget, r.currency);
  const each = r.groupSize ? " per person" : "";
  if (tier === "tiny")
    return `\nBudget note: this is a VERY small budget${each}. All three gifts should be handmade, DIY, written, home-made or free/near-free experiences.`;
  if (tier === "small") return `\nBudget note: this is a small budget${each}. Prefer handmade gifts, small thoughtful items or affordable experiences.`;
  return "";
}

export function buildGeneratePrompt(r: RecipientInput): string {
  return `Run the Great Elf Debate for this ${r.groupSize ? `group of ${r.groupSize}` : "gift recipient"} and return the JSON object.

${recipientBlock(r)}`;
}

const FEEDBACK_TEXT: Record<FeedbackOption, string> = {
  cheaper: "Make it CHEAPER — aim for clearly lower prices than last time (well under the budget).",
  more_creative: "Make it MORE CREATIVE — surprising, original ideas.",
  more_personal: "Make it MORE PERSONAL — tailored, meaningful, personalised gifts.",
  more_practical: "Make it MORE PRACTICAL — useful, durable, everyday value.",
  experience: "Suggest EXPERIENCES — at least two of the three gifts should be experiences rather than objects.",
  surprise: "SURPRISE ME — go somewhere unexpected but still suitable.",
};

export function buildRegeneratePrompt(req: RegenerateRequest): string {
  const prev = req.previous.gifts
    .map((g) => `- ${g.name}${g.estimatedPrice ? ` (~${g.estimatedPrice} ${req.recipient.currency})` : ""}`)
    .join("\n");
  const fb = [
    ...req.feedback.options.map((o) => FEEDBACK_TEXT[o]),
    ...(req.feedback.custom ? [`User's note: "${req.feedback.custom}"`] : []),
  ].join("\n");

  return `The user asked the elves to debate AGAIN. Run a brand-new Great Elf Debate and return the JSON object.

${recipientBlock(req.recipient)}

PREVIOUSLY SUGGESTED (REJECTED) IDEAS — do NOT suggest these again or close variations of them:
${prev || "(none)"}
${req.previous.winningGiftName ? `Santa previously picked "${req.previous.winningGiftName}" but the user wants something else.` : ""}

USER FEEDBACK FOR THIS ROUND:
${fb}

The elves may briefly joke about having to try again, but every gift must be new.`;
}

/** Message appended when the model's previous answer failed validation, so the retry can fix it. */
export function buildRepairPrompt(problems: string[]): string {
  return `Your previous JSON answer was rejected for these reasons:
${problems.map((p) => `- ${p}`).join("\n")}
Produce a corrected, complete JSON object following every rule. Output JSON only.`;
}
