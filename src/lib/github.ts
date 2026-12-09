// Opens a GitHub issue for a code change request. With the Claude GitHub App + workflow
// (.github/workflows/claude.yml) installed, the "@claude" mention makes Claude implement
// the change and open a pull request for review — no terminal needed.
export async function openGithubIssue(title: string, spec: string): Promise<{ url: string; simulated: boolean }> {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO || "stallingsderrick-maker/bigpivot";
  if (!token) return { url: "", simulated: true };
  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": "bigpivot-copilot" },
    body: JSON.stringify({
      title: `[Co-Pilot] ${title}`,
      body: `${spec}\n\n---\n@claude please implement this change request on a new branch and open a pull request. Follow CLAUDE.md. Run \`npm run build\` before opening the PR.\n\n_Opened from the Big Pivot Co-Pilot after Super Admin approval._`,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = (await res.json()) as { html_url: string };
  return { url: j.html_url, simulated: false };
}
