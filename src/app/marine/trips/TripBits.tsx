"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createTrip, joinTrip, tripCheckIn } from "../actions";

type Res = { ok: true; id?: string } | { ok: false; error: string };
function useRun() {
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const router = useRouter();
  return { busy, err, router, run: (fn: () => Promise<Res>, after?: (r: Res) => void) => start(async () => { setErr(""); const r = await fn(); if (!r.ok) setErr(r.error); else { after?.(r); router.refresh(); } }) };
}

export function NewTripForm({ groups, boat }: { groups: { id: string; name: string }[]; boat: string }) {
  const { busy, err, run, router } = useRun();
  const [x, setX] = useState({ name: "", date: "", time: "12:00", returnTime: "20:00", stops: "", groupId: groups[0]?.id ?? "", boat });
  return (
    <form className="space-y-2 rounded-2xl border border-slate-200 p-3" onSubmit={(e) => { e.preventDefault(); run(() => createTrip(x), (r) => r.ok && r.id && router.push(`/marine/trips/${r.id}`)); }}>
      <b className="text-sm text-navy">Plan a trip</b>
      <input required className="input text-sm" placeholder="Trip name" value={x.name} onChange={(e) => setX({ ...x, name: e.target.value })} />
      <input required type="date" className="input text-sm" value={x.date} onChange={(e) => setX({ ...x, date: e.target.value })} aria-label="Date" />
      <div className="grid grid-cols-2 gap-2"><label className="text-[11px] text-slate-500">Leave<input type="time" className="input text-sm" value={x.time} onChange={(e) => setX({ ...x, time: e.target.value })} /></label><label className="text-[11px] text-slate-500">Back by<input type="time" className="input text-sm" value={x.returnTime} onChange={(e) => setX({ ...x, returnTime: e.target.value })} /></label></div>
      <input className="input text-sm" placeholder="Stops, comma separated" value={x.stops} onChange={(e) => setX({ ...x, stops: e.target.value })} />
      <select className="input text-sm" value={x.groupId} onChange={(e) => setX({ ...x, groupId: e.target.value })} aria-label="Group"><option value="">No group (just me + invites)</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      <button disabled={busy} className="btn-primary w-full text-sm">Create trip</button>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </form>
  );
}

export function TripActions({ tripId, joined, status, boat }: { tripId: string; joined: boolean; status?: string; boat: string }) {
  const { busy, err, run } = useRun();
  const [b, setB] = useState(boat);
  if (!joined) return (
    <div className="flex gap-2"><input className="input text-sm" value={b} onChange={(e) => setB(e.target.value)} aria-label="My boat" /><button disabled={busy} onClick={() => run(() => joinTrip(tripId, b))} className="btn-primary whitespace-nowrap text-sm">I&apos;m in</button>{err && <span className="text-xs text-red-600">{err}</span>}</div>
  );
  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold text-navy">Check in</div>
      <div className="grid grid-cols-3 gap-2">{[["OUT", "Left the dock"], ["ARRIVED", "Arrived"], ["HOME", "Home safe"]].map(([s, l]) => <button key={s} disabled={busy} onClick={() => run(() => tripCheckIn(tripId, s))} aria-pressed={status === s} className={`rounded-xl border-2 px-2 py-2 text-xs font-semibold ${status === s ? "border-brand bg-blue-50 text-navy" : "border-slate-200"}`}>{l}</button>)}</div>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  );
}
