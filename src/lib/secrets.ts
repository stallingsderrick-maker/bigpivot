import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Lets keys be added either as Render Environment Variables or as Render "Secret Files"
// (any file in /etc/secrets whose contents contain the key — the file name doesn't matter).
let loaded = false;
export function ensureSecretEnv() {
  if (loaded) return;
  loaded = true;
  // Self-heal: if a whole snippet (e.g. a copied curl command or "Bearer sk-ant-…") was pasted
  // into the variable, keep only the key itself.
  const raw = process.env.ANTHROPIC_API_KEY;
  if (raw) {
    const k = raw.match(/sk-ant-[A-Za-z0-9_\-]{20,}/);
    if (k) process.env.ANTHROPIC_API_KEY = k[0];
    else if (raw.trim() !== raw) process.env.ANTHROPIC_API_KEY = raw.trim();
  }
  for (const name of ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"] as const) {
    const v = process.env[name];
    const m = v?.match(name === "STRIPE_SECRET_KEY" ? /(sk|rk)_(test|live)_[A-Za-z0-9]{10,}/ : /whsec_[A-Za-z0-9]{10,}/);
    if (m) process.env[name] = m[0];
  }
  const dir = "/etc/secrets";
  let files: string[] = [];
  try {
    files = readdirSync(dir);
  } catch {
    return;
  }
  for (const f of files) {
    try {
      const p = join(dir, f);
      if (!statSync(p).isFile()) continue;
      const text = readFileSync(p, "utf8");
      const anth = text.match(/sk-ant-[A-Za-z0-9_\-]{20,}/);
      if (anth && !process.env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = anth[0];
      const sk = text.match(/(sk|rk)_(test|live)_[A-Za-z0-9]{10,}/);
      if (sk && !process.env.STRIPE_SECRET_KEY) process.env.STRIPE_SECRET_KEY = sk[0];
      const gh = text.match(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/);
      if (gh && !process.env.GITHUB_TOKEN) process.env.GITHUB_TOKEN = gh[0];
    } catch {
      // unreadable file — skip
    }
  }
}

// Never let a secret reach the screen or logs through an error message.
export function redactSecrets(msg: string) {
  return msg
    .replace(/sk-ant-[A-Za-z0-9_\-]+/g, "sk-ant-•••")
    .replace(/(sk|rk)_(test|live)_[A-Za-z0-9]+/g, "$1_$2_•••")
    .replace(/whsec_[A-Za-z0-9]+/g, "whsec_•••")
    .replace(/\b(gh[pousr]_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+)/g, "gh•••")
    .replace(/Bearer\s+\S+/gi, "Bearer •••");
}

// Plain-English version of an AI error for the Co-Pilot window.
export function friendlyAiError(e: unknown) {
  const status = (e as { status?: number })?.status;
  const msg = redactSecrets(e instanceof Error ? e.message : String(e ?? ""));
  if (status === 401 || /invalid x-api-key|authentication|invalid header value/i.test(msg))
    return "Claude didn't accept the API key. In Render → Environment, set ANTHROPIC_API_KEY to just the key (it starts with sk-ant-), then Save.";
  if (status === 429) return "Claude is busy or the account hit its usage limit — try again in a minute.";
  if (status === 402 || /credit|billing/i.test(msg)) return "The Anthropic account needs credit. Add a payment method at console.anthropic.com → Billing.";
  return `Co-Pilot error: ${msg.slice(0, 300)}`;
}
