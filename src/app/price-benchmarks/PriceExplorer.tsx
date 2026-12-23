"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import type { DpsContract, DpsPrice } from "@/lib/dpscd";

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n < 100 ? 2 : 0 });
const dl = (id: string) => `https://api2.detroitk12.org/contracts/download/${encodeURIComponent(id.split(" ")[0])}`;

export function PriceExplorer({ prices, contracts, today }: { prices: DpsPrice[]; contracts: DpsContract[]; today: string }) {
  const [tab, setTab] = useState<"prices" | "contracts">("prices");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const cats = useMemo(() => [...new Set(contracts.map((c) => c.category))].sort(), [contracts]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (s: string) => words.every((w) => s.toLowerCase().includes(w));
  const pRows = prices.filter((p) => (!cat || p.category === cat) && match(`${p.item} ${p.unit} ${p.vendor} ${p.descr}`)).slice(0, 400);
  const cRows = contracts.filter((c) => (!cat || c.category === cat) && match(`${c.vendor} ${c.descr} ${c.id}`)).sort((a, b) => b.max - a.max);
  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-slate-200 p-0.5 text-sm">
          {(["prices", "contracts"] as const).map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`rounded-md px-3 py-1.5 font-semibold ${tab === t ? "bg-navy text-white" : "text-slate-600"}`}>{t === "prices" ? `Unit prices (${prices.length})` : `Contracts (${contracts.length})`}</button>)}
        </div>
        <label className="relative flex-1 min-w-48"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-8" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: snow, per hour, roof, plow, boiler…" aria-label="Search prices" /></label>
        <select className="input w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      </div>

      {tab === "prices" ? (
        <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-card text-left text-xs uppercase text-slate-500"><tr><th className="p-2">What</th><th className="p-2">Unit</th><th className="p-2 text-right">Price(s)</th><th className="p-2">Paid to</th><th className="p-2">Contract</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {pRows.map((p, i) => (
                <tr key={`${p.contract}-${i}`} className="align-top">
                  <td className="p-2 text-slate-800">{p.item}<div className="text-[11px] text-slate-500">{p.category} · {p.descr}</div></td>
                  <td className="whitespace-nowrap p-2 text-slate-600">{p.unit === "see columns" ? "rate table" : p.unit}</td>
                  <td className="whitespace-nowrap p-2 text-right font-semibold text-navy">{p.prices.map(money).join(" · ")}</td>
                  <td className="p-2 text-slate-700">{p.vendor}</td>
                  <td className="whitespace-nowrap p-2"><a href={dl(p.contract)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">{p.contract} <ExternalLink className="h-3 w-3" /></a><div className={`text-[11px] ${(p.expire ?? "") < today ? "font-semibold text-amber-700" : "text-slate-500"}`}>{(p.expire ?? "") < today ? `ended ${p.expire}` : `to ${p.expire}`}</div></td>
                </tr>
              ))}
              {pRows.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-slate-500">No price lines match. Try a broader word, or check the Contracts tab.</td></tr>}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-card text-left text-xs uppercase text-slate-500"><tr><th className="p-2">Contract</th><th className="p-2">Vendor</th><th className="p-2">What it covers</th><th className="p-2 text-right">Max amount</th><th className="p-2">Term</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {cRows.map((c) => (
                <tr key={c.id}>
                  <td className="whitespace-nowrap p-2"><a href={dl(c.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">{c.id} <ExternalLink className="h-3 w-3" /></a></td>
                  <td className="p-2 text-slate-800">{c.vendor}</td>
                  <td className="p-2 text-slate-700">{c.descr}<div className="text-[11px] text-slate-500">{c.category}</div></td>
                  <td className="whitespace-nowrap p-2 text-right font-semibold text-navy">{money(c.max)}</td>
                  <td className={`whitespace-nowrap p-2 text-xs ${(c.expire ?? "") < today ? "text-amber-700" : "text-slate-600"}`}>{c.begin} → {c.expire}{(c.expire ?? "") < today && " (ended)"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-[11px] text-slate-500">Price lines are read automatically from contract documents — check the original contract before relying on a number.</p>
    </div>
  );
}
