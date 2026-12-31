import { CheckCircle2, XCircle, Lock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { getDemoContractor } from "@/lib/identity";
import { gateChecks } from "@/lib/gate";
import { Explainer } from "@/components/easy/EasyMode";
import { TourDashboardButton } from "@/components/tour/TourGo";

export const metadata = { title: "Big Pivot — What we keep on file", robots: { index: false } };
export const dynamic = "force-dynamic";

const ENTITY: Record<string, string> = { LLC: "LLC", CORPORATION: "Corporation", S_CORP: "S-Corp", SOLE_PROP: "Sole proprietor" };
const yesNo = (b: boolean) => (b ? "Yes" : "No");

// Tour stop 2: the contractor's file as staff see it (EIN only ever shown masked).
export default async function TourFile() {
  // The contractor just signed up in this tour, else the main sample contractor
  const id = (await cookies()).get("bp_tour_c")?.value;
  const c = (id ? await prisma.contractorProfile.findUnique({ where: { id } }) : null) ?? (await getDemoContractor());
  if (!c) return null;
  const refs = await prisma.contractorReference.findMany({ where: { contractorId: c.id }, orderBy: { createdAt: "asc" } });
  const checks = gateChecks(c);
  const passed = checks.filter((x) => x.pass).length;
  const badges = JSON.parse(c.badgesJson || "[]") as string[];
  const sections: { title: string; rows: [string, string][] }[] = [
    { title: "Business", rows: [["Legal name", c.legalName], ["Also known as", c.dbaName || "—"], ["Business type", ENTITY[c.entityType] ?? c.entityType], ["Main trade", c.primaryTrade], ["ZIP code", c.zipCode], ["Badges", badges.join(", ") || "—"], ["Uses subcontractors", yesNo(c.usesSubcontractors)]] },
    { title: "Owner & contact", rows: [["Name", `${c.ownerFirstName} ${c.ownerLastName}`.trim() || "—"], ["Mobile", c.phone || "—"], ["Email", c.email || "—"]] },
    { title: "Tax & money", rows: [["EIN (tax ID)", c.einMasked || "Not yet"], ["W-9 on file", yesNo(c.w9OnFile)], ["Bank account name matches", yesNo(c.bankNameMatch)], ["Can wait 30–45 days for payment", yesNo(c.net45Capacity)]] },
    { title: "License & insurance", rows: [["Michigan LARA license", c.laraLicenseNumber || "Not yet"], ["License checked by our team", yesNo(c.laraVerified)], ["Liability insurance", c.glCoverageAmount ? `$${c.glCoverageAmount.toLocaleString()}` : "Not yet"], ["Insurance expires", c.glExpiresAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })]] },
    { title: "Membership", rows: [["Status", c.verificationStatus === "VERIFIED" ? "Verified — listed" : "Under review"], ["Plan", c.subscriptionStatus === "TRIAL" ? `Free trial${c.trialEndsAt ? ` until ${c.trialEndsAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}` : c.subscriptionStatus === "ACTIVE" ? "Pro member" : "Not started"]] },
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-3xl font-extrabold text-navy">{c.legalName}</h1>
      <p className="mt-1 text-slate-600">This is everything Big Pivot keeps on file for a contractor.</p>
      <Explainer title="Why so much?" className="mt-4">Buyers only see contractors who pass all 7 checks below, so every listed pro is licensed, insured and set up to get paid. Private details stay hidden from the public.</Explainer>

      <div className="mt-6 rounded-xl border-2 border-gold-bright bg-amber-50 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-navy">The 7 checks to get listed</h2>
          <span className="rounded-full bg-navy px-3 py-1 text-sm font-bold text-gold-bright">{passed} of 7 done</span>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {checks.map((x) => (
            <li key={x.key} className="flex items-start gap-2 text-sm">
              {x.pass ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />}
              <span className={x.pass ? "text-slate-800" : "text-slate-500"}>{x.label}</span>
            </li>
          ))}
        </ul>
        {passed < 7 && <p className="mt-3 text-sm text-slate-700">Anything missing is sent to the contractor by email and text with a link to finish — or our team can do it for them.</p>}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {sections.map((s) => (
          <section key={s.title} className="rounded-xl border border-slate-200 bg-card p-5">
            <h2 className="font-bold text-navy">{s.title}</h2>
            <dl className="mt-2 space-y-1.5 text-sm">
              {s.rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium text-slate-800">{v}</dd></div>
              ))}
            </dl>
          </section>
        ))}
        <section className="rounded-xl border border-slate-200 bg-card p-5">
          <h2 className="font-bold text-navy">References ({refs.length})</h2>
          {refs.length === 0 ? <p className="mt-2 text-sm text-slate-500">None yet — references are optional at sign-up.</p> : (
            <ul className="mt-2 space-y-2 text-sm">
              {refs.map((r) => (
                <li key={r.id}><div className="font-medium text-slate-800">{r.contactName} · {r.companyName}</div><div className="text-slate-500">{r.projectSummary || "—"} · {r.verified ? "✓ Vouched" : "Link sent, waiting"}</div></li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500"><Lock className="h-3.5 w-3.5" />Full tax ID, W-9 file and bank numbers are never shown — only the last 4 digits of the EIN.</p>
      <div className="mt-6 flex justify-end"><TourDashboardButton label="Next: the contractor's dashboard" /></div>
    </div>
  );
}
