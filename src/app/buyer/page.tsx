import Link from "next/link";
import { ProcessSteps } from "@/components/ProcessSteps";
import { prisma } from "@/lib/prisma";
import { getRole } from "@/lib/role";
import { getDemoBuyer } from "@/lib/identity";
import { tierFor } from "@/lib/trust";
import { maskEmail, maskLastName, maskPhone } from "@/lib/mask";
import { usd } from "@/lib/fees";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { TierBadge } from "@/components/TierBadge";
import { AccessDenied } from "@/components/AccessDenied";
import { AcceptQuote } from "./AcceptQuote";

const DEFS = [
  { key: "quotes", label: "Quotes Received", wide: true },
  { key: "escrow", label: "Jobs in Escrow" },
  { key: "scopes", label: "My Open Scopes" },
  { key: "alerts", label: "Notifications" },
  { key: "recommended", label: "Recommended Contractors" },
  { key: "spend", label: "Spend & Compliance" },
];

export default async function BuyerDashboard() {
  if ((await getRole()) !== "BUYER_MUNICIPAL") return <AccessDenied who="Buyers" href="/" />;
  const buyer = await getDemoBuyer();
  if (!buyer) return null;
  const [jobs, escrows, notes, pref, elite] = await Promise.all([
    prisma.jobPosting.findMany({
      where: { buyerId: buyer.id },
      include: { bids: { include: { contractor: { include: { references: { where: { verified: true } } } }, team: { include: { contractor: { select: { legalName: true, badgesJson: true } } } } }, orderBy: { amount: "asc" } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.escrowTransaction.findMany({ where: { job: { buyerId: buyer.id } }, include: { job: true }, orderBy: { createdAt: "desc" } }),
    prisma.notification.findMany({ where: { audience: "BUYER", buyerId: buyer.id, channel: "IN_APP" }, orderBy: { createdAt: "desc" }, take: 6 }),
    prisma.userPreference.findUnique({ where: { key: "BUYER:dashboard" } }),
    prisma.contractorProfile.findMany({ where: { verificationStatus: "VERIFIED" }, include: { references: { where: { verified: true } } } }),
  ]);
  const enabled = pref ? (JSON.parse(pref.valueJson) as string[]) : DEFS.map((d) => d.key);
  const open = jobs.filter((j) => j.status === "OPEN");
  const ranked = elite.map((c) => ({ c, t: tierFor({ ...c, verifiedReferences: c.references.length }) })).sort((a, b) => b.t.score - a.t.score).slice(0, 5);
  const spent = escrows.filter((e) => e.status === "RELEASED").reduce((s, e) => s + e.totalAmount, 0);

  const widgets = {
    quotes: (
      <div className="space-y-4">
        {open.filter((j) => j.bids.length).map((j) => (
          <div key={j.id}>
            <div className="mb-2 font-semibold text-navy">{j.title}</div>
            <div className="space-y-2">
              {j.bids.map((b) => {
                const t = tierFor({ ...b.contractor, verifiedReferences: b.contractor.references.length });
                return (
                  <div key={b.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-card p-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2"><b className="text-slate-900">{b.contractor.dbaName ?? b.contractor.legalName}</b><TierBadge tier={t.tier} fast={t.fastResponder} /></div>
                      <div className="text-xs text-slate-500">Contact: {b.contractor.ownerFirstName} {maskLastName(b.contractor.ownerLastName)} · {maskPhone(b.contractor.phone)} · {maskEmail(b.contractor.email)} <span className="text-gold">(unlocks after deposit)</span></div>
                      {b.team.length > 0 && <div className="text-xs text-slate-600">Team: {b.team.map((m) => `${m.contractor.legalName} (${m.splitPercent}%)`).join(", ")}</div>}
                      {b.notes && <div className="mt-1 text-xs italic text-slate-600">&ldquo;{b.notes}&rdquo;</div>}
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-extrabold text-navy">{usd(b.amount)}</div>
                      <div className="mb-1 text-xs text-slate-500">{b.timelineEstimate}</div>
                      <AcceptQuote bidId={b.id} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {open.every((j) => !j.bids.length) && <p className="text-sm text-slate-500">No quotes yet. Verified contractors were notified automatically.</p>}
      </div>
    ),
    escrow: (
      <ul className="space-y-2 text-sm">
        {escrows.map((e) => (
          <li key={e.id} className="flex items-center justify-between rounded-lg bg-card p-2.5">
            <span><b className="text-slate-900">{e.job.title}</b><br /><span className="text-xs text-slate-500">{usd(e.totalAmount)} · {e.status === "PROOF_SUBMITTED" ? `inspect by ${e.inspectionWindowEndsAt?.toLocaleDateString()}` : e.status.toLowerCase()}</span></span>
            <Link href={`/escrow/${e.id}`} className={e.status === "PROOF_SUBMITTED" ? "btn-gold px-3 py-1 text-xs" : "text-xs font-semibold text-brand"}>{e.status === "PROOF_SUBMITTED" ? "Inspect" : "Open →"}</Link>
          </li>
        ))}
        {escrows.length === 0 && <li className="text-slate-500">Nothing in escrow.</li>}
      </ul>
    ),
    scopes: (
      <ul className="space-y-2 text-sm">
        {open.map((j) => <li key={j.id} className="flex justify-between rounded-lg bg-card p-2.5"><span className="font-semibold text-slate-900">{j.title}</span><span className="text-xs text-slate-500">{j.bids.length} quote(s)</span></li>)}
        <li><Link href="/buyer/jobs/new" className="btn-primary mt-1 text-xs">Post a new scope</Link></li>
      </ul>
    ),
    alerts: (
      <ul className="space-y-2 text-sm">
        {notes.map((n) => <li key={n.id} className="rounded-lg bg-card p-2.5"><div className="font-semibold text-slate-900">{n.title}</div><div className="text-xs text-slate-600">{n.body}</div></li>)}
        {notes.length === 0 && <li className="text-slate-500">You&apos;re all caught up.</li>}
      </ul>
    ),
    recommended: (
      <ul className="space-y-2 text-sm">
        {ranked.map(({ c, t }) => (
          <li key={c.id} className="flex items-center justify-between rounded-lg bg-card p-2.5">
            <span><Link href={`/contractors/${c.id}`} className="font-semibold text-slate-900 hover:underline">{c.dbaName ?? c.legalName}</Link><br /><span className="text-xs text-slate-500">{c.primaryTrade} · score {t.score}</span></span>
            <TierBadge tier={t.tier} />
          </li>
        ))}
      </ul>
    ),
    spend: (
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg bg-card p-3"><div className="text-xs text-slate-500">Paid through escrow</div><div className="text-xl font-extrabold text-navy">{usd(spent)}</div></div>
        <div className="rounded-lg bg-card p-3"><div className="text-xs text-slate-500">Jobs completed</div><div className="text-xl font-extrabold text-navy">{escrows.filter((e) => e.status === "RELEASED").length}</div></div>
        {buyer.escrowCredit > 0 && <div className="col-span-2 rounded-lg bg-amber-50 p-3 text-xs text-slate-700">🎁 <b>${buyer.escrowCredit} First-Scope Escrow Credit</b> applies automatically to your next deposit.</div>}
        <p className="col-span-2 text-xs text-slate-500">Every contractor you hire here is LLC/Corp, LARA-licensed, $1M+ insured and W-9 current.</p>
      </div>
    ),
  };

  return <><ProcessSteps flow="buyer" current={1} /><Dashboard kind="BUYER" title={`${buyer.orgName} dashboard`} subtitle="Quotes, inspections and payments — handled automatically." defs={DEFS} widgets={widgets} enabled={enabled} /></>;
}
