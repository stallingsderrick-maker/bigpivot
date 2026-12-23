import contractsData from "@/data/dpscd-contracts.json";
import pricesData from "@/data/dpscd-prices.json";

// Public Detroit Public Schools Community District (DPSCD) contract data, refreshed with
// `python3 -I scripts/dpscd/extract.py` (source: api2.detroitk12.org/contracts).
export type DpsContract = { id: string; vendor: string; descr: string; max: number; begin: string | null; expire: string | null; city: string | null; category: string };
export type DpsPrice = { item: string; unit: string; prices: number[]; contract: string; vendor: string; descr: string; category: string; begin: string | null; expire: string | null };

export const DPS_CONTRACTS = (contractsData as { contracts: DpsContract[] }).contracts;
export const DPS_PRICES = (pricesData as { prices: DpsPrice[] }).prices;
export const DPS_SOURCE = "https://api2.detroitk12.org/contracts/all";
export const downloadUrl = (id: string) => `https://api2.detroitk12.org/contracts/download/${encodeURIComponent(id.split(" ")[0])}`;

// Dates for "current" (today) and "recent" (ended in the last 18 months).
export function benchmarkDates() {
  const now = Date.now();
  return { today: new Date(now).toISOString().slice(0, 10), cutoff: new Date(now - 548 * 86_400_000).toISOString().slice(0, 10) };
}
export function activeContracts(today = new Date().toISOString().slice(0, 10)) {
  return DPS_CONTRACTS.filter((c) => (c.expire ?? "") >= today);
}
export function categoryStats(list: DpsContract[]) {
  const m = new Map<string, { category: string; count: number; total: number }>();
  for (const c of list) {
    const s = m.get(c.category) ?? { category: c.category, count: 0, total: 0 };
    s.count++; s.total += c.max || 0; m.set(c.category, s);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}
