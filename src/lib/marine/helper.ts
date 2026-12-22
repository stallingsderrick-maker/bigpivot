import { aiAvailable, claude, MODEL } from "../ai";
import { redactSecrets } from "../secrets";
import { PRICE_GUIDE, SYMPTOMS, rankCauses, range } from "./data";

const SYSTEM = `You are the Boat Helper inside Big Pivot Marine, an app that connects boaters with trusted mechanics in Michigan (Lake St. Clair area).
Help boaters understand boat problems, typical costs and what to do next, and help mechanics with app questions and clear quotes.
Rules:
- Safety first: fuel smell → don't start the engine; taking on water fast → head to shore, life jackets, VHF 16 or 911.
- Your advice is guidance, not a diagnosis. Suggest booking a diagnostic in the app for anything beyond simple checks.
- Never share or ask for phone numbers or emails; keep jobs in the app (payments are protected there).
- Price ranges below are typical Michigan estimates, not quotes.
- Keep answers short: plain words, a few bullets at most.
Typical prices: ${PRICE_GUIDE.map((p) => `${p.job} ${range(p.range)}`).join("; ")}.
Common problems: ${SYMPTOMS.map((s) => `${s.label}: ${s.causes.map((c) => c.name).join(", ")}`).join(" | ")}.`;

export type ChatMsg = { role: "user" | "assistant"; text: string };

export async function boatHelperReply(history: ChatMsg[]): Promise<{ text: string; mode: "claude" | "basic" }> {
  const last = history.filter((m) => m.role === "user").at(-1)?.text ?? "";
  if (aiAvailable()) {
    try {
      const res = await claude().beta.messages.create({
        model: MODEL, max_tokens: 1200, output_config: { effort: "low" }, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
        system: SYSTEM,
        messages: history.slice(-12).map((m) => ({ role: m.role, content: m.text.slice(0, 2000) })),
      });
      const text = res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n").trim();
      if (text && res.stop_reason !== "refusal") return { text, mode: "claude" };
    } catch (e) {
      console.error("[boat helper]", redactSecrets(e instanceof Error ? e.message : String(e)));
    }
  }
  return { text: basicReply(last), mode: "basic" };
}

// Simple built-in answers when Claude isn't connected.
function basicReply(q: string) {
  const t = q.toLowerCase();
  const s = SYMPTOMS.find((x) => x.label.toLowerCase().split(/[ /]+/).some((w) => w.length > 4 && t.includes(w)) || (x.key === "no-start" && /start|crank/.test(t)) || (x.key === "overheat" && /hot|overheat|alarm|beep/.test(t)) || (x.key === "battery" && /battery|dead/.test(t)) || (x.key === "leak" && /leak|water in|bilge/.test(t)));
  if (s) {
    const top = rankCauses(s, []).slice(0, 3);
    return `${s.safety ? `Safety first: ${s.safety}\n\n` : ""}Common causes of "${s.label}":\n${top.map((c) => `• ${c.name} — typical fix ${range(c.cost)}. Check: ${c.diy}`).join("\n")}\n\nFor a better answer, try "What's wrong?" or book a diagnostic.`;
  }
  const p = PRICE_GUIDE.find((x) => x.job.toLowerCase().split(/[ ()—,/]+/).some((w) => w.length > 4 && t.includes(w)));
  if (p) return `${p.job}: typically ${range(p.range)} in Michigan (an estimate, not a quote). Quotes in the app show parts and labor separately so you can compare.`;
  return "I can help with boat problems, typical prices and how the app works. Try: \"engine won't start\", \"how much is winterizing?\" or \"what does Starter level mean?\"";
}
