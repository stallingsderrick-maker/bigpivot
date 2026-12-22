import Link from "next/link";
import { Check } from "lucide-react";

// A compact "you are here" bar so every page shows where it sits in the process.
export const FLOWS = {
  buyer: {
    title: "Hiring a contractor",
    steps: [
      { t: "Post your job", d: "4 quick questions", href: "/buyer/jobs/new" },
      { t: "Compare quotes", d: "Verified pros only", href: "/buyer" },
      { t: "Pay into protection", d: "Money is held safely", href: "/buyer" },
      { t: "Inspect & approve", d: "Then the pro is paid", href: "/buyer" },
    ],
  },
  contractor: {
    title: "Getting work as a contractor",
    steps: [
      { t: "Sign up", d: "About 10 minutes", href: "/join" },
      { t: "Get verified", d: "We check license & insurance", href: "/contractor/onboarding" },
      { t: "Quote jobs", d: "Owners near you", href: "/bids" },
      { t: "Do the work & get paid", d: "Payment already secured", href: "/contractor" },
    ],
  },
} as const;

export function ProcessSteps({ flow, current }: { flow: keyof typeof FLOWS; current: number }) {
  const f = FLOWS[flow];
  return (
    <nav aria-label={f.title} className="mx-auto mt-4 max-w-7xl px-4">
      <div className="rounded-xl border border-slate-200 bg-card px-3 py-2">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{f.title}</div>
        <ol className="mt-1 grid grid-cols-2 gap-1 sm:grid-cols-4">
          {f.steps.map((s, i) => {
            const done = i < current, here = i === current;
            return (
              <li key={s.t}>
                <Link href={s.href} aria-current={here ? "step" : undefined}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${here ? "bg-white font-bold text-navy shadow-sm ring-1 ring-brand/40" : "text-slate-600 hover:bg-white"}`}>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-emerald-500 text-white" : here ? "bg-brand text-white" : "bg-slate-200 text-slate-600"}`}>{done ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
                  <span className="leading-tight">{s.t}<span className="block text-[11px] font-normal text-slate-500">{s.d}</span></span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
