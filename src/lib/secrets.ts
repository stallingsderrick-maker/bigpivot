import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Lets keys be added either as Render Environment Variables or as Render "Secret Files"
// (any file in /etc/secrets whose contents contain the key — the file name doesn't matter).
let loaded = false;
export function ensureSecretEnv() {
  if (loaded) return;
  loaded = true;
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
      const gh = text.match(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/);
      if (gh && !process.env.GITHUB_TOKEN) process.env.GITHUB_TOKEN = gh[0];
    } catch {
      // unreadable file — skip
    }
  }
}
