import { z } from "zod";

/* ------------------------------------------------------------------ */
/*  Shared enums                                                       */
/* ------------------------------------------------------------------ */

export const CURRENCIES = ["INR", "USD", "EUR", "GBP"] as const;
export const ELVES = ["practical", "sentimental", "chaotic"] as const;
export const EXPRESSIONS = [
  "confident",
  "happy",
  "excited",
  "thinking",
  "smug",
  "shocked",
  "sad",
  "angry",
  "laughing",
  "love",
  "mischievous",
] as const;

export const FEEDBACK_OPTIONS = [
  "cheaper",
  "more_creative",
  "more_personal",
  "more_practical",
  "experience",
  "surprise",
] as const;

export type Currency = (typeof CURRENCIES)[number];
export type ElfId = (typeof ELVES)[number];
export type Expression = (typeof EXPRESSIONS)[number];
export type FeedbackOption = (typeof FEEDBACK_OPTIONS)[number];

/* ------------------------------------------------------------------ */
/*  Request validation                                                 */
/* ------------------------------------------------------------------ */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .optional()
    .transform((v) => (v ? v : undefined));

export const recipientSchema = z.object({
  name: optionalText(60),
  relationship: optionalText(60),
  ageGroup: optionalText(40),
  interests: z
    .array(z.string().trim().min(1).max(50))
    .min(1, "Tell the elves at least one interest")
    .max(15, "Pick at most 15 interests")
    .transform((list) => Array.from(new Set(list.map((i) => i.trim())))),
  personality: optionalText(300),
  budget: z.coerce
    .number({ message: "Budget must be a number" })
    .refine(Number.isFinite, "Budget must be a number")
    .positive("Budget must be greater than zero")
    .max(100_000_000, "That budget is too large even for Santa"),
  currency: z.enum(CURRENCIES).default("USD"),
  /** Group gifting: the same gift for this many people. `budget` is then per person. */
  groupSize: z.coerce
    .number({ message: "Group size must be a number" })
    .int("Group size must be a whole number")
    .min(2, "A group needs at least 2 people")
    .max(200, "Groups can have at most 200 people")
    .optional(),
  preferences: optionalText(300),
  avoid: optionalText(300),
});

export type RecipientInput = z.infer<typeof recipientSchema>;

export const generateRequestSchema = z.object({
  recipient: recipientSchema,
  demo: z.boolean().optional(),
});

const previousGiftSchema = z.object({
  name: z.string().trim().min(1).max(120),
  elf: z.enum(ELVES).optional(),
  estimatedPrice: z.coerce.number().optional(),
});

export const regenerateRequestSchema = z.object({
  recipient: recipientSchema,
  demo: z.boolean().optional(),
  previous: z.object({
    gifts: z.array(previousGiftSchema).max(30).default([]),
    winningGiftName: z.string().trim().max(120).optional(),
  }),
  feedback: z
    .object({
      options: z.array(z.enum(FEEDBACK_OPTIONS)).max(6).default([]),
      custom: optionalText(300),
    })
    .refine((f) => f.options.length > 0 || !!f.custom, {
      message: "Pick at least one feedback option or write a note for the elves",
    }),
});

export type GenerateRequest = z.infer<typeof generateRequestSchema>;
export type RegenerateRequest = z.infer<typeof regenerateRequestSchema>;

/* ------------------------------------------------------------------ */
/*  AI response validation (lenient on shape, strict on rules)         */
/* ------------------------------------------------------------------ */

const score = z.coerce.number().min(0, "Scores must be ≥ 0").max(10, "Scores must be ≤ 10");

const normalizedElf = z
  .string()
  .transform((s) => s.trim().toLowerCase())
  .transform((s) => {
    if (s.includes("pip") || s.startsWith("practical")) return "practical";
    if (s.includes("holly") || s.startsWith("sentimental")) return "sentimental";
    if (s.includes("jingle") || s.includes("zap") || s.startsWith("chaotic")) return "chaotic";
    return s;
  })
  .pipe(z.enum(ELVES));

