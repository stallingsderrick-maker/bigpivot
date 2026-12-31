"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Palette, ShieldCheck } from "lucide-react";
import { endTour } from "@/app/actions";

// Slim header shown instead of the full site menu during the guided tour (/regina).
const STOPS = [
  { href: "/tour/why", label: "Why" },
  { href: "/join", label: "1 · Sign up" },
  { href: "/tour/file", label: "2 · On file" },
  { href: "/contractor", label: "3 · Dashboard" },
  { href: "/workshop", label: "4 · Workshop & help" },
];

// Colors to flip through while showing the tour (no purple).
const COLORS = [
  { key: "civic", name: "Blue" },
  { key: "forest", name: "Green" },
  { key: "riverfront", name: "Teal" },
  { key: "midnight", name: "Midnight" },
  { key: "steel", name: "Steel & Red" },
  { key: "redwing", name: "Detroit Red" },
  { key: "sunrise", name: "Orange" },
];

function applyColor(key: string) {
  document.documentElement.dataset.scheme = key;
  document.cookie = `bp_scheme=${key}; path=/; max-age=31536000; samesite=lax`;
}

export function TourBar({ scheme }: { scheme: string }) {
  const [color, setColor] = useState(() => Math.max(0, COLORS.findIndex((c) => c.key === scheme)));
  const nextColor = () => { const i = (color + 1) % COLORS.length; setColor(i); applyColor(COLORS[i].key); };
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
        <button onClick={nextColor} className="ml-auto flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold hover:bg-white/25" aria-label="Change colors"><Palette className="h-4 w-4 text-gold-bright" />Colors: {COLORS[color].name}</button>
        <button disabled={pending} onClick={() => start(async () => { await endTour(); router.push("/"); })} className="text-xs text-white/60 hover:text-white">Exit tour</button>
      </div>
    </header>
  );
}
