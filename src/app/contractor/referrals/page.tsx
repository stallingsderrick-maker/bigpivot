import Link from "next/link";
import { Award, Gift, HandCoins, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getRole } from "@/lib/role";
import { getDemoContractor } from "@/lib/identity";
import { AccessDenied } from "@/components/AccessDenied";
import { usd } from "@/lib/fees";

export const metadata = { title: "Referrals · Big Pivot" };

export default async function Referrals() {
  if ((await getRole()) !== "CONTRACTOR") return <AccessDenied href="/" />;
  const c = await getDemoContractor();
  if (!c) return null;
  const [refs, ledger] = await Promise.all([
    prisma.contractorReference.findMany({ where: { contractorId: c.id } }),
    prisma.referral.findMany({ where: { referrerContractorId: c.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const peers = ledger.filter((r) => r.kind === "PEER_CONTRACTOR" && r.status === "VERIFIED").length;
  const bounties = ledger.filter((r) => r.reward === "BOUNTY_150").reduce((s, r) => s + r.rewardAmount, 0);
  const founding = peers >= 3;
  const link = refs[0] ? `/verify-reference/${refs[0].verificationToken}` : "";
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="section-title">Referral Rewards</h1>
      <p className="text-slate-600">Bring Detroit pros and buyers onto Big Pivot — everyone wins.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        {[
          { i: Gift, l: "Free months earned", v: String(c.referralCredits) },
          { i: Users, l: "Verified peer referrals", v: `${peers}/3` },
          { i: HandCoins, l: "Bid-Ready bounties", v: usd(bounties) },
          { i: Award, l: "Founding Detroit Pro", v: founding ? "Unlocked 🏅" : `${3 - peers} to go` },
        ].map((k) => <div key={k.l} className="card p-4"><k.i className="h-5 w-5 text-gold" /><div className="mt-1 text-2xl font-extrabold text-navy">{k.v}</div><div className="text-xs text-slate-500">{k.l}</div></div>)}
      </div>
      <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-gold-bright" style={{ width: `${Math.min(100, (peers / 3) * 100)}%` }} /></div>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold text-navy">How you earn</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            <li>🎁 <b>1 free month</b> for every peer contractor who joins with your link and gets verified</li>
            <li>🏅 <b>Founding Detroit Pro</b> badge at 3 verified referrals</li>
            <li>💵 <b>$150 bounty</b> when someone you referred buys the $1,500 Bid-Ready package</li>
            <li>🏢 Your references get a <b>$100 First-Scope Escrow Credit</b> when they open a buyer account</li>
          </ul>
          {link && <><div className="label mt-4">Your reference / referral link</div><p className="break-all rounded-lg bg-card p-2 font-mono text-xs">{link}</p></>}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold text-navy">Rewards ledger</h2>
          <ul className="mt-3 divide-y divide-slate-200 text-sm">
            {ledger.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span><b className="text-slate-900">{r.refereeName}</b><br /><span className="text-xs text-slate-500">{r.kind === "PEER_CONTRACTOR" ? "Peer contractor" : r.kind === "BUYER" ? "Became a buyer" : "Bid-Ready purchase"} · {r.createdAt.toLocaleDateString()}</span></span>
                <span className={r.status === "PENDING" ? "badge-blue" : "badge-gold"}>{r.reward === "FREE_MONTH" ? (r.status === "PENDING" ? "pending verification" : "+1 free month") : r.reward === "BOUNTY_150" ? "+$150" : "buyer got $100 credit"}</span>
              </li>
            ))}
            {ledger.length === 0 && <li className="py-2 text-slate-500">No referrals yet.</li>}
          </ul>
        </div>
      </div>
      <Link href="/contractor" className="btn-secondary mt-6">Back to dashboard</Link>
    </div>
  );
}
