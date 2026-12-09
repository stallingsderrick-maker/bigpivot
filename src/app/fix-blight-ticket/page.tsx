import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Camera, ExternalLink, Hammer, ShieldCheck, Snowflake, Trash2, Home, Bug, Gavel, FileWarning } from "lucide-react";
import { getRole } from "@/lib/role";
import { getSiteFeatures } from "@/lib/sitefeatures";
import { Explainer } from "@/components/easy/EasyMode";
import { TicketCalculator } from "./TicketCalculator";

export const metadata = { title: "Fix My Blight Ticket · Big Pivot" };

// Our own plain-English guide. Official rules, deadlines and payments are on the City's site (linked below).
const FIXES = [
  { icon: Home, t: "Exterior not maintained", d: "Peeling paint, broken porch or steps, damaged siding, gutters or roof edges.", trade: "Commercial Alteration", task: "exterior", details: "Blight ticket: exterior maintenance — porch/steps/siding/paint repairs." },
  { icon: FileWarning, t: "Open or unsecured building", d: "Broken windows or doors on a vacant property that need to be secured.", trade: "Commercial Alteration", task: "boardup", details: "Blight ticket: secure / board up open windows and doors." },
  { icon: Trash2, t: "Trash, bulk waste or dumping", d: "Debris, bulk items or improperly stored waste on the lot or at the curb.", trade: "Landscaping", task: "cleanup", details: "Blight ticket: remove debris / bulk waste and haul away." },
  { icon: Bug, t: "Rat harborage", d: "Piles of debris, overgrowth or openings where rodents can nest. (Pest treatment itself is separate.)", trade: "Landscaping", task: "cleanup", details: "Blight ticket: rat harborage — clear debris and overgrowth around the property." },
  { icon: Snowflake, t: "Snow and ice not removed", d: "Sidewalks and walkways that weren't cleared after snowfall.", trade: "Landscaping", task: "snow", details: "Blight ticket: snow and ice removal for sidewalks and walkways." },
  { icon: Hammer, t: "Roof or gutter problems", d: "Damaged roofing, hanging gutters or downspouts causing visible decay.", trade: "Roofing", task: "gutter", details: "Blight ticket: repair or replace damaged gutters / downspouts." },
];

export default async function FixBlightTicket() {
  const [role, features] = await Promise.all([getRole(), getSiteFeatures()]);
  if (!features.blight && role !== "SUPER_ADMIN") notFound();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {!features.blight && <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-800"><b>Preview</b> — this page is hidden from visitors. Turn it on in Architect → Site Features.</p>}
      <span className="badge-gold"><Gavel className="h-3.5 w-3.5" /> For Detroit property owners</span>
      <h1 className="section-title mt-2">Got a blight ticket? Get it fixed — with proof.</h1>
      <p className="mt-1 max-w-3xl text-slate-600">Pick what the ticket is about. We turn it into a clear repair job, send it to verified, insured Detroit contractors, hold payment safely until the work is done, and give you time-stamped before-and-after photos for your records.</p>

      <Explainer title="How this works, in plain words">A blight ticket means the City says something on your property needs attention. Fixing the problem quickly helps you avoid more tickets. Paying, contesting, deadlines and hearings are handled by the City — use the official links on this page for those. We help with the repair part.</Explainer>

      <div className="mt-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-slate-800">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div><b>Don&apos;t miss your hearing date.</b> Your ticket lists the hearing date, time and place. The City says you must attend to contest a ticket, and ignoring it can lead to a default decision against you. Getting the work done does not replace dealing with the ticket itself.</div>
      </div>

      <h2 className="mt-8 text-lg font-bold text-navy">What is your ticket about?</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FIXES.map((f) => (
          <div key={f.t} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4">
            <f.icon className="h-6 w-6 text-brand" />
            <div className="mt-2 font-bold text-slate-900">{f.t}</div>
            <p className="mt-1 flex-1 text-sm text-slate-600">{f.d}</p>
            <div className="mt-2 text-xs text-slate-500">Matched trade: {f.trade}</div>
            <Link href={`/buyer/jobs/new?trade=${encodeURIComponent(f.trade)}&task=${f.task}&building=RESIDENTIAL&details=${encodeURIComponent(f.details)}`} className="btn-primary mt-3 text-sm">Get quotes to fix this →</Link>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">Other ticket types (like inoperable vehicles, zoning or permit issues) usually aren&apos;t repair work — see the City&apos;s official information below.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-card p-5">
          <h2 className="flex items-center gap-2 font-bold text-navy"><ShieldCheck className="h-5 w-5 text-gold" /> Why use Big Pivot for the repair</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            <li>✔ Only verified contractors: real LLC/Corp, Michigan-licensed, $1M+ insured.</li>
            <li>✔ Your money is held in escrow — released only after you inspect the work.</li>
            <li className="flex gap-1"><Camera className="h-4 w-4 shrink-0 text-brand" /> Time-stamped before/after photos you can keep for your records or bring to your hearing.</li>
            <li>✔ Clear written scope and price range before anyone starts.</li>
          </ul>
        </section>
        <TicketCalculator />
      </div>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-bold text-navy">Official City of Detroit information</h2>
        <p className="text-sm text-slate-600">For paying, contesting, appeals and deadlines, go straight to the City. Department of Appeals and Hearings customer service: (313) 224-0098.</p>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {[
            ["Look up or pay a blight ticket", "https://app.detroitmi.gov:8443/DAHOnline/"],
            ["Blight ticket information", "https://detroitmi.gov/departments/department-appeals-and-hearings/blight-ticket-information"],
            ["Blight ticket fees", "https://detroitmi.gov/departments/department-appeals-and-hearings/blight-ticket-information/blight-ticket-fees"],
            ["How to appeal a blight ticket", "https://detroitmi.gov/departments/department-appeals-and-hearings/blight-ticket-appeal"],
            ["Department of Appeals and Hearings", "https://detroitmi.gov/departments/department-appeals-and-hearings"],
          ].map(([l, u]) => <li key={u}><a href={u} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-semibold text-brand hover:underline">{l} <ExternalLink className="h-3.5 w-3.5" /></a></li>)}
        </ul>
      </section>

      <p className="mt-6 text-xs text-slate-500">Big Pivot is a private contractor marketplace. We are not affiliated with or endorsed by the City of Detroit or its Department of Appeals and Hearings, and nothing here is legal advice. Always follow the instructions on your ticket and the City&apos;s official pages.</p>
    </div>
  );
}
