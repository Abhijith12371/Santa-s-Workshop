/**
 * DEMO MODE — used only when no DeepSeek API key is configured (or the client asks for demo).
 * Produces a template-based debate so the full experience can be shown offline.
 * Every demo result is labelled mode: "demo" and the UI shows a clear banner.
 * Real AI mode never uses these templates.
 */
import type { ElfId, FeedbackOption, RecipientInput } from "../schemas.js";
import { budgetTier } from "../prompts.js";
import { validateAiReply } from "./validate.js";

type Idea = { name: string; description: string; reason: string; scores: [number, number, number, number] };
type IdeaFn = (i: string, I: string) => Idea;

const cap = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

const NORMAL: Record<ElfId, IdeaFn[]> = {
  practical: [
    (i, I) => ({ name: `Premium ${I} Essentials Kit`, description: `A well-made set of everyday ${i} tools chosen for durability over gimmicks.`, reason: `They'll use it every single time they do ${i}.`, scores: [9, 5, 4, 8] }),
    (i, I) => ({ name: `${I} Masterclass Online Course`, description: `A structured online course to level up their ${i} skills at their own pace.`, reason: `Skills last longer than stuff — and it's great value.`, scores: [9, 5, 5, 9] }),
    (i, I) => ({ name: `Sturdy ${I} Organiser & Carry Case`, description: `A tidy, hard-wearing case to keep all their ${i} gear in one place.`, reason: `Solves the "where did I put it" problem forever.`, scores: [10, 4, 3, 9] }),
  ],
  sentimental: [
    (i, I) => ({ name: `Personalised ${I} Memory Journal`, description: `A keepsake journal with their name on the cover and prompts about their ${i} adventures.`, reason: `It celebrates who they are, not just what they like.`, scores: [6, 10, 6, 8] }),
    (i, I) => ({ name: `Custom Illustrated ${I} Portrait`, description: `A commissioned illustration of them doing ${i}, framed and ready to hang.`, reason: `A one-of-a-kind piece that says "I really see you".`, scores: [4, 10, 8, 6] }),
    (i, I) => ({ name: `"Our Story" ${I} Photo Book`, description: `A printed photo book of shared memories themed around ${i}.`, reason: `Memories plus their passion — tissues required.`, scores: [5, 10, 6, 7] }),
  ],
  chaotic: [
    (i, I) => ({ name: `Mystery ${I} Surprise Box`, description: `A curated box of quirky, unexpected ${i}-themed goodies.`, reason: `Nobody knows what's inside. That's the POINT.`, scores: [5, 5, 10, 7] }),
    (i, I) => ({ name: `${I} Escape-Room Night`, description: `Tickets to a themed escape room or game night with a ${i} twist.`, reason: `An adventure beats a box every time.`, scores: [4, 7, 9, 6] }),
    (i, I) => ({ name: `Glow-in-the-Dark ${I} Champion Trophy`, description: `A ridiculous oversized trophy declaring them World ${I} Champion.`, reason: `Pure joy, maximum shelf drama.`, scores: [2, 6, 10, 9] }),
  ],
};

const HANDMADE: Record<ElfId, IdeaFn[]> = {
  practical: [
    (i, I) => ({ name: `Hand-sewn ${I} Pouch`, description: `A simple fabric pouch you sew yourself for their ${i} bits and pieces.`, reason: `Costs almost nothing, gets used daily.`, scores: [9, 6, 5, 10] }),
    (i, I) => ({ name: `Printable ${I} Planner`, description: `A self-made printed planner to track their ${i} goals.`, reason: `Useful, organised and nearly free.`, scores: [8, 5, 4, 10] }),
  ],
  sentimental: [
    (i, I) => ({ name: `"Reasons I Love You" ${I} Letter Jar`, description: `A jar of handwritten notes, each tied to a ${i} memory.`, reason: `Small budget, enormous heart.`, scores: [4, 10, 7, 10] }),
    (i, I) => ({ name: `Hand-drawn ${I} Coupon Book`, description: `Homemade coupons for ${i} days spent together.`, reason: `Time together is the best present.`, scores: [6, 10, 7, 10] }),
  ],
  chaotic: [
    (i, I) => ({ name: `DIY ${I} Treasure Hunt`, description: `A home-made scavenger hunt with ${i} clues ending in a silly prize.`, reason: `Free chaos! The best kind!`, scores: [3, 7, 10, 10] }),
    (i, I) => ({ name: `Homemade ${I} Cookie Trophy`, description: `Bake and decorate a giant cookie shaped like a ${i} trophy.`, reason: `You can EAT the award. Genius.`, scores: [3, 7, 9, 10] }),
  ],
};

