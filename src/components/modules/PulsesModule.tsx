"use client";

import { useState, useTransition } from "react";
import { Zap } from "lucide-react";
import { sendPulseNow } from "@/app/actions";
import { useModule, Loading } from "./useModule";

type Data = { pulses: { key: string; label: string; schedule: string; blurb: string; recipients: number; sample: string }[]; runs: { id: string; kind: string; trigger: string; recipients: number; createdAt: string }[] };

export function PulsesModule() {
  const { data, reload } = useModule<Data>("pulses");
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  if (!data) return <Loading />;
  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-slate-500">Each pulse also runs on its own schedule. Messages go out by SMS, email and in-app.</p>
      {data.pulses.map((p) => (
        <div key={p.key} className="rounded-lg border border-slate-200 p-3">
          <div className="flex items-start justify-between gap-2">
            <div><div className="font-semibold text-slate-900">{p.label}</div><div className="text-xs text-slate-500">{p.schedule} · {p.recipients} recipient(s) right now</div></div>
            <button disabled={busy || !p.recipients} onClick={() => start(async () => { const r = await sendPulseNow(p.key); setMsg(r.ok ? `Sent "${p.label}" to ${r.recipients} contractor(s).` : r.error ?? "Failed"); await reload(); })} className="btn-gold whitespace-nowrap px-3 py-1.5 text-xs"><Zap className="h-3.5 w-3.5" /> Send Energy Pulse Now</button>
          </div>
          <p className="mt-2 rounded bg-card p-2 text-xs italic text-slate-600">{p.sample}</p>
        </div>
      ))}
      {msg && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">{msg}</p>}
      {data.runs.length > 0 && (
        <div><div className="label">Recent sends</div>
          <ul className="space-y-1 text-xs text-slate-600">{data.runs.map((r) => <li key={r.id}>{new Date(r.createdAt).toLocaleString()} · {r.kind.replace(/_/g, " ").toLowerCase()} · {r.trigger.toLowerCase()} · {r.recipients} sent</li>)}</ul>
        </div>
      )}
    </div>
  );
}
