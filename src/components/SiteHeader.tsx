import Link from "next/link";
import { SignOutButton } from "./SignOutButton";
import { Bell, ShieldCheck } from "lucide-react";
import type { DemoRole } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { notificationScope } from "@/app/actions";
import { ThemeToggle } from "./ThemeToggle";
import { EasyToggle } from "./easy/EasyMode";
import { getSiteFeatures } from "@/lib/sitefeatures";

const ADMIN_NAV = [
  { href: "/admin", label: "Admin Dashboard" },
  { href: "/overview", label: "At a Glance" },
  { href: "/contractors", label: "Directory" },
  { href: "/bids", label: "Bid Board" },
  { href: "/price-benchmarks", label: "Prices" },
  { href: "/workshop/checkin", label: "Workshop Check-In" },
  { href: "/trust-ledger", label: "Trust Ledger" },
];

const NAV: Record<DemoRole, { href: string; label: string }[]> = {
  PUBLIC: [
    { href: "/overview", label: "At a Glance" },
    { href: "/how-it-works", label: "How It Works" },
    { href: "/contractors", label: "Find Contractors" },
    { href: "/bids", label: "Bid Board" },
    { href: "/showcase", label: "Showcase" },
    { href: "/trust-ledger", label: "Trust Ledger" },
  ],
  CONTRACTOR: [
    { href: "/contractor", label: "My Dashboard" },
    { href: "/bids", label: "Bid Board" },
    { href: "/price-benchmarks", label: "District Prices" },
    { href: "/contractor/capability-statement", label: "Capability Statement" },
    { href: "/showcase", label: "Showcase" },
  ],
  BUYER_MUNICIPAL: [
    { href: "/buyer", label: "My Dashboard" },
    { href: "/buyer/jobs/new", label: "Post a Scope" },
    { href: "/contractors", label: "Verified Contractors" },
    { href: "/trust-ledger", label: "Trust Ledger" },
  ],
  // Identical for both admins — nothing hints at Derrick's private tools
  OPS_DIRECTOR: ADMIN_NAV,
  SUPER_ADMIN: ADMIN_NAV,
};

export async function SiteHeader({ role, theme, showSignOut }: { role: DemoRole; theme: "light" | "dark"; showSignOut?: boolean }) {
  const scope = await notificationScope(role);
  const { priceTool } = await getSiteFeatures();
  const nav = NAV[role].filter((n) => n.href !== "/price-benchmarks" || priceTool);
  const unread = scope ? await prisma.notification.count({ where: { ...scope, readAt: null, channel: "IN_APP" } }) : 0;
  const cta =
    role === "BUYER_MUNICIPAL" ? { href: "/buyer/jobs/new", label: "Post a Scope" }
    : role === "PUBLIC" ? { href: "/join", label: "Get Verified" }
    : null;
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-white">
            <ShieldCheck className="h-5 w-5 text-gold-bright" />
          </span>
          <span className="leading-tight">
            <span className="block text-base font-extrabold text-navy">Big Pivot</span>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">Sedart Trades Marketplace</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 xl:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-card hover:text-navy">{n.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <EasyToggle />
          <ThemeToggle initial={theme} />
          {scope && (
            <Link href="/notifications" className="relative rounded-lg p-2 text-slate-600 hover:bg-card" aria-label={`${unread} unread notifications`}>
              <Bell className="h-5 w-5" />
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
            </Link>
          )}
          {cta && <Link href={cta.href} className="btn-primary ml-2 hidden sm:inline-flex">{cta.label}</Link>}
          {showSignOut && (role === "SUPER_ADMIN" || role === "OPS_DIRECTOR") && <SignOutButton />}
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-2 py-1 xl:hidden">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm text-slate-700">{n.label}</Link>
        ))}
      </nav>
    </header>
  );
}
