import { createApp } from "./app.js";
import { config } from "./config.js";

const app = createApp();

app.listen(config.port, () => {
  console.log(`🎅 Santa's Workshop API listening on http://localhost:${config.port}`);
  if (config.hasApiKey) {
    console.log(`   AI mode: DeepSeek (${config.model}) at ${config.baseURL}`);
  } else {
    console.log("   ⚠ No DEEPSEEK_API_KEY set — running in DEMO MODE (template debates, clearly labelled).");
  }
  console.log(
    config.elevenLabs.enabled
      ? `   Voices: ElevenLabs (${config.elevenLabs.model})`
      : "   Voices: browser speech synthesis (set ELEVENLABS_API_KEY for natural voices)",
  );
  console.log(
    config.shopping.enabled
      ? "   Shop listings: live (SerpApi Google Shopping)"
      : "   Shop listings: search links only (set SERPAPI_API_KEY for live listings)",
  );
});
