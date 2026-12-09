"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircleHeart } from "lucide-react";
import { submitVisitorFeedback } from "@/app/actions";

// "Was this page helpful?" — short, anonymous, one question at a time.
const LOOKING = ["Find a contractor", "Post a job / get quotes", "Get verified as a contractor", "Bids & opportunities", "Pricing or fees", "Blight ticket help", "Something else"];
const EASE = ["Very difficult", "Difficult", "Neutral", "Easy", "Very easy"];
const USEFUL = ["Not useful", "Somewhat useful", "Neutral", "Useful", "Very useful"];

export function VisitorFeedback({ preview }: { preview: boolean }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || pathname.startsWith("/login")) return null;
  // key = page, so the questions reset when the visitor moves to another page
  return <FeedbackCard key={pathname} pathname={pathname} preview={preview} />;
}

function FeedbackCard({ pathname, preview }: { pathname: string; preview: boolean }) {
  const [step, setStep] = useState(0);
  const [a, setA] = useState<{ found?: string; ease?: number; useful?: number; lookingFor?: string; comment?: string }>({});
  const [done, setDone] = useState(false);

  const finish = async (final: typeof a) => {
    setDone(true);
    await submitVisitorFeedback({ pagePath: pathname, found: final.found ?? "PARTIAL", ease: final.ease, useful: final.useful, lookingFor: final.lookingFor, comment: final.comment });
  };
  const opt = (label: string, onClick: () => void) => (
    <button key={label} onClick={onClick} className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:border-brand hover:text-brand">{label}</button>
  );

  return (
    <section className="mx-auto mt-16 max-w-3xl px-4" aria-label="Page feedback">
      <div className="rounded-2xl border border-slate-200 bg-card p-5">
        <div className="flex items-center gap-2 font-bold text-navy"><MessageCircleHeart className="h-5 w-5 text-gold" /> Help us improve this page {preview && <span className="text-xs font-normal text-amber-700">(preview — hidden from visitors)</span>}</div>
        <p className="text-xs text-slate-500">Anonymous — takes 10 seconds.</p>
        {done ? (
          <p className="mt-3 text-sm font-medium text-emerald-700">Thank you! Your answer helps us make Big Pivot easier to use.</p>
        ) : (
          <div className="mt-3">
            {step === 0 && (<><div className="mb-2 text-sm font-semibold text-slate-800">Did you find what you were looking for?</div><div className="flex flex-wrap gap-2">{[["Yes", "YES"], ["Partially", "PARTIAL"], ["No", "NO"]].map(([l, v]) => opt(l, () => { setA({ found: v }); setStep(1); }))}</div></>)}
            {step === 1 && (<><div className="mb-2 text-sm font-semibold text-slate-800">How easy was it to find?</div><div className="flex flex-wrap gap-2">{EASE.map((l, i) => opt(l, () => { setA({ ...a, ease: i + 1 }); setStep(2); }))}</div></>)}
            {step === 2 && (<><div className="mb-2 text-sm font-semibold text-slate-800">How useful was this page?</div><div className="flex flex-wrap gap-2">{USEFUL.map((l, i) => opt(l, () => { setA({ ...a, useful: i + 1 }); setStep(3); }))}</div></>)}
            {step === 3 && (
              <form onSubmit={(e) => { e.preventDefault(); void finish(a); }} className="space-y-2">
                <div className="text-sm font-semibold text-slate-800">What were you looking for? (optional)</div>
                <select className="input" value={a.lookingFor ?? ""} onChange={(e) => setA({ ...a, lookingFor: e.target.value })}>
                  <option value="">— Choose one —</option>
                  {LOOKING.map((l) => <option key={l}>{l}</option>)}
                </select>
                <textarea className="input" rows={2} maxLength={1000} placeholder="Anything we should change? (optional)" value={a.comment ?? ""} onChange={(e) => setA({ ...a, comment: e.target.value })} />
                <button className="btn-primary px-4 py-1.5 text-sm">Send</button>
              </form>
            )}
            {step > 0 && step < 3 && <button onClick={() => void finish(a)} className="mt-2 text-xs text-slate-500 underline">Skip the rest &amp; send</button>}
          </div>
        )}
      </div>
    </section>
  );
}
