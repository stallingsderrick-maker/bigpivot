// Code-change handoff: opens a pull request on the repo with the change spec, then comments
// "@claude …" so the Claude GitHub workflow (.github/workflows/claude.yml) implements it on that branch.
// Without GITHUB_TOKEN it returns a simulated PR preview instead.
import { ensureSecretEnv } from "./secrets";

const repo = () => process.env.GITHUB_REPO || "stallingsderrick-maker/bigpivot";

async function gh(path: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.github.com/repos/${repo()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": "bigpivot-copilot" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`GitHub ${path} → ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export type PrResult = { url: string; branch: string; simulated: boolean; title: string; body: string; file: string };

export async function openChangePullRequest(id: string, title: string, spec: string): Promise<PrResult> {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "change";
  const branch = `copilot/${slug}-${id.slice(-6)}`;
  const file = `change-requests/${id}.md`;
  const prTitle = `[Co-Pilot] ${title}`;
  const body = `${spec}\n\n---\nRequested from the Big Pivot Architect Co-Pilot and approved by Derrick.\nClaude will implement this on \`${branch}\`. Review the diff, then merge when you're happy.`;
  ensureSecretEnv();
  if (!process.env.GITHUB_TOKEN) return { url: "", branch, simulated: true, title: prTitle, body, file };

  const meta = (await gh("")) as { default_branch: string };
  const base = meta.default_branch;
  const ref = (await gh(`/git/ref/heads/${base}`)) as { object: { sha: string } };
  await gh("/git/refs", { method: "POST", body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: ref.object.sha }) });
  await gh(`/contents/${file}`, { method: "PUT", body: JSON.stringify({ message: `Change request: ${title}`, branch, content: Buffer.from(`# ${title}\n\n${spec}\n`).toString("base64") }) });
  const pr = (await gh("/pulls", { method: "POST", body: JSON.stringify({ title: prTitle, head: branch, base, body, draft: true }) })) as { html_url: string; number: number };
  await gh(`/issues/${pr.number}/comments`, { method: "POST", body: JSON.stringify({ body: `@claude please implement the change request in \`${file}\` on this branch. Follow CLAUDE.md and make sure \`npm run build\` passes.` }) });
  return { url: pr.html_url, branch, simulated: false, title: prTitle, body, file };
}
