"use client";

import { useState } from "react";
import { Calculator } from "lucide-react";

// Based on the City's published schedule (fine + $30 admin fee; 10% of the fine off before the hearing, +10% after).
const FINES = [25, 50, 100, 125, 200, 250, 300, 350, 400, 500, 600, 700, 750, 1000, 1200, 1500, 2500, 3000, 3500, 5000, 10000];
const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export function TicketCalculator() {
  const [fine, setFine] = useState(250);
  const rows = [
    { l: "Paid before the hearing date", v: fine * 0.9 + 30, note: "saves 10% of the fine" },
    { l: "Paid on the hearing date", v: fine + 30, note: "" },
    { l: "Paid after the hearing date", v: fine * 1.1 + 30, note: "10% more" },
  ];
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="flex items-center gap-2 font-bold text-navy"><Calculator className="h-5 w-5 text-brand" /> What will the ticket cost?</h2>
      <label className="label mt-3" htmlFor="fine">Fine amount on your ticket</label>
      <select id="fine" className="input" value={fine} onChange={(e) => setFine(Number(e.target.value))}>
        {FINES.map((f) => <option key={f} value={f}>{money(f)}</option>)}
      </select>
      <table className="mt-3 w-full text-sm">
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => <tr key={r.l}><td className="py-2 text-slate-700">{r.l}{r.note && <span className="block text-xs text-slate-500">{r.note}</span>}</td><td className="py-2 text-right font-bold text-navy">{money(r.v)}</td></tr>)}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">Includes the $30 administrative fee. Based on the City&apos;s published fee schedule — the date the City receives payment decides which amount applies. Always confirm on your ticket.</p>
    </section>
  );
}
