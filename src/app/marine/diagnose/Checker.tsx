"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { SYMPTOMS, rankCauses, range } from "@/lib/marine/data";

export function Checker() {
  const [key, setKey] = useState("");
  const [yes, setYes] = useState<string[]>([]);
  const [answered, setAnswered] = useState<string[]>([]);
  const s = SYMPTOMS.find((x) => x.key === key);
  const done = s && answered.length >= s.questions.length;
  const answer = (id: string, v: boolean) => { setAnswered((a) => [...a.filter((x) => x !== id), id]); setYes((y) => (v ? [...y.filter((x) => x !== id), id] : y.filter((x) => x !== id))); };
  if (!s) return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      {SYMPTOMS.map((x) => <button key={x.key} onClick={() => { setKey(x.key); setYes([]); setAnswered([]); }} className="rounded-xl border-2 border-slate-200 bg-white p-3 text-left font-semibold text-slate-800 hover:border-brand">{x.label}</button>)}
    </div>
  );
  const ranked = rankCauses(s, yes);
  return (
    <div className="mt-4 space-y-4">
      <button onClick={() => setKey("")} className="text-sm text-brand hover:underline">← Pick a different problem</button>
      <h2 className="text-lg font-bold text-navy">{s.label}</h2>
      {s.safety && <p className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertTriangle className="h-5 w-5 shrink-0" />{s.safety}</p>}
      <div className="space-y-2">
        {s.questions.map((q) => (
          <div key={q.id} className="rounded-xl bg-card p-3">
            <div className="text-sm font-semibold text-slate-800">{q.q}</div>
            <div className="mt-2 flex gap-2">{[true, false].map((v) => { const on = answered.includes(q.id) && yes.includes(q.id) === v; return <button key={String(v)} onClick={() => answer(q.id, v)} aria-pressed={on} className={`rounded-full border px-4 py-1 text-sm ${on ? "border-brand bg-blue-50 font-semibold text-navy" : "border-slate-300 bg-white text-slate-700"}`}>{v ? "Yes" : "No / not sure"}</button>; })}</div>
          </div>
        ))}
      </div>
      {done && (
        <div className="rounded-2xl border-2 border-brand p-4">
          <h3 className="font-bold text-navy">Most likely causes</h3>
          <ol className="mt-2 space-y-3">
            {ranked.map((c, i) => (
              <li key={c.name} className={i === 0 ? "" : "opacity-90"}>
                <div className="flex flex-wrap items-baseline justify-between gap-2"><b className="text-slate-900">{i + 1}. {c.name}</b><span className="text-sm text-slate-600">Typical fix: <b>{range(c.cost)}</b></span></div>
                <p className="text-sm text-slate-700"><span className="font-semibold">Check yourself:</span> {c.diy}</p>
              </li>
            ))}
          </ol>
          <Link href={`/marine/book?symptom=${s.key}&yes=${yes.join(",")}`} className="btn-primary mt-4">Book a diagnostic with these answers</Link>
          <p className="mt-1 text-xs text-slate-500">Typical costs are starting estimates for Michigan, not quotes.</p>
        </div>
      )}
    </div>
  );
}
