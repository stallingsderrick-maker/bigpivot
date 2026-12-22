"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { askBoatHelper } from "../actions";

type M = { role: "user" | "assistant"; text: string };

export function HelperChat() {
  const [msgs, setMsgs] = useState<M[]>([{ role: "assistant", text: "Hi! What's going on with your boat?" }]);
  const [text, setText] = useState("");
  const [busy, start] = useTransition();
  const send = (q: string) => {
    if (!q.trim()) return;
    const next = [...msgs, { role: "user" as const, text: q.trim() }];
    setMsgs(next); setText("");
    start(async () => { const r = await askBoatHelper(next.slice(1)); setMsgs((m) => [...m, { role: "assistant", text: r.text }]); });
  };
  return (
    <div className="mt-4 rounded-2xl border border-slate-200">
      <div className="max-h-[55vh] space-y-3 overflow-y-auto p-4">
        {msgs.map((m, i) => <div key={i} className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm ${m.role === "user" ? "ml-auto bg-brand text-white" : "bg-card text-slate-800"}`}>{m.text}</div>)}
        {busy && <div className="text-xs text-slate-500">Thinking…</div>}
      </div>
      <div className="flex flex-wrap gap-1 border-t border-slate-200 px-3 pt-2">{["Engine won't start", "How much is winterizing?", "Is $800 fair for a water pump?"].map((s) => <button key={s} onClick={() => send(s)} className="rounded-full bg-card px-2.5 py-1 text-xs text-slate-700 hover:bg-blue-50">{s}</button>)}</div>
      <form className="flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question…" aria-label="Question" />
        <button disabled={busy} className="btn-primary" aria-label="Send"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
