import Link from "next/link";
import { Anchor } from "lucide-react";
import { marineAccess } from "@/lib/marine/access";
import { RoleChips } from "./RoleChips";

export const metadata = { title: "Big Pivot Marine — trusted boat mechanics", robots: { index: false } };

export default async function MarineLayout({ children }: { children: React.ReactNode }) {
  const { f, v } = await marineAccess();
  const nav = [
    { href: "/marine", label: "Home", on: true },
    { href: "/marine/diagnose", label: "What's wrong?", on: f.symptomChecker },
    { href: "/marine/pros", label: "Mechanics", on: true },
    { href: "/marine/jobs", label: v.as === "PRO" ? "My work" : "My jobs", on: true },
    { href: "/marine/prices", label: "Prices", on: f.priceGuide },
    { href: "/marine/community", label: "Community", on: f.groups || f.dockNeighbors },
    { href: "/marine/events", label: "Events", on: f.events },
    { href: "/marine/trips", label: "Trips", on: f.trips },
    { href: "/marine/places", label: "Places", on: f.places || f.shops },
    { href: "/marine/helper", label: "Boat Helper", on: f.boatHelper },
  ].filter((n) => n.on || v.admin);
  return (
    <div className="min-h-screen bg-white">
      {!f.public && <div className="bg-gold-bright px-4 py-1 text-center text-xs font-semibold text-slate-900">Preview — the marine app is hidden from the public. Turn it on in Admin → Marine.</div>}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <Link href="/marine" className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy"><Anchor className="h-4 w-4 text-gold-bright" /></span><span className="leading-tight"><span className="block font-extrabold text-navy">Big Pivot Marine</span><span className="block text-[10px] uppercase tracking-wider text-slate-500">Trusted boat mechanics</span></span></Link>
          <RoleChips as={v.as} />
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 pb-1.5">
          {nav.map((n) => <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-2.5 py-1 text-sm text-slate-700 hover:bg-card hover:text-navy">{n.label}</Link>)}
          {v.admin && <Link href="/admin?tab=marine" className="ml-auto whitespace-nowrap rounded-md px-2.5 py-1 text-sm font-semibold text-brand">Marine switches →</Link>}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5">{children}</main>
      <footer className="mt-8 border-t border-slate-200 bg-card px-4 py-5 text-center text-xs text-slate-500">Big Pivot Marine · sample data shown · guidance in this app is not a substitute for a mechanic, the Coast Guard (VHF 16) or 911.</footer>
    </div>
  );
}
