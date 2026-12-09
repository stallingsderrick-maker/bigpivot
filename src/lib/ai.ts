import Anthropic from "@anthropic-ai/sdk";
import { ensureSecretEnv, redactSecrets } from "./secrets";

ensureSecretEnv();

export const MODEL = "claude-opus-5-5";

// The Co-Pilot uses Claude when an API key is present; otherwise it runs the built-in demo brain.
export const aiAvailable = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

let client: Anthropic | null = null;
export function claude() {
  if (!client) client = new Anthropic();
  return client;
}

// Short single-shot drafting (e.g. Scope of Work polish). Returns null on any failure so callers fall back.
export async function quickDraft(prompt: string): Promise<string | null> {
  try {
    const res = await claude().beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: prompt }],
    });
    if (res.stop_reason === "refusal") return null;
    const text = res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n").trim();
    return text || null;
  } catch (e) {
    console.error("[ai.quickDraft]", redactSecrets(e instanceof Error ? e.message : String(e)));
    return null;
  }
}
