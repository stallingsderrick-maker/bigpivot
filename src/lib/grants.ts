import { prisma } from "./prisma";
import { parseJson } from "./public";

// Detroit ZIPs (approximate range) — used with the Detroit-Based badge to count Detroit-headquartered vendors.
export const isDetroitZip = (z: string) => { const n = Number(z); return n >= 48201 && n <= 48244; };

export async function grantScorecard() {
  const [vendors, released, workshop, trials] = await Promise.all([
    prisma.contractorProfile.findMany({ where: { verificationStatus: "VERIFIED" }, select: { id: true, legalName: true, zipCode: true, badgesJson: true } }),
    prisma.escrowTransaction.findMany({ where: { status: "RELEASED" }, select: { contractorId: true, netPayoutAmount: true, splitsJson: true } }),
    prisma.workshopRegistration.findMany({ select: { checkedIn: true, trialCodeIssued: true } }),
    prisma.contractorProfile.count({ where: { subscriptionStatus: "TRIAL" } }),
  ]);
  const badges = (v: (typeof vendors)[number]) => parseJson<string[]>(v.badgesJson, []);
  const detroit = vendors.filter((v) => isDetroitZip(v.zipCode) || badges(v).includes("Detroit-Based"));
  const ids = new Set(detroit.map((d) => d.id));
  const has = (b: string) => vendors.filter((v) => badges(v).includes(b));
  const mbe = new Set(has("MBE").map((v) => v.id));
  const wbe = new Set(has("WBE").map((v) => v.id));
  const s3 = new Set(has("HUD Section 3").map((v) => v.id));
  const sum = (pred: (id: string | null) => boolean) => released.reduce((s, e) => s + (pred(e.contractorId) ? e.netPayoutAmount : 0), 0);
  const totalPayouts = sum(() => true);
  const metrics = {
    verifiedVendors: vendors.length,
    detroitVendors: detroit.length,
    mbe: mbe.size,
    wbe: wbe.size,
    section3: s3.size,
    totalPayouts,
    localPayouts: sum((id) => !!id && ids.has(id)),
    mbePayouts: sum((id) => !!id && mbe.has(id)),
    wbePayouts: sum((id) => !!id && wbe.has(id)),
    section3Payouts: sum((id) => !!id && s3.has(id)),
    jobsCompleted: released.length,
    workshopRegistered: workshop.length,
    workshopAttended: workshop.filter((w) => w.checkedIn).length,
    trialsIssued: workshop.filter((w) => w.trialCodeIssued).length + trials,
  };
  // Metrics each funder commonly asks about. Confirm every program's actual reporting requirements before submitting.
  const programs = [
    { name: "New Economy Initiative (NEI)", focus: "Detroit small-business growth", keys: ["detroitVendors", "localPayouts", "mbe", "wbe", "jobsCompleted"] },
    { name: "MEDC", focus: "Michigan small-business capacity & contracting", keys: ["verifiedVendors", "jobsCompleted", "totalPayouts", "trialsIssued"] },
    { name: "Michigan Works! (WIOA)", focus: "Workforce training & employment", keys: ["workshopRegistered", "workshopAttended", "section3", "section3Payouts"] },
    { name: "JPMorgan Chase (Detroit small business)", focus: "Minority- and women-owned business access to contracts", keys: ["mbe", "wbe", "mbePayouts", "wbePayouts", "localPayouts"] },
  ];
  return { metrics, programs, generatedAt: new Date().toISOString() };
}

export const METRIC_LABELS: Record<string, { label: string; money?: boolean }> = {
  verifiedVendors: { label: "Verified vendors" },
  detroitVendors: { label: "Detroit-headquartered vendors" },
  mbe: { label: "MBE vendors" },
  wbe: { label: "WBE vendors" },
  section3: { label: "HUD Section 3 businesses" },
  totalPayouts: { label: "Total contractor payouts", money: true },
  localPayouts: { label: "Payouts to Detroit vendors", money: true },
  mbePayouts: { label: "Payouts to MBE vendors", money: true },
  wbePayouts: { label: "Payouts to WBE vendors", money: true },
  section3Payouts: { label: "Payouts to Section 3 businesses", money: true },
  jobsCompleted: { label: "Jobs completed through escrow" },
  workshopRegistered: { label: "Workshop registrants" },
  workshopAttended: { label: "Workshop attendees (checked in)" },
  trialsIssued: { label: "BIGPIVOT60 trial accounts issued" },
};
