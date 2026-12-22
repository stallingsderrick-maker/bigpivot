"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { claimBringItem, createEvent, rsvpEvent } from "../actions";

type Res = { ok: true; id?: string } | { ok: false; error: string };
function useRun() {
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const router = useRouter();
  return { busy, err, run: (fn: () => Promise<Res>, after?: () => void) => start(async () => { setErr(""); const r = await fn(); if (!r.ok) setErr(r.error); else { after?.(); router.refresh(); } }) };
}

export function Rsvp({ eventId, mine }: { eventId: string; mine?: { status: string; bringing?: string } }) {
  const { busy, err, run } = useRun();
  const [bring, setBring] = useState(mine?.bringing ?? "");
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
      {[["GOING", "I'm in"], ["MAYBE", "Maybe"], ["NO", "Can't make it"]].map(([s, l]) => <button key={s} disabled={busy} onClick={() => run(() => rsvpEvent(eventId, s, bring))} aria-pressed={mine?.status === s} className={`rounded-full border px-3 py-1 ${mine?.status === s ? "border-brand bg-blue-50 font-semibold text-navy" : "border-slate-300"}`}>{l}</button>)}
      <input className="input w-40 py-1 text-xs" value={bring} onChange={(e) => setBring(e.target.value)} placeholder="I'll bring…" aria-label="What I'm bringing" onBlur={() => mine && bring !== (mine.bringing ?? "") && run(() => rsvpEvent(eventId, mine.status, bring))} />
      {err && <span className="text-red-600">{err}</span>}
    </div>
  );
}

export function BringList({ eventId, items, me }: { eventId: string; items: { item: string; claimedBy: string }[]; me: string }) {
  const { busy, err, run } = useRun();
  const [add, setAdd] = useState("");
  return (
    <div className="mt-2 rounded-lg bg-amber-50 p-2.5">
      <div className="text-xs font-bold text-navy">Bring list 🧊🍔🛟</div>
      <ul className="mt-1 flex flex-wrap gap-1.5">
        {items.map((i) => <li key={i.item}><button disabled={busy || (!!i.claimedBy && i.claimedBy !== me)} onClick={() => run(() => claimBringItem(eventId, i.item))} className={`rounded-full border px-2.5 py-1 text-xs ${i.claimedBy ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-dashed border-slate-400 bg-white text-slate-700 hover:border-brand"}`}>{i.claimedBy ? `✓ ${i.item} — ${i.claimedBy}` : `${i.item} — I'll bring it`}</button></li>)}
      </ul>
      <form className="mt-1.5 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); run(() => claimBringItem(eventId, add, true), () => setAdd("")); }}>
        <input className="input py-1 text-xs" value={add} onChange={(e) => setAdd(e.target.value)} placeholder="Add an item" aria-label="Add an item" />
        <button disabled={busy} className="btn-secondary px-2 py-1 text-xs">Add</button>
      </form>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  );
}

export function NewEventForm({ groups, admin, initialGroup }: { groups: { id: string; name: string }[]; admin: boolean; initialGroup?: string }) {
  const { busy, err, run } = useRun();
  const [x, setX] = useState({ title: "", date: "", time: "13:00", place: "", groupId: initialGroup ?? groups[0]?.id ?? "", description: "", items: "Ice, Grill, Floaties, Extra life jackets" });
  return (
    <form className="space-y-2 rounded-2xl border border-slate-200 p-3" onSubmit={(e) => { e.preventDefault(); run(() => createEvent(x), () => setX({ ...x, title: "", description: "" })); }}>
      <b className="text-sm text-navy">Plan an outing</b>
      <input required className="input text-sm" placeholder="What (e.g. Saturday sandbar raft-up)" value={x.title} onChange={(e) => setX({ ...x, title: e.target.value })} />
      <div className="grid grid-cols-2 gap-2"><input required type="date" className="input text-sm" value={x.date} onChange={(e) => setX({ ...x, date: e.target.value })} /><input type="time" className="input text-sm" value={x.time} onChange={(e) => setX({ ...x, time: e.target.value })} /></div>
      <input className="input text-sm" placeholder="Where" value={x.place} onChange={(e) => setX({ ...x, place: e.target.value })} />
      <select className="input text-sm" value={x.groupId} onChange={(e) => setX({ ...x, groupId: e.target.value })} aria-label="Group">{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}{admin && <option value="">Main boating calendar (everyone)</option>}</select>
      <input className="input text-sm" placeholder="Bring list, comma separated" value={x.items} onChange={(e) => setX({ ...x, items: e.target.value })} />
      <button disabled={busy} className="btn-primary w-full text-sm">Post & ask who&apos;s in</button>
      <p className="text-[11px] text-slate-500">Group members get a text asking if they&apos;re in.</p>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </form>
  );
}