const PRICE_SHARE: Record<ElfId, number> = { practical: 0.72, sentimental: 0.58, chaotic: 0.45 };

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function generateDemoReply(
  r: RecipientInput,
  opts: { excludedNames?: string[]; feedback?: FeedbackOption[]; seed?: number } = {},
) {
  const tier = budgetTier(r.budget, r.currency);
  const pool = tier === "normal" ? NORMAL : HANDMADE;
  const n = r.groupSize;
  const who = n ? (r.name ? `${r.name} (all ${n})` : `all ${n} of them`) : (r.name ?? "your giftee");
  const forAll = (price: number) => (n ? ` For all ${n}, that's about ${Math.round(price * n * 100) / 100} ${r.currency}.` : "");
  const seed = opts.seed ?? hash(JSON.stringify(r));
  const excluded = new Set((opts.excludedNames ?? []).map((n) => n.toLowerCase()));
  const cheaper = opts.feedback?.includes("cheaper") ? 0.6 : 1;

  const gifts = (["practical", "sentimental", "chaotic"] as ElfId[]).map((elf, idx) => {
    const interest = r.interests[(seed + idx) % r.interests.length];
    const fns = pool[elf];
    let idea: Idea | undefined;
    for (let k = 0; k < fns.length * 2 && !idea; k++) {
      const candidate = fns[(seed + idx + k) % fns.length](interest.toLowerCase(), cap(interest));
      if (!excluded.has(candidate.name.toLowerCase())) idea = candidate;
    }
    idea ??= fns[0](interest.toLowerCase(), cap(interest + " Deluxe"));
    const raw = r.budget * PRICE_SHARE[elf] * cheaper;
    const price = Math.max(r.currency === "INR" ? 1 : 0.5, r.currency === "INR" ? Math.round(raw) : Math.round(raw * 100) / 100);
    const [p, s, c, b] = idea.scores;
    return {
      id: `gift_${idx + 1}`,
      elf,
      name: idea.name,
      estimatedPrice: Math.min(price, r.budget),
      currency: r.currency,
      description: idea.description,
      reason: `${idea.reason} Perfect for ${who}.`,
      scores: { practicality: p, sentimentalValue: s, creativity: c, budgetFit: b },
    };
  });

  const [P, S, C] = gifts;
  const winner = [...gifts].sort(
    (a, b) =>
      b.scores.sentimentalValue + b.scores.practicality + b.scores.creativity + b.scores.budgetFit + ((seed >> 3) % 3 === gifts.indexOf(b) ? 3 : 0) -
      (a.scores.sentimentalValue + a.scores.practicality + a.scores.creativity + a.scores.budgetFit + ((seed >> 3) % 3 === gifts.indexOf(a) ? 3 : 0)),
  )[0];

  const reply = {
    gifts,
    debate: [
      { round: 1, speaker: "practical", dialogue: `Item one on my checklist: the ${P.name}. ${P.description} Estimated ${P.estimatedPrice} ${r.currency}.`, expression: "confident" },
      { round: 1, speaker: "sentimental", dialogue: `Oh, my heart! I propose the ${S.name}. ${S.reason}`, expression: "love" },
      { round: 1, speaker: "chaotic", dialogue: `BORING, BORING... behold: the ${C.name}! ${C.reason}`, expression: "mischievous" },
      { round: 2, speaker: "sentimental", target: "practical", dialogue: `Pip, your ${P.name} is lovely and sensible, but where's the feeling? ${who} deserves to feel remembered!`, expression: "sad" },
      { round: 2, speaker: "chaotic", target: "sentimental", dialogue: `Holly, a ${S.name}? Adorable — but they'll cry, then put it in a drawer. My ${C.name} has PIZZAZZ!`, expression: "laughing" },
      { round: 2, speaker: "practical", target: "chaotic", dialogue: `Jingle, the ${C.name} scores a 10 for chaos and a ${C.scores.practicality} for usefulness. I've done the maths.`, expression: "smug" },
      { round: 2, speaker: "chaotic", target: "practical", dialogue: `Pip, your ${P.name} is so practical it comes with its own tax return. Where's the FUN?`, expression: "excited" },
      n
        ? { round: 2, speaker: "practical", target: "sentimental", dialogue: `Holly, the ${S.name} has heart, but can we get ${n} of them made before Christmas? ${S.estimatedPrice} ${r.currency} each adds up to ${Math.round(S.estimatedPrice * n * 100) / 100}.`, expression: "thinking" }
        : { round: 2, speaker: "practical", target: "sentimental", dialogue: `Holly, I'll concede the ${S.name} has heart. But it costs ${S.estimatedPrice} ${r.currency} — does it hold up in July?`, expression: "thinking" },
      { round: 2, speaker: "sentimental", target: "chaotic", dialogue: `Jingle, surprises are fun, but the ${C.name} doesn't say "I know you". Mine does!`, expression: "angry" },
      { round: 3, speaker: "practical", dialogue: `Closing statement: useful, durable, on budget. The ${P.name} is the responsible choice.`, expression: "confident" },
      { round: 3, speaker: "sentimental", dialogue: `Gifts fade, feelings don't. The ${S.name} will be treasured for years.`, expression: "love" },
      { round: 3, speaker: "chaotic", dialogue: `Life's short, gifts should be WEIRD. ${C.name}, baby!`, expression: "excited" },
    ],
    verdict: {
      winningGiftId: winner.id,
      winningElf: winner.elf,
      santaAnnouncement: `Ho ho ho! After much elfish shouting, the winner is the ${winner.name}!`,
      reason: `Pip made a strong case for everyday usefulness, Holly reminded us that meaning matters, and Jingle refused to let us be boring. Weighing it all, the ${winner.name} balances ${who}'s interests with the budget best.${forAll(winner.estimatedPrice)}`,
      matchReason: winner.reason,
      winnerCelebration: { practical: "As my checklist predicted. ✔", sentimental: "I'm crying happy tears!", chaotic: "CHAOS REIGNS SUPREME!" }[winner.elf],
      loserReactions: {
        practical: "I'll be filing a formal complaint. In triplicate.",
        sentimental: "It's okay... I still believe in love.",
        chaotic: "RECOUNT! I demand a recount by reindeer!",
      },
    },
    alternatives: [
      { name: `${cap(r.interests[0])} Gift Card`, estimatedPrice: Math.max(1, Math.round(r.budget * 0.5)), description: `Let them pick their own ${r.interests[0].toLowerCase()} treat.` },
      { name: `Handwritten Christmas Letter`, estimatedPrice: r.currency === "INR" ? 50 : 2, description: "Sometimes the simplest gift is the one they keep forever." },
    ].filter((a) => a.estimatedPrice <= r.budget),
  };
  return reply;
}

export function runDemo(r: RecipientInput, opts: { excludedNames?: string[]; feedback?: FeedbackOption[] } = {}) {
  const seed = hash(JSON.stringify(r)) + (opts.excludedNames?.length ?? 0) * 7 + Math.floor(Math.random() * 5);
  const raw = JSON.stringify(generateDemoReply(r, { ...opts, seed }));
  const outcome = validateAiReply(raw, r, { mode: "demo", model: "demo-templates" });
  if (!outcome.ok) throw new Error(`Demo generator produced invalid data: ${outcome.problems.join("; ")}`);
  return outcome.result;
}
