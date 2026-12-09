import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import type { DemoRole } from "@/lib/constants";

const NAV: Record<DemoRole, { href: string; label: string }[]> = {
  PUBLIC: [
    { href: "/contractors", label: "Find Contractors" },
    { href: "/bids", label: "Bid Board" },
    { href: "/contractor/onboarding", label: "Get Verified" },
    { href: "/workshop", label: "Workshop" },
  ],
  CONTRACTOR: [
    { href: "/bids", label: "Bid Board" },
    { href: "/contractor/capability-statement", label: "Capability Statement" },
    { href: "/contractor/onboarding", label: "My Verification" },
    { href: "/contractors", label: "Directory" },
  ],
  BUYER_MUNICIPAL: [
    { href: "/buyer/jobs/new", label: "Post a Scope" },
    { href: "/contractors", label: "Verified Contractors" },
    { href: "/bids", label: "Bid Board" },
    { href: "/checkout/demo", label: "Escrow Checkout" },
  ],
  ADMIN: [
    { href: "/admin", label: "Command Center" },
    { href: "/contractors", label: "Directory" },
    { href: "/bids", label: "Bid Board" },
    { href: "/checkout/demo", label: "Escrow" },
  ],
};

export function SiteHeader({ role }: { role: DemoRole }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-white">
            <ShieldCheck className="h-5 w-5 text-gold-bright" />
          </span>
          <span className="leading-tight">
            <span className="block text-base font-extrabold text-navy">Big Pivot</span>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">Sedart Trades Marketplace</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {NAV[role].map((n) => (
            <Link key={n.href} href={n.href} className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-card hover:text-navy">
              {n.label}
            </Link>
          ))}
        </nav>
        <Link href={role === "BUYER_MUNICIPAL" ? "/buyer/jobs/new" : "/contractor/onboarding"} className="btn-primary hidden sm:inline-flex">
          {role === "BUYER_MUNICIPAL" ? "Post a Scope" : "Get Verified"}
        </Link>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-2 py-1 md:hidden">
        {NAV[role].map((n) => (
          <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm text-slate-700">
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
