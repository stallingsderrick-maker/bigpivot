import { prisma } from "./prisma";
import { getSettings } from "./settings";
import { PRICING } from "./fees";

export const SPLIT = { regina: 0.51, derrick: 0.49 };

export type Assumptions = {
  newContractorsPerMonth: number;
  trialConversionPct: number; // % of BIGPIVOT60 trials that convert
  monthlyChurnPct: number;
  jobsPerMonth: number;
  avgJobValue: number;
  largeJobSharePct: number; // share of jobs >= threshold
  eliteSharePct: number; // share of standard jobs won by Municipal Elite pros (8% incentive rate)
  capabilityPerMonth: number;
  conciergeOrganizedPerMonth: number;
  conciergeDisorganizedPerMonth: number;
  factoredVolumePerMonth: number; // $ of Net-30/45 invoices factored via referral
  processingCostPct: number; // card/ACH processing etc. deducted before the split
};

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  newContractorsPerMonth: 8,
  trialConversionPct: 60,
  monthlyChurnPct: 3,
  jobsPerMonth: 6,
  avgJobValue: 18000,
  largeJobSharePct: 70,
  eliteSharePct: 30,
  capabilityPerMonth: 4,
  conciergeOrganizedPerMonth: 1,
  conciergeDisorganizedPerMonth: 1,
  factoredVolumePerMonth: 40000,
  processingCostPct: 3,
};

export type Scenario = {
  days: number;
  extraContractors?: number; // one-time new signups at the start
  extraJobs?: { count: number; avgValue: number }[]; // one-time jobs (e.g. 3 DHC jobs)
  overrides?: Partial<Assumptions>;
  feeOverrides?: Partial<{ standardFeePct: number; largeFeePct: number; subscriptionMonthly: number }>;
};

export async function revenueSnapshot() {
  const since30 = new Date(Date.now() - 30 * 86_400_000);
  const [settings, active, trials, escrows, orders, workshops] = await Promise.all([
    getSettings(),
    prisma.contractorProfile.findMany({ where: { subscriptionStatus: "ACTIVE" }, select: { subscriptionPrice: true } }),
    prisma.contractorProfile.count({ where: { subscriptionStatus: "TRIAL" } }),
    prisma.escrowTransaction.findMany({ select: { status: true, platformFeeAmount: true, totalAmount: true, releasedAt: true, createdAt: true } }),
    prisma.revenueOrder.findMany({ where: { status: "PAID" } }),
    prisma.workshopRegistration.findMany({ select: { pricePaid: true, createdAt: true } }),
  ]);
  const mrr = active.reduce((s, a) => s + a.subscriptionPrice, 0);
  const released = escrows.filter((e) => e.status === "RELEASED");
  const pendingFees = escrows.filter((e) => ["FUNDED", "PROOF_SUBMITTED", "DISPUTED"].includes(e.status)).reduce((s, e) => s + e.platformFeeAmount, 0);
  const byKind = (k: string, since?: Date) => orders.filter((o) => o.kind === k && (!since || o.createdAt >= since)).reduce((s, o) => s + o.amount, 0);

  const streams = {
    subscriptions: { label: "Contractor subscriptions", earned: mrr, note: `${active.length} active (MRR) · ${trials} on BIGPIVOT60 trial` },
    escrowFees: { label: "Escrow transaction fees", earned: released.reduce((s, e) => s + e.platformFeeAmount, 0), note: `${released.length} released · ${pendingFees.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })} pending in escrow` },
    capability: { label: "Capability Statement PDFs", earned: byKind("CAPABILITY_STATEMENT"), note: `$${PRICING.capabilityStatement} each` },
    concierge: { label: "Concierge Bid-Ready intake", earned: byKind("CONCIERGE_ORGANIZED") + byKind("CONCIERGE_DISORGANIZED"), note: "$1,000 organized / $1,500 disorganized" },
    factoring: { label: "Invoice factoring referrals", earned: byKind("FACTORING_REFERRAL"), note: `${PRICING.factoringReferralPct}% of factored Net-30/45 invoices` },
    workshop: { label: "Big Pivot Workshop", earned: workshops.reduce((s, w) => s + w.pricePaid, 0), note: `${workshops.length} registrations` },
  };
  const gross = Object.values(streams).reduce((s, x) => s + x.earned, 0);
  const last30 =
    released.filter((e) => (e.releasedAt ?? e.createdAt) >= since30).reduce((s, e) => s + e.platformFeeAmount, 0) +
    orders.filter((o) => o.createdAt >= since30).reduce((s, o) => s + o.amount, 0) +
    workshops.filter((w) => w.createdAt >= since30).reduce((s, w) => s + w.pricePaid, 0) +
    mrr;
  return { settings, streams, gross, last30, mrr, activeSubs: active.length, trials, pendingFees };
}

