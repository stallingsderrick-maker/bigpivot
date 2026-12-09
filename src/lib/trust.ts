// Trust & Reliability Score (0–100) and reputation tiers.
export type TrustInput = {
  googleRating: number;
  googleReviewCount: number;
  avgResponseHours: number;
  disputesCount: number;
  completedJobs: number;
  yearsInBusiness: number;
  verifiedReferences: number;
  hasPerformanceBond: boolean;
};

export type Tier = "VERIFIED_PRO" | "GOLD_STANDARD" | "MUNICIPAL_ELITE";

export const TIER_LABEL: Record<Tier, string> = {
  VERIFIED_PRO: "Verified Pro",
  GOLD_STANDARD: "Gold Standard",
  MUNICIPAL_ELITE: "Municipal Elite",
};

export function trustScore(c: TrustInput) {
  const parts = {
    rating: Math.max(0, Math.min(30, ((c.googleRating - 3) / 2) * 30)), // 3.0→0, 5.0→30
    reviews: Math.min(10, (c.googleReviewCount / 150) * 10),
    response: c.avgResponseHours <= 2 ? 15 : c.avgResponseHours <= 6 ? 11 : c.avgResponseHours <= 24 ? 6 : 2,
    disputes: Math.max(0, 15 - c.disputesCount * 7),
    references: Math.min(15, c.verifiedReferences * 5),
    track: Math.min(10, c.completedJobs * 0.5 + c.yearsInBusiness * 0.4),
    bond: c.hasPerformanceBond ? 5 : 0,
  };
  const score = Math.round(Object.values(parts).reduce((a, b) => a + b, 0));
  return { score: Math.min(100, score), parts };
}

export function tierFor(c: TrustInput): { tier: Tier; score: number; fastResponder: boolean; nextTier?: { tier: Tier; need: string[] } } {
  const { score } = trustScore(c);
  const fastResponder = c.avgResponseHours < 2;
  const eliteNeeds: string[] = [];
  if (score < 85) eliteNeeds.push(`Trust Score 85+ (now ${score})`);
  if (c.disputesCount > 0) eliteNeeds.push("Zero disputes");
  if (c.verifiedReferences < 2) eliteNeeds.push("2+ verified references");
  if (c.googleRating < 4.7) eliteNeeds.push("4.7★+ rating");
  if (eliteNeeds.length === 0) return { tier: "MUNICIPAL_ELITE", score, fastResponder };
  if (score >= 70) return { tier: "GOLD_STANDARD", score, fastResponder, nextTier: { tier: "MUNICIPAL_ELITE", need: eliteNeeds } };
  return { tier: "VERIFIED_PRO", score, fastResponder, nextTier: { tier: "GOLD_STANDARD", need: [`Trust Score 70+ (now ${score})`] } };
}