const normalizedExpression = z
  .string()
  .optional()
  .transform((s): Expression => {
    const v = (s ?? "").trim().toLowerCase();
    return (EXPRESSIONS as readonly string[]).includes(v) ? (v as Expression) : "confident";
  });

export const aiGiftSchema = z.object({
  id: z.string().optional(),
  elf: normalizedElf,
  name: z.string().trim().min(2).max(140),
  searchQuery: z.string().trim().max(80).optional().catch(undefined),
  estimatedPrice: z.coerce.number().refine(Number.isFinite, "Price must be a number").positive("Gift prices must be positive"),
  currency: z.string().optional(),
  description: z.string().trim().min(5).max(800),
  reason: z.string().trim().min(5).max(800),
  scores: z.object({
    practicality: score,
    sentimentalValue: score,
    creativity: score,
    budgetFit: score,
  }),
});

export const aiDebateLineSchema = z.object({
  round: z.coerce.number().int().min(1).max(3),
  speaker: normalizedElf,
  target: z
    .string()
    .optional()
    .nullable()
    .transform((t) => {
      if (!t) return undefined;
      const r = normalizedElf.safeParse(t);
      return r.success ? r.data : undefined;
    }),
  dialogue: z.string().trim().min(2).max(700),
  expression: normalizedExpression,
});

export const aiAlternativeSchema = z.object({
  name: z.string().trim().min(2).max(140),
  estimatedPrice: z.coerce.number().refine(Number.isFinite).positive(),
  description: z.string().trim().min(3).max(500),
});

export const aiResponseSchema = z.object({
  gifts: z.array(aiGiftSchema).min(3, "Three gifts are required"),
  debate: z.array(aiDebateLineSchema).min(9, "The debate is too short"),
  verdict: z.object({
    winningGiftId: z.string().optional(),
    winningElf: z.string().optional(),
    reason: z.string().trim().min(10).max(1500),
    matchReason: z.string().trim().max(800).optional(),
    santaAnnouncement: z.string().trim().max(400).optional(),
    winnerCelebration: z.string().trim().max(300).optional(),
    loserReactions: z.record(z.string(), z.string().max(300)).optional(),
    remainingBudget: z.unknown().optional(),
  }),
  alternatives: z.array(aiAlternativeSchema).max(6).optional().default([]),
});

export type AiResponse = z.infer<typeof aiResponseSchema>;

/* ------------------------------------------------------------------ */
/*  Final API shape (what the frontend receives)                       */
/* ------------------------------------------------------------------ */

export interface SearchLink {
  label: string;
  url: string;
}

export interface Gift {
  id: string;
  elf: ElfId;
  name: string;
  /** Short store-search phrase for this kind of product (used for shop links and live listings). */
  searchQuery: string;
  estimatedPrice: number;
  currency: Currency;
  priceIsEstimate: true;
  description: string;
  reason: string;
  scores: {
    practicality: number;
    sentimentalValue: number;
    creativity: number;
    budgetFit: number;
  };
  searchLinks: SearchLink[];
}

export interface DebateLine {
  round: 1 | 2 | 3;
  speaker: ElfId;
  target?: ElfId;
  dialogue: string;
  expression: Expression;
}

export interface Alternative {
  name: string;
  estimatedPrice: number;
  currency: Currency;
  description: string;
  searchLinks: SearchLink[];
}

export interface Verdict {
  winningGiftId: string;
  winningElf: ElfId;
  reason: string;
  matchReason: string;
  santaAnnouncement: string;
  winnerCelebration: string;
  loserReactions: Partial<Record<ElfId, string>>;
  remainingBudget: number;
}

export interface DebateResult {
  id: string;
  mode: "ai" | "demo";
  model?: string;
  createdAt: string;
  budget: number;
  currency: Currency;
  gifts: Gift[];
  debate: DebateLine[];
  verdict: Verdict;
  alternatives: Alternative[];
  warnings: string[];
}
