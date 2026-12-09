import { prisma } from "./prisma";

// Per-page roll-up of the public "Was this page helpful?" box.
export async function feedbackSummary() {
  const rows = await prisma.visitorFeedback.findMany({ orderBy: { createdAt: "desc" }, take: 2000 });
  const byPage = new Map<string, { page: string; total: number; yes: number; partial: number; no: number; easeSum: number; easeN: number; usefulSum: number; usefulN: number }>();
  for (const r of rows) {
    const p = byPage.get(r.pagePath) ?? { page: r.pagePath, total: 0, yes: 0, partial: 0, no: 0, easeSum: 0, easeN: 0, usefulSum: 0, usefulN: 0 };
    p.total++;
    if (r.found === "YES") p.yes++; else if (r.found === "PARTIAL") p.partial++; else p.no++;
    if (r.ease) { p.easeSum += r.ease; p.easeN++; }
    if (r.useful) { p.usefulSum += r.useful; p.usefulN++; }
    byPage.set(r.pagePath, p);
  }
  const pages = [...byPage.values()]
    .map((p) => ({ page: p.page, total: p.total, yes: p.yes, partial: p.partial, no: p.no, foundPct: Math.round((p.yes / p.total) * 100), ease: p.easeN ? +(p.easeSum / p.easeN).toFixed(1) : null, useful: p.usefulN ? +(p.usefulSum / p.usefulN).toFixed(1) : null }))
    .sort((a, b) => a.foundPct - b.foundPct || b.total - a.total);
  const recent = rows.filter((r) => r.comment || r.lookingFor).slice(0, 30).map((r) => ({ id: r.id, page: r.pagePath, found: r.found, lookingFor: r.lookingFor, comment: r.comment, createdAt: r.createdAt }));
  return { total: rows.length, pages, recent };
}
