import { config } from "./config.js";
import { buildGeneratePrompt, buildRegeneratePrompt, buildRepairPrompt, SYSTEM_PROMPT } from "./prompts.js";
import type { DebateResult, GenerateRequest, RecipientInput, RegenerateRequest } from "./schemas.js";
import { callDeepSeekJSON, type ChatMessage } from "./lib/deepseek.js";
import { AppError } from "./lib/errors.js";
import { runDemo } from "./lib/demo.js";
import { validateAiReply } from "./lib/validate.js";

/** Calls DeepSeek once per attempt, validates, and on rule violations asks the model to repair (bounded). */
export async function runDebate(
  recipient: RecipientInput,
  userPrompt: string,
  excludedNames: string[],
  callModel: typeof callDeepSeekJSON = callDeepSeekJSON,
): Promise<DebateResult> {
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userPrompt },
  ];
  let lastProblems: string[] = [];

  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    const { raw, model } = await callModel(messages);
    const outcome = validateAiReply(raw, recipient, { mode: "ai", model, excludedNames });
    if (outcome.ok) return outcome.result;

    lastProblems = outcome.problems;
    console.warn(`[orchestrator] attempt ${attempt} rejected:`, outcome.problems.join(" | "));
    // Keep the conversation short: original request + the bad answer (truncated) + what to fix.
    messages.splice(2, messages.length - 2,
      { role: "assistant", content: raw.slice(0, 12_000) },
      { role: "user", content: buildRepairPrompt(outcome.problems) },
    );
  }

  throw new AppError(
    502,
    "AI_BAD_RESPONSE",
    "The elves couldn't agree on a valid answer that fits your budget. Please try again or adjust the budget.",
    { problems: lastProblems },
  );
}

const useDemo = (requested?: boolean) => requested === true || !config.hasApiKey;

export async function generateDebate(req: GenerateRequest, callModel?: typeof callDeepSeekJSON): Promise<DebateResult> {
  if (useDemo(req.demo)) return runDemo(req.recipient);
  return runDebate(req.recipient, buildGeneratePrompt(req.recipient), [], callModel);
}

export async function regenerateDebate(req: RegenerateRequest, callModel?: typeof callDeepSeekJSON): Promise<DebateResult> {
  const excluded = req.previous.gifts.map((g) => g.name);
  if (useDemo(req.demo)) return runDemo(req.recipient, { excludedNames: excluded, feedback: req.feedback.options });
  return runDebate(req.recipient, buildRegeneratePrompt(req), excluded, callModel);
}
