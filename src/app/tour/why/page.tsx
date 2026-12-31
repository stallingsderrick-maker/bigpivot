import Link from "next/link";
import { ArrowRight, HardHat, ShieldCheck, Wallet, Users } from "lucide-react";
import { Explainer } from "@/components/easy/EasyMode";

export const metadata = { title: "Big Pivot — Why it matters", robots: { index: false } };

// Tour intro (first screen of /regina): the problem, the promise, who wins. Kept short.
export default function TourWhy() {
  const wins = [
    { icon: HardHat, title: "Contractors get real work", text: "Skilled Detroit tradespeople who get stuck on paperwork (LLC, insurance, license, W-9) get help becoming bid-ready, then get matched to paying jobs." },
    { icon: ShieldCheck, title: "Owners get pros they can trust", text: "Every listed contractor passes 7 checks first. No more gambling on someone with no license or insurance." },
    { icon: Wallet, title: "Everyone gets paid fairly", text: "The owner's money is held safely before work starts and released after an inspection window — no chasing invoices, no disappearing deposits." },
    { icon: Users, title: "Detroit keeps the work local", text: "Jobs from landlords, businesses, schools and the City go to Detroit businesses that are ready to grow." },
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <p className="text-sm font-bold uppercase tracking-wide text-gold">Why Big Pivot</p>
      <h1 className="mt-1 text-3xl font-extrabold leading-tight text-navy sm:text-4xl">Good contractors shouldn&apos;t lose jobs over paperwork.</h1>
      <p className="mt-3 text-lg text-slate-700">Too many skilled Detroit tradespeople are stuck on handshake jobs. Bigger clients want proof: a real business, insurance, a license. Big Pivot gets contractors ready — and then gets them hired.</p>
      <Explainer title="In one sentence" className="mt-4">We turn skilled, overlooked contractors into verified businesses that owners trust, and we make sure they get paid.</Explainer>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {wins.map((w) => (
          <div key={w.title} className="rounded-xl border border-slate-200 bg-card p-4">
            <div className="flex items-center gap-2 font-bold text-navy"><w.icon className="h-5 w-5 text-gold" />{w.title}</div>
            <p className="mt-1 text-sm text-slate-600">{w.text}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-xl bg-navy p-5 text-white">
        <div className="font-bold text-gold-bright">The big pivot</div>
        <p className="mt-1 text-sm text-white/90">From side jobs and cash deals → to a verified business that wins commercial and City contracts.</p>
      </div>
      <div className="mt-6 flex justify-end">
        <Link href="/tour" className="btn-primary px-6 py-3 text-base">See how it works <ArrowRight className="h-4 w-4" /></Link>
      </div>
    </div>
  );
}
