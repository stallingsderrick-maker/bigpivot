"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Navigation } from "lucide-react";
import { markArrived, shareLocation, startOnMyWay, updateEta } from "../../actions";

type Props = { jobId: string; isPro: boolean; isBoater: boolean; proName: string; etaAt: string | null; enRouteAt: string | null; arrivedAt: string | null; loc: { lat: number; lng: number; at: string } | null; now: number };
const fmt = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const WINDOW = 60 * 60_000;

export function OnMyWay(p: Props) {
  const [busy, start] = useTransition();
  const [mins, setMins] = useState(30);
  const [share, setShare] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [err, setErr] = useState("");
  const router = useRouter();
  const last = useRef(0);
  const enRoute = !!p.enRouteAt && !p.arrivedAt;
  const late = enRoute && p.etaAt ? Math.round((p.now - new Date(p.etaAt).getTime()) / 60_000) : 0;

  // Mechanic: send position at most once a minute, only while sharing (stops after 1 hour or on arrival).
  useEffect(() => {
    if (!sharing || !p.isPro || !navigator.geolocation) return;
    const started = p.enRouteAt ? new Date(p.enRouteAt).getTime() : Date.now();
    const id = navigator.geolocation.watchPosition((pos) => {
      if (Date.now() - started > WINDOW) { navigator.geolocation.clearWatch(id); return; }
      if (Date.now() - last.current < 60_000) return;
      last.current = Date.now();
      void shareLocation(p.jobId, pos.coords.latitude, pos.coords.longitude);
    }, () => {}, { enableHighAccuracy: true, maximumAge: 30_000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [sharing, p.isPro, p.jobId, p.enRouteAt]);

  // Boater: refresh the ETA card every minute while the mechanic is on the way.
  useEffect(() => {
    if (!p.isBoater || !enRoute) return;
    const t = setInterval(() => router.refresh(), 60_000);
    return () => clearInterval(t);
  }, [p.isBoater, enRoute, router]);

  if (p.isBoater) {
    if (!enRoute) return null;
    return (
      <div className={`rounded-2xl border-2 p-4 text-sm ${late > 15 ? "border-red-300 bg-red-50" : "border-emerald-300 bg-emerald-50"}`}>
        <b className="flex items-center gap-1.5 text-navy"><Navigation className="h-4 w-4" /> {p.proName} is on the way</b>
        <div className="mt-1">Arriving about <b>{p.etaAt && fmt(p.etaAt)}</b>{late > 15 && <span className="font-semibold text-red-700"> — running {late} min late; we&apos;ve asked for an update</span>}</div>
        {p.loc ? <a className="mt-2 inline-flex items-center gap-1 font-semibold text-brand hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${p.loc.lat},${p.loc.lng}`}><MapPin className="h-4 w-4" /> See where they are (updated {Math.max(0, Math.round((p.now - new Date(p.loc.at).getTime()) / 60_000))} min ago)</a> : <div className="mt-1 text-xs text-slate-600">Live location not shared.</div>}
      </div>
    );
  }
  if (!p.isPro) return null;
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) => start(async () => { setErr(""); const r = await fn(); if (!r.ok) setErr(r.error ?? "Failed"); else { after?.(); router.refresh(); } });
  return (
    <div className="space-y-2 rounded-2xl border border-slate-200 p-4">
      <b className="flex items-center gap-1.5 text-navy"><Navigation className="h-4 w-4" /> {enRoute ? `On the way — ETA ${p.etaAt && fmt(p.etaAt)}` : "On my way"}</b>
      {late > 0 && enRoute && <p className="text-xs font-semibold text-red-700">You&apos;re {late} min past your ETA — please update it.</p>}
      <div className="flex gap-2">
        <select className="input text-sm" value={mins} onChange={(e) => setMins(Number(e.target.value))} aria-label="Minutes away">{[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes away</option>)}</select>
        <button disabled={busy} onClick={() => run(() => (enRoute ? updateEta(p.jobId, mins) : startOnMyWay(p.jobId, mins)), () => { if (!enRoute && share) setSharing(true); })} className="btn-primary whitespace-nowrap text-sm">{enRoute ? "Update ETA" : "I'm on my way"}</button>
      </div>
      {!enRoute && <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Share my live location with this boater for 1 hour</label>}
      {enRoute && !sharing && <button onClick={() => setSharing(true)} className="text-xs font-semibold text-brand">Share my live location (1 hour)</button>}
      {sharing && enRoute && <p className="text-xs text-emerald-700">Sharing your location with this boater only. It stops when you arrive or after 1 hour.</p>}
      {enRoute && <button disabled={busy} onClick={() => run(() => markArrived(p.jobId), () => setSharing(false))} className="btn-gold w-full text-sm">I&apos;ve arrived</button>}
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  );
}
