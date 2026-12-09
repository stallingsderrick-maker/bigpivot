// Starts the zero-touch automation loop when the Node.js server boots.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as unknown as { __bpAutomations?: NodeJS.Timeout };
  if (g.__bpAutomations) return;
  const { runAutomations } = await import("./lib/automations");
  const tick = () => runAutomations({ force: true }).catch((e) => console.error("[automations]", e));
  setTimeout(tick, 15_000);
  g.__bpAutomations = setInterval(tick, 5 * 60_000);
}
