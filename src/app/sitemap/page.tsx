import Link from "next/link";
import { Building2, Eye, HardHat, KeyRound, Map } from "lucide-react";
import { getRole, isAdmin } from "@/lib/role";
import { getSiteFeatures } from "@/lib/sitefeatures";

export const metadata = { title: "Site Map · Big Pivot" };

type Item = { href: string; t: string; d: string };
const GROUPS: { key: string; title: string; who: string; icon: typeof Map; items: Item[] }[] = [
  {
    key: "start", title: "Start here", who: "Everyone", icon: Eye,
    items: [
      { href: "/", t: "Home", d: "What Big Pivot is and who it's for." },
      { href: "/overview", t: "At a Glance", d: "The whole marketplace on one screen — great for meetings." },
      { href: "/how-it-works", t: "How It Works", d: "Clickable flow chart: tap any step for a plain-English explanation." },
      { href: "/trust-ledger", t: "Trust Ledger", d: "Live scorecard: verified contractors, insurance coverage, local and minority participation." },
      { href: "/showcase", t: "Completed in Detroit", d: "Before/after photos of finished jobs, ready to share on social media." },
    ],
  },
  {
    key: "buyers", title: "For buyers", who: "City, DHC, schools, property managers, businesses", icon: Building2,
    items: [
      { href: "/contractors", t: "Find Contractors", d: "Search only fully verified contractors by trade and certification." },
      { href: "/buyer/jobs/new", t: "Post a Scope", d: "Answer 4 questions — we write the scope, estimate the price and alert matching pros." },
      { href: "/buyer", t: "Buyer Dashboard", d: "Quotes received, jobs in progress, inspections and payments (see the site as a property owner)." },
      { href: "/checkout/demo", t: "Escrow Checkout", d: "See how payment is held safely until the work is inspected." },
    ],
  },
  {
    key: "contractors", title: "For contractors", who: "Licensed Detroit trades", icon: HardHat,
    items: [
      { href: "/contractor/onboarding", t: "Get Verified", d: "Step-by-step checklist to pass the \"No Jack Legs\" quality gate." },
      { href: "/bids", t: "Bid Board", d: "City of Detroit / DHC solicitations and buyer scopes; one-click bid packet." },
      { href: "/price-benchmarks", t: "District Price Benchmarks", d: "What Detroit Public Schools pays contractors — unit prices from public contracts." },
      { href: "/contractor", t: "Contractor Dashboard", d: "Trust Score, matched jobs, payouts and alerts (switch to Verified Contractor)." },
      { href: "/contractor/capability-statement", t: "Capability Statement", d: "Make a government-ready one-page PDF about your company." },
      { href: "/contractor/referrals", t: "Referral Rewards", d: "Earn free months and bonuses for bringing others onto Big Pivot." },
      { href: "/checkout/bid-ready", t: "Bid-Ready Concierge", d: "Let our team organize your paperwork for you." },
      { href: "/workshop", t: "Big Pivot Workshop", d: "Training to get government bid-ready (Power / Elite / VIP)." },
      { href: "/workshop/checkin", t: "Workshop Check-In", d: "Scan-in page at events; gives attendees a 60-day free trial." },
    ],
  },
];
const ADMIN: Item[] = [
  { href: "/admin", t: "Admin Dashboard", d: "Approve contractors, manage bids and workshop attendees." },
  { href: "/notifications", t: "Notifications", d: "Every alert sent, including email and text logs." },
];

export default async function SiteMap() {
  const admin = isAdmin(await getRole());
  const { blight } = await getSiteFeatures();
  const groups = GROUPS.map((g) => g.key === "buyers" && blight ? { ...g, items: [...g.items, { href: "/fix-blight-ticket", t: "Fix My Blight Ticket", d: "Turn a Detroit blight ticket into a repair job with verified pros and photo proof." }] } : g);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="section-title flex items-center gap-2"><Map className="h-7 w-7 text-gold" /> Site Map</h1>
      <p className="mt-1 text-slate-600">Every page on Big Pivot and what it&apos;s for. Not sure where to start? Try <Link href="/how-it-works" className="font-semibold text-brand underline">How It Works</Link>.</p>
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {groups.map((g) => (
          <section key={g.key} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><g.icon className="h-5 w-5 text-brand" /> {g.title}</h2>
            <p className="text-xs text-slate-500">{g.who}</p>
            <ul className="mt-4 space-y-3">
              {g.items.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} className="group block rounded-lg p-2 hover:bg-card">
                    <span className="font-semibold text-slate-900 group-hover:text-brand">{i.t} →</span>
                    <span className="block text-sm text-slate-600">{i.d}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {admin && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-card p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><KeyRound className="h-5 w-5 text-brand" /> Team pages</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {ADMIN.map((i) => <li key={i.href}><Link href={i.href} className="block rounded-lg p-2 hover:bg-white"><span className="font-semibold text-slate-900">{i.t} →</span><span className="block text-sm text-slate-600">{i.d}</span></Link></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
