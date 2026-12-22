import Link from "next/link";
import { ProcessSteps } from "@/components/ProcessSteps";
import { PaymentButtons } from "./PaymentButtons";
import { stripeMode } from "@/lib/stripe";
import { getSiteFeatures } from "@/lib/sitefeatures";
import { GOV_ROLE } from "@/lib/samples";
import { CalendarClock, Gift, Vault } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getRole } from "@/lib/role";
import { getDemoContractor } from "@/lib/identity";
import { tierFor, trustScore, TIER_LABEL } from "@/lib/trust";
import { getFeeSettings } from "@/lib/settings";
import { usd } from "@/lib/fees";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { TierBadge } from "@/components/TierBadge";
import { AccessDenied } from "@/components/AccessDenied";

const DEFS = [
  { key: "trust", label: "Trust Score & Tier" },
  { key: "matched", label: "Matched Opportunities" },
  { key: "escrow", label: "My Jobs & Payouts", wide: true },
  { key: "quotes", label: "My Quotes" },
  { key: "alerts", label: "Notifications" },
  { key: "coi", label: "Sub-Tier COI Vault" },
  { key: "referrals", label: "Referral Rewards" },
  { key: "membership", label: "Membership" },
];

export default async function ContractorDashboard({ searchParams }: { searchParams: Promise<{ welcome?: string; payouts?: string; member?: string }> }) {
  const { welcome, payouts, member } = await searchParams;
  if ((await getRole()) !== "CONTRACTOR") return <AccessDenied who="Verified contractors" href="/" />;
  const c = await getDemoContractor();
  if (!c) return null;
  const gov = (await getSiteFeatures()).govBids;
  const [refs, bids, escrows, notes, cois, digest, jobs, pref, s] = await Promise.all([
    prisma.contractorReference.findMany({ where: { contractorId: c.id } }),
    prisma.bidSubmission.findMany({ where: { contractorId: c.id }, include: { job: true, team: true }, orderBy: { createdAt: "desc" } }),
    prisma.escrowTransaction.findMany({ where: { contractorId: c.id }, include: { job: true }, orderBy: { createdAt: "desc" } }),
    prisma.notification.findMany({ where: { audience: "CONTRACTOR", contractorId: c.id, channel: "IN_APP" }, orderBy: { createdAt: "desc" }, take: 6 }),
    prisma.subcontractorCOI.findMany({ where: { contractorId: c.id } }),
    gov ? prisma.municipalBidDigest.findMany({ where: { tradeCategory: c.primaryTrade, closeDate: { gte: new Date() } }, orderBy: { closeDate: "asc" } }) : Promise.resolve([]),
    prisma.jobPosting.findMany({ where: { tradeCategory: c.primaryTrade, status: "OPEN", ...(gov ? {} : { buyer: { role: { not: GOV_ROLE } } }) } }),
    prisma.userPreference.findUnique({ where: { key: "CONTRACTOR:dashboard" } }),
    getFeeSettings(),
  ]);
  const verifiedRefs = refs.filter((r) => r.verified).length;
  const t = tierFor({ ...c, verifiedReferences: verifiedRefs });
  const parts = trustScore({ ...c, verifiedReferences: verifiedRefs }).parts;
  const enabled = pref ? (JSON.parse(pref.valueJson) as string[]) : DEFS.map((d) => d.key);
  const shareLink = refs[0] ? `/verify-reference/${refs[0].verificationToken}` : "/contractor/onboarding";

  const widgets = {
    trust: (
      <div>
        <div className="flex items-center gap-4">
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full" style={{ background: `conic-gradient(#d97706 ${t.score * 3.6}deg, #e2e8f0 0deg)` }}>
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-2xl font-extrabold text-navy">{t.score}</div>
          </div>
          <div>
            <TierBadge tier={t.tier} fast={t.fastResponder} />
            <p className="mt-1 text-sm text-slate-600">{t.tier === "MUNICIPAL_ELITE" ? `Top placement in buyer search + ${s.eliteFeePct}% fee on standard jobs (vs ${s.standardFeePct}%).` : "Climb the ladder for priority placement and lower fees."}</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
          {Object.entries(parts).map(([k, v]) => <div key={k} className="flex justify-between"><span className="capitalize">{k}</span><span className="font-semibold">{Math.round(v)}</span></div>)}
        </div>
        {t.nextTier && <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-slate-700"><b>Next: {TIER_LABEL[t.nextTier.tier]}</b> — {t.nextTier.need.join(" · ")}</div>}
      </div>
    ),
    matched: (
      <ul className="space-y-2 text-sm">
        {jobs.map((j) => <li key={j.id} className="rounded-lg bg-card p-2.5"><div className="font-semibold text-slate-900">{j.title}</div><div className="text-xs text-slate-500">Buyer scope · {usd(j.budgetMin)}–{usd(j.budgetMax)}</div></li>)}
        {digest.map((d) => (
          <li key={d.id} className="flex items-start justify-between gap-2 rounded-lg bg-card p-2.5">
            <span><span className="font-mono text-xs font-bold text-navy">{d.negotiationId}</span> <span className="text-slate-900">{d.title}</span></span>
            <span className="flex items-center gap-1 whitespace-nowrap text-xs text-slate-500"><CalendarClock className="h-3 w-3" /> {d.closeDate.toLocaleDateString()}</span>
          </li>
        ))}
        {jobs.length + digest.length === 0 && <li className="text-slate-500">No open matches in {c.primaryTrade} right now — you&apos;ll get an SMS when one posts.</li>}
        <li><Link href="/bids" className="text-sm font-semibold text-brand">Open Bid Board →</Link></li>
      </ul>
    ),
    escrow: (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-2">Job</th><th>Net payout</th><th>Status</th><th></th></tr></thead>
          <tbody className="divide-y divide-slate-200">
            {escrows.map((e) => (
              <tr key={e.id}>
                <td className="py-2 font-medium text-slate-900">{e.job.title}</td>
                <td>{usd(e.netPayoutAmount)}</td>
                <td><span className="badge-blue">{e.status === "FUNDED" ? "Upload proof" : e.status === "PROOF_SUBMITTED" ? "Inspection window" : e.status.toLowerCase()}</span></td>
                <td className="text-right"><Link href={`/escrow/${e.id}`} className="text-xs font-semibold text-brand">Open →</Link></td>
              </tr>
            ))}
            {escrows.length === 0 && <tr><td colSpan={4} className="py-3 text-slate-500">No jobs in escrow yet.</td></tr>}
          </tbody>
        </table>
      </div>
    ),
    quotes: (
      <ul className="space-y-2 text-sm">
        {bids.map((b) => (
          <li key={b.id} className="flex items-center justify-between rounded-lg bg-card p-2.5">
            <span><span className="font-semibold text-slate-900">{b.job.title}</span><br /><span className="text-xs text-slate-500">{usd(b.amount)}{b.team.length ? ` · team bid with ${b.team.length} sub(s)` : ""}</span></span>
            <span className="badge-blue">{b.status.toLowerCase()}</span>
          </li>
        ))}
        {bids.length === 0 && <li className="text-slate-500">No quotes yet.</li>}
      </ul>
    ),
    alerts: (
      <ul className="space-y-2 text-sm">
        {notes.map((n) => <li key={n.id} className="rounded-lg bg-card p-2.5"><div className="font-semibold text-slate-900">{n.title}</div><div className="text-xs text-slate-600">{n.body}</div></li>)}
        {notes.length === 0 && <li className="text-slate-500">You&apos;re all caught up.</li>}
        <li><Link href="/notifications" className="text-sm font-semibold text-brand">All notifications →</Link></li>
      </ul>
    ),
    coi: c.usesSubcontractors ? (
      <ul className="space-y-2 text-sm">
        {cois.map((x) => (
          <li key={x.id} className="flex items-center justify-between rounded-lg bg-card p-2.5">
            <span><Vault className="mr-1 inline h-4 w-4 text-gold" /><b>{x.subCompanyName}</b> · {x.trade}<br /><span className="text-xs text-slate-500">{x.glPolicyNumber} · expires {x.expiresAt.toLocaleDateString()}</span></span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${x.status === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : x.status === "EXPIRING" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}`}>{x.status}</span>
          </li>
        ))}
      </ul>
    ) : <p className="text-sm text-slate-500">Turn on &ldquo;Uses Subcontractors&rdquo; to unlock the vault.</p>,
    referrals: (
      <div className="text-sm">
        <div className="flex items-center gap-3"><Gift className="h-10 w-10 rounded-lg bg-amber-50 p-2 text-gold" /><div><div className="text-2xl font-extrabold text-navy">{c.referralCredits}</div><div className="text-xs text-slate-500">free month(s) earned</div></div></div>
        <p className="mt-3 text-slate-600">Every reference who opens a buyer account — or a peer contractor who joins — earns you a free month. {verifiedRefs}/{refs.length} references verified.</p>
        <p className="mt-2 break-all rounded-lg bg-card p-2 font-mono text-xs">{shareLink}</p>
        <Link href="/contractor/referrals" className="mt-2 inline-block text-sm font-semibold text-brand">Rewards ledger & Founding Pro progress →</Link>
      </div>
    ),
    membership: (
      <div className="text-sm">
        <p><b className="text-navy">{c.subscriptionStatus === "TRIAL" ? "BIGPIVOT60 free trial" : c.subscriptionStatus === "ACTIVE" ? "Active member" : "No membership"}</b> · {usd(c.subscriptionPrice)}/mo</p>
        {c.trialEndsAt && <p className="text-xs text-slate-500">Trial ends {c.trialEndsAt.toLocaleDateString()} — then billed automatically.</p>}
        <PaymentButtons member={c.subscriptionStatus === "ACTIVE"} payoutsEnabled={c.payoutsEnabled} hasAccount={!!c.stripeAccountId} live={stripeMode() !== "off"} />
        <div className="mt-3 flex gap-2">
          <Link href="/contractor/capability-statement" className="btn-secondary text-xs">Capability Statement ($199)</Link>
          <Link href="/contractor/onboarding" className="btn-secondary text-xs">Update documents</Link>
        </div>
      </div>
    ),
  };

  return (
    <>
      <div className="mx-auto mt-4 max-w-7xl px-4">
        <div className={`rounded-xl border p-4 text-sm ${welcome || payouts === "ready" || member ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-slate-800"}`}>
          {payouts === "ready" ? <><b>Payouts are set up ✓</b> Released job payments now go straight to your bank account.</> : payouts === "pending" ? <><b>Almost there.</b> Stripe still needs a few details before payouts can start — click &ldquo;Finish payout setup&rdquo; in Membership.</> : member ? <><b>Membership active ✓</b> Thanks for joining Big Pivot Pro.</> : welcome ? <><b>Welcome aboard! 🎉</b> Your application is in review. Below is a <b>sample dashboard</b> filled with example data so you can see how it works — your real jobs, payments and Trust Score show up here once you&apos;re approved.</> : <><b>Sample dashboard</b> — example data showing how Big Pivot works for a verified contractor.</>}
        </div>
      </div>
      <ProcessSteps flow="contractor" current={3} />
      <Dashboard kind="CONTRACTOR" title={`Welcome back, ${c.ownerFirstName || c.legalName}`} subtitle={`${c.dbaName ?? c.legalName} · ${c.primaryTrade}`} defs={DEFS} widgets={widgets} enabled={enabled} />
    </>
  );
}
