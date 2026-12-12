export type Currency = "INR" | "USD" | "EUR" | "GBP";
export type ElfId = "practical" | "sentimental" | "chaotic";
export type Expression =
  | "confident"
  | "happy"
  | "excited"
  | "thinking"
  | "smug"
  | "shocked"
  | "sad"
  | "angry"
  | "laughing"
  | "love"
  | "mischievous";

export type FeedbackOption = "cheaper" | "more_creative" | "more_personal" | "more_practical" | "experience" | "surprise";

export interface Recipient {
  name?: string;
  relationship?: string;
  ageGroup?: string;
  interests: string[];
  personality?: string;
  budget: number;
  currency: Currency;
  /** Group gifting: the same gift for this many people (2–200). `budget` is then per person. */
  groupSize?: number;
  preferences?: string;
  avoid?: string;
}

export interface SearchLink {
  label: string;
  url: string;
}

export interface Gift {
  id: string;
  elf: ElfId;
  name: string;
  /** Short store-search phrase (older saved results may not have it). */
  searchQuery?: string;
  estimatedPrice: number;
  currency: Currency;
  priceIsEstimate: true;
  description: string;
  reason: string;
  scores: { practicality: number; sentimentalValue: number; creativity: number; budgetFit: number };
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

export interface SavedGift {
  id: string;
  savedAt: string;
  recipient: Recipient;
  recipientLabel: string;
  giftName: string;
  description: string;
  estimatedPrice: number;
  /** Group gifts: how many to buy (price is per unit). */
  quantity?: number;
  currency: Currency;
  elf: ElfId;
  santaReason: string;
  searchLinks: SearchLink[];
  purchased: boolean;
}

export interface Settings {
  sound: boolean;
  music: boolean;
  voice: boolean;
  reducedMotion: boolean;
  debateSpeed: 1 | 1.5 | 2;
}
