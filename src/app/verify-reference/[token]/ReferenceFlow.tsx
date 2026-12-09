"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Building2, CheckCircle2, Gift, ShieldCheck, Star } from "lucide-react";
import { claimBuyerAccount, verifyReference } from "@/app/actions";

type Props = {
  token: string;
  reference: { contactName: string; companyName: string; projectSummary: string; verified: boolean; claimedBuyer: boolean };
  contractor: { name: string; legalName: string; trade: string; badges: string[] };
};

const QUESTIONS = ["Work completed on schedule", "Work met quality standards", "Insurance & paperwork were in order", "Would hire again"];

export function ReferenceFlow({ token, reference, contractor }: Props) {
  const [stage, setStage] = useState<"verify" | "invite" | "claimed">(reference.claimedBuyer ? "claimed" : reference.verified ? "invite" : "verify");
  const [rating, setRating] = useState(5);
  const [answers, setAnswers] = useState<boolean[]>(QUESTIONS.map(() => true));
  const [comment, setComment] = useState("");
  const [org, setOrg] = useState(reference.companyName);
  const [pending, start] = useTransition();
  const first = reference.contactName.split(" ")[0];

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="mb-6 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500">
        <ShieldCheck className="h-4 w-4 text-gold" /> Secure reference verification · Big Pivot
      </div>

      {stage === "verify" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-extrabold text-navy">Hi {first}, can you vouch for {contractor.name}?</h1>
          <p className="mt-2 text-slate-600">
            {contractor.legalName} listed you ({reference.companyName}) as a commercial reference while applying for Big Pivot&apos;s
            &ldquo;No Jack Legs&rdquo; verification. It takes 30 seconds.
          </p>
          {reference.projectSummary && (
            <div className="mt-4 rounded-lg bg-card p-3 text-sm"><span className="font-semibold text-slate-700">Project listed:</span> {reference.projectSummary}</div>
          )}
          <div className="mt-6">
            <span className="label">Overall rating</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} stars`}>
                  <Star className={`h-9 w-9 ${i <= rating ? "fill-gold-bright text-gold-bright" : "text-slate-300"}`} />
                </button>
              ))}
            </div>
          </div>
          <div className="mt-5 space-y-2">
            {QUESTIONS.map((q, i) => (
              <div key={q} className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-2.5 text-sm">
                <span>{q}</span>
                <div className="flex gap-1">
                  {["Yes", "No"].map((v) => {
                    const on = answers[i] === (v === "Yes");
                    return (
                      <button key={v} type="button" onClick={() => setAnswers((a) => a.map((x, j) => (j === i ? v === "Yes" : x)))}
                        className={`rounded-md px-3 py-1 text-xs font-semibold ${on ? (v === "Yes" ? "bg-emerald-600 text-white" : "bg-red-600 text-white") : "bg-slate-100 text-slate-600"}`}>
                        {v}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5">
            <label className="label">Comment (optional, shown on their profile)</label>
            <textarea className="input" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What stood out working with them?" />
          </div>
          <button disabled={pending} onClick={() => start(async () => { await verifyReference(token, rating, comment); setStage("invite"); })} className="btn-primary mt-6 w-full py-3 text-base">
            <BadgeCheck className="h-5 w-5" /> {pending ? "Confirming…" : "Confirm Past Performance"}
          </button>
        </div>
      )}

      {stage === "invite" && (
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <span><b>Thank you, {first}.</b> Your reference for {contractor.name} is verified and will appear on their profile.</span>
          </div>
          <div className="rounded-2xl border-2 border-brand bg-white p-8 shadow-lg">
            <span className="badge-gold"><Gift className="h-3.5 w-3.5" /> Free for {reference.companyName}</span>
            <h2 className="mt-3 text-2xl font-extrabold text-navy">Got a project coming up? Hire pre-vetted Detroit trades.</h2>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              {["Every contractor is LLC/Corp, LARA-licensed and carries $1M+ GL", "Post scopes free — receive verified quotes in days", "Escrow protection with a 7-day inspection hold before payout"].map((x) => (
                <li key={x} className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-brand" /> {x}</li>
              ))}
            </ul>
            <div className="mt-5">
              <label className="label">Organization</label>
              <input className="input" value={org} onChange={(e) => setOrg(e.target.value)} />
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button disabled={pending} onClick={() => start(async () => { await claimBuyerAccount(token, org); setStage("claimed"); })} className="btn-primary py-3">
                <Building2 className="h-4 w-4" /> Claim Free Buyer Account
              </button>
              <Link href="/buyer/jobs/new" className="btn-gold py-3">Post a Scope Now <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      )}

      {stage === "claimed" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
          <h2 className="mt-3 text-2xl font-extrabold text-navy">Welcome to Big Pivot, {first}!</h2>
          <p className="mt-2 text-slate-600">Your free buyer account for {org} is ready.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/buyer/jobs/new" className="btn-primary">Post Your First Scope</Link>
            <Link href="/contractors" className="btn-secondary">Browse Verified Contractors</Link>
          </div>
          <p className="mt-6 text-sm text-slate-600">Run a trade business too? <Link href={`/contractor/onboarding?ref=${token}`} className="font-semibold text-brand underline">Get verified and start bidding</Link> — {contractor.name} earns a free month for referring you.</p>
        </div>
      )}
    </div>
  );
}
