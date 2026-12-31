"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { ShieldCheck } from "lucide-react";
import { endTour } from "@/app/actions";

// Slim header shown instead of the full site menu during the guided tour (/regina).
const STOPS = [
  { href: "/tour/why", label: "Why" },
  { href: "/join", label: "1 · Sign up" },
  { href: "/tour/file", label: "2 · On file" },
  { href: "/contractor", label: "3 · Dashboard" },
  { href: "/workshop", label: "4 · Workshop & help" },
];

export function TourBar() {
  const path = usePathname();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-navy text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/tour" className="flex items-center gap-2 font-extrabold"><ShieldCheck className="h-5 w-5 text-gold-bright" />Big Pivot tour</Link>
        <nav className="flex flex-wrap gap-1 text-sm">
          {STOPS.map((s) => (
            <Link key={s.href} href={s.href} className={`rounded-full px-3 py-1 font-semibold ${(s.href === "/tour/why" ? path === s.href : path.startsWith(s.href)) ? "bg-gold-bright text-navy" : "text-white/80 hover:bg-white/10"}`}>{s.label}</Link>
          ))}
        </nav>
        <button disabled={pending} onClick={() => start(async () => { await endTour(); router.push("/"); })} className="ml-auto text-xs text-white/60 hover:text-white">Exit tour</button>
      </div>
    </header>
  );
}
