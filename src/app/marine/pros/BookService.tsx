"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { requestService } from "../actions";

export function BookService({ proId }: { proId: string }) {
  const [open, setOpen] = useState(false);
  const [x, setX] = useState({ date: "", details: "" });
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  if (!open) return <button onClick={() => setOpen(true)} className="btn-primary mt-2 px-3 py-1 text-xs">Request a quote</button>;
  return (
    <form className="mt-2 space-y-1.5 rounded-lg bg-card p-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await requestService(proId, x); if (r.ok) router.push(`/marine/jobs/${r.id}`); else setErr(r.error); }); }}>
      <input type="date" className="input py-1 text-xs" value={x.date} onChange={(e) => setX({ ...x, date: e.target.value })} aria-label="Date" />
      <input className="input py-1 text-xs" placeholder="What do you need? (e.g. photos of our raft-up, 2 hours)" value={x.details} onChange={(e) => setX({ ...x, details: e.target.value })} />
      <button disabled={busy} className="btn-primary w-full py-1 text-xs">Send request</button>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </form>
  );
}
