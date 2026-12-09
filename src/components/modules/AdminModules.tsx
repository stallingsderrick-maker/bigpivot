"use client";

import { useState, useTransition } from "react";
import { updateSettingDirect } from "@/app/actions";
import { useModule, Loading } from "./useModule";

type Audit = { log: { id: string; actor: string; action: string; detailJson: string; createdAt: string }[]; dispatch: { id: string; audience: string; channel: string; title: string; deliveryStatus: string; createdAt: string }[] };
export function AuditModule() {
  const { data } = useModule<Audit>("audit");
  if (!data) return <Loading />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div><div className="label">Audit log</div>
        <ul className="max-h-96 divide-y divide-slate-200 overflow-y-auto text-xs">
          {data.log.map((a) => <li key={a.id} className="py-1.5"><span className="font-mono font-semibold text-navy">{a.action}</span> · {a.actor} <span className="text-slate-400">{new Date(a.createdAt).toLocaleString()}</span>{a.detailJson !== "{}" && <div className="text-slate-500">{a.detailJson.slice(0, 120)}</div>}</li>)}
        </ul>
      </div>
      <div><div className="label">Email / SMS / in-app dispatch (email & SMS simulated)</div>
        <ul className="max-h-96 divide-y divide-slate-200 overflow-y-auto text-xs">
          {data.dispatch.map((n) => <li key={n.id} className="py-1.5"><span className="badge-blue mr-1">{n.channel}</span>{n.title} <span className="text-slate-400">→ {n.audience.toLowerCase()}</span></li>)}
        </ul>
      </div>
    </div>
  );
}

type Pricing = { settings: { key: string; label: string; value: number; min: number; max: number }[] };
export function PricingModule() {
  const { data, reload } = useModule<Pricing>("pricing");
  const [vals, setVals] = useState<Record<string, number>>({});
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  if (!data) return <Loading />;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {data.settings.map((x) => {
        const v = vals[x.key] ?? x.value;
        return (
          <div key={x.key} className="rounded-lg border border-slate-200 p-2.5">
            <label className="label">{x.label}</label>
            <div className="flex gap-2">
              <input type="number" className="input py-1" min={x.min} max={x.max} value={v} onChange={(e) => setVals({ ...vals, [x.key]: Number(e.target.value) })} />
              <button disabled={busy || v === x.value} onClick={() => start(async () => { const r = await updateSettingDirect(x.key, v); setMsg(r.ok ? `Saved ${x.label}.` : r.error ?? "Failed"); await reload(); })} className="btn-primary px-3 py-1 text-xs">Save</button>
            </div>
          </div>
        );
      })}
      {msg && <p className="text-xs text-emerald-700 sm:col-span-2">{msg}</p>}
    </div>
  );
}