export async function forecast(input: Scenario) {
  let scn = input;
  const snap = await revenueSnapshot();
  const clean = <T extends object>(o?: T) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => typeof v === "number" && Number.isFinite(v))) as Partial<T>;
  const a: Assumptions = { ...DEFAULT_ASSUMPTIONS, ...clean(scn.overrides) };
  scn = { ...scn, feeOverrides: clean(scn.feeOverrides) };
  const std = scn.feeOverrides?.standardFeePct ?? snap.settings.standardFeePct;
  const large = scn.feeOverrides?.largeFeePct ?? snap.settings.largeFeePct;
  const subPrice = scn.feeOverrides?.subscriptionMonthly ?? snap.settings.subscriptionMonthly;
  const months = Math.max(scn.days, 1) / 30;
  const trialMonths = PRICING.promoTrialDays / 30;

  // Subscriptions: existing actives + trials converting + new signups converting after the 60-day trial
  let subs = 0;
  let paying = snap.activeSubs;
  const cohorts: { start: number; size: number }[] = [{ start: 0, size: (snap.trials * a.trialConversionPct) / 100 }];
  if (scn.extraContractors) cohorts.push({ start: trialMonths, size: (scn.extraContractors * a.trialConversionPct) / 100 });
  for (let m = 0; m < Math.ceil(months); m++) {
    const frac = Math.min(1, months - m);
    cohorts.push({ start: m + trialMonths, size: (a.newContractorsPerMonth * a.trialConversionPct) / 100 });
    const converting = cohorts.filter((c) => c.start >= m && c.start < m + 1).reduce((s, c) => s + c.size, 0);
    paying = paying * (1 - a.monthlyChurnPct / 100) + converting;
    subs += paying * subPrice * frac;
  }

  const elite = Math.min(std, snap.settings.eliteFeePct);
  const stdBlend = (a.eliteSharePct / 100) * elite + (1 - a.eliteSharePct / 100) * std;
  const blendedFeePct = (a.largeJobSharePct / 100) * large + (1 - a.largeJobSharePct / 100) * stdBlend;
  const extraJobsFee = (scn.extraJobs ?? []).reduce((s, j) => {
    const pct = j.avgValue >= snap.settings.threshold ? large : std;
    return s + (j.count * j.avgValue * pct) / 100;
  }, 0);
  const streams = {
    subscriptions: subs,
    escrowFees: a.jobsPerMonth * months * a.avgJobValue * (blendedFeePct / 100) + extraJobsFee,
    capability: a.capabilityPerMonth * months * PRICING.capabilityStatement,
    concierge: months * (a.conciergeOrganizedPerMonth * PRICING.conciergeOrganized + a.conciergeDisorganizedPerMonth * PRICING.conciergeDisorganized),
    factoring: months * a.factoredVolumePerMonth * (PRICING.factoringReferralPct / 100),
  };
  const gross = Object.values(streams).reduce((s, x) => s + x, 0);
  const costs = gross * (a.processingCostPct / 100);
  const net = gross - costs;
  const round = (n: number) => Math.round(n);
  return {
    days: scn.days,
    assumptions: a,
    fees: { standardFeePct: std, largeFeePct: large, subscriptionMonthly: subPrice },
    streams: Object.fromEntries(Object.entries(streams).map(([k, v]) => [k, round(v)])) as Record<keyof typeof streams, number>,
    gross: round(gross),
    costs: round(costs),
    net: round(net),
    split: { regina51: round(net * SPLIT.regina), derrick49: round(net * SPLIT.derrick) },
    payingSubscribersAtEnd: Math.round(paying),
  };
}
