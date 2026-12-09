"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Activity, Bot, Check, GitPullRequest, Loader2, MessageSquarePlus, Radar, Send, Sparkles, X } from "lucide-react";
import { decideChangeRequest } from "@/app/actions";
import { renderMarkdown } from "./markdown";

type Msg = { id: string; role: string; text: string };
type Change = { id: string; kind: string; title: string; spec: string; status: string; externalUrl: string | null };
type RadarItem = { severity: string; category: string; title: string; detail: string; action?: string; link?: string };
type Health = { ok: boolean; checks: { name: string; ok: boolean; detail: string }[] };
type Brief = { updated: string; competitors: { name: string; model: string; gap: string; ourEdge: string }[]; procurement: string[]; ideas: string[] };

const STARTERS = [
  "What should I check into today?",
  "Project our next 90 days if we close 40 contractors and 3 DHC jobs at $45,000",
  "Change standard escrow fee to 8%",
  "How much have we made so far?",
  "What are Thumbtack and Angi doing that we should beat?",
  "Add a testimonials section to the home page",
];

export function CopilotDrawer({ radarCount }: { radarCount: number }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "radar" | "changes" | "health">("chat");
  const [thread, setThread] = useState("main");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);
  const [mode, setMode] = useState<"claude" | "demo">("demo");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [radar, setRadar] = useState<{ items: RadarItem[]; brief: Brief; health: Health } | null>(null);
  const [toast, setToast] = useState("");
  const [, start] = useTransition();
  const pathname = usePathname();
  const router = useRouter();
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (t = thread) => {
    const r = await fetch(`/api/copilot?thread=${encodeURIComponent(t)}`);
    if (!r.ok) return;
    const j = await r.json();
    setMsgs(j.messages);
    setChanges(j.changes);
    setMode(j.mode);
  }, [thread]);

  const loadRadar = useCallback(async () => {
    const r = await fetch("/api/copilot/radar");
    if (r.ok) setRadar(await r.json());
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setErr("");
    setBusy(true);
    setMsgs((m) => [...m, { id: `tmp-${Date.now()}`, role: "user", text }]);
    setInput("");
    try {
      const r = await fetch("/api/copilot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, threadId: thread, pagePath: pathname }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Co-Pilot error");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  function decide(id: string, approve: boolean) {
    start(async () => {
      const r = await decideChangeRequest(id, approve);
      setToast(r.ok ? r.message ?? "Done" : r.error ?? "Failed");
      await load();
      router.refresh();
      setTimeout(() => setToast(""), 6000);
    });
  }

  const pending = changes.filter((c) => c.status === "PROPOSED");

  return (
    <>
      <button
        onClick={() => { const next = !open; setOpen(next); if (next) { void load(); void loadRadar(); } }}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-navy text-white shadow-2xl ring-4 ring-gold-bright/40 transition hover:scale-105"
        aria-label="Open Big Pivot Co-Pilot"
      >
        {open ? <X className="h-6 w-6" /> : <Bot className="h-7 w-7 text-gold-bright" />}
        {!open && radarCount + pending.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold">{radarCount + pending.length}</span>
        )}
      </button>

      {open && (
        <div className="fixed bottom-24 right-3 z-50 flex h-[min(720px,calc(100vh-8rem))] w-[min(460px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-navy px-4 py-3 text-white">
            <div>
              <div className="flex items-center gap-2 font-bold"><Sparkles className="h-4 w-4 text-gold-bright" /> Big Pivot Co-Pilot</div>
              <div className="text-[11px] text-blue-200">{mode === "claude" ? "Claude · sees the whole platform · remembers everything" : "Demo brain · add ANTHROPIC_API_KEY for full Claude AI"} · viewing {pathname}</div>
            </div>
            <button onClick={() => { const t = `t-${Date.now()}`; setThread(t); setMsgs([]); }} className="rounded-md bg-white/10 p-1.5 hover:bg-white/20" title="New conversation"><MessageSquarePlus className="h-4 w-4" /></button>
          </div>
          <div className="flex border-b border-slate-200 text-xs font-semibold">
            {[
              { k: "chat" as const, l: "Chat", i: Bot },
              { k: "radar" as const, l: `Radar${radar ? ` (${radar.items.length})` : ""}`, i: Radar },
              { k: "changes" as const, l: `Changes${pending.length ? ` (${pending.length})` : ""}`, i: GitPullRequest },
              { k: "health" as const, l: "Watchdog", i: Activity },
            ].map((t) => (
              <button key={t.k} onClick={() => setTab(t.k)} className={`flex flex-1 items-center justify-center gap-1 border-b-2 py-2 ${tab === t.k ? "border-brand text-navy" : "border-transparent text-slate-500"}`}>
                <t.i className="h-3.5 w-3.5" /> {t.l}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 text-sm">
            {tab === "chat" && (
              <div className="space-y-3">
                {msgs.length === 0 && (
                  <div>
                    <p className="text-slate-600">Hi Derrick — I watch the whole platform for you. Ask me anything, or try:</p>
                    <div className="mt-3 flex flex-col gap-1.5">
                      {STARTERS.map((s) => (
                        <button key={s} onClick={() => send(s)} className="rounded-lg border border-slate-200 bg-card px-3 py-2 text-left text-xs text-slate-700 hover:border-brand">{s}</button>
                      ))}
                    </div>
                  </div>
                )}
                {msgs.map((m) => (
                  <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
                    {m.role === "user" ? (
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-3 py-2 text-white">{m.text}</div>
                    ) : (
                      <div className="prose-chat max-w-full rounded-2xl rounded-bl-sm bg-card px-3 py-2 text-slate-800" dangerouslySetInnerHTML={{ __html: renderMarkdown(m.text) }} />
                    )}
                  </div>
                ))}
                {busy && <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Looking at the records…</div>}
                {pending.map((c) => <ChangeCard key={c.id} c={c} onDecide={decide} />)}
                {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{err}</p>}
                <div ref={endRef} />
              </div>
            )}

            {tab === "radar" && radar && (
              <div className="space-y-4">
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase text-slate-500">Money & Risk Radar</h4>
                  {radar.items.length === 0 && <p className="text-slate-500">All clear.</p>}
                  <ul className="space-y-2">
                    {radar.items.map((i, k) => (
                      <li key={k} className={`rounded-lg border-l-4 bg-card p-2.5 ${i.severity === "high" ? "border-red-500" : i.severity === "medium" ? "border-amber-500" : "border-blue-400"}`}>
                        <div className="text-xs font-semibold uppercase text-slate-400">{i.category}</div>
                        <div className="font-semibold text-slate-900">{i.link ? <a href={i.link} className="hover:underline">{i.title}</a> : i.title}</div>
                        <div className="text-xs text-slate-600">{i.detail}</div>
                        {i.action && <div className="mt-1 text-xs font-medium text-brand">→ {i.action}</div>}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase text-slate-500">Competitor & Procurement Radar <span className="font-normal normal-case">(curated brief · {radar.brief.updated})</span></h4>
                  <ul className="space-y-2">
                    {radar.brief.competitors.map((c) => (
                      <li key={c.name} className="rounded-lg bg-card p-2.5 text-xs"><b className="text-slate-900">{c.name}</b> — {c.model}<br /><span className="text-emerald-700">Our edge: {c.ourEdge}</span></li>
                    ))}
                  </ul>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">{radar.brief.procurement.map((p) => <li key={p}>{p}</li>)}</ul>
                </div>
              </div>
            )}

            {tab === "changes" && (
              <div className="space-y-2">
                <p className="text-xs text-slate-500">Ask in Chat for any setting or site change. Nothing changes until you approve. Code changes become GitHub issues that Claude implements as pull requests.</p>
                {changes.length === 0 && <p className="text-slate-500">No change requests yet.</p>}
                {changes.map((c) => <ChangeCard key={c.id} c={c} onDecide={decide} />)}
              </div>
            )}

            {tab === "health" && radar && (
              <div className="space-y-2">
                <div className={`rounded-lg p-3 font-semibold ${radar.health.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{radar.health.ok ? "✅ All systems normal" : "⚠️ Something needs attention — you'll get an SMS/email alert"}</div>
                {radar.health.checks.map((c) => (
                  <div key={c.name} className="flex items-start justify-between gap-3 rounded-lg bg-card p-2.5 text-xs">
                    <span className="font-semibold text-slate-900">{c.ok ? "✅" : "⚠️"} {c.name}</span>
                    <span className="text-right text-slate-600">{c.detail}</span>
                  </div>
                ))}
                <a href="/api/health" target="_blank" className="block text-xs text-brand underline">Open /api/health</a>
              </div>
            )}
          </div>

          {toast && <div className="mx-3 mb-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">{toast}</div>}
          {tab === "chat" && (
            <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex gap-2 border-t border-slate-200 p-3">
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask, plan, or request a change…" className="input" disabled={busy} />
              <button disabled={busy || !input.trim()} className="btn-primary px-3" aria-label="Send"><Send className="h-4 w-4" /></button>
            </form>
          )}
        </div>
      )}
    </>
  );
}

function ChangeCard({ c, onDecide }: { c: Change; onDecide: (id: string, approve: boolean) => void }) {
  return (
    <div className="rounded-xl border-2 border-gold-bright/60 bg-amber-50/50 p-3">
      <div className="flex items-center justify-between">
        <span className="badge-gold">{c.kind === "SETTING" ? "Setting change" : "Site / code change"}</span>
        <span className="text-[10px] font-bold uppercase text-slate-500">{c.status.replace("_", " ")}</span>
      </div>
      <div className="mt-1.5 font-semibold text-slate-900">{c.title}</div>
      <p className="mt-1 line-clamp-4 whitespace-pre-line text-xs text-slate-600">{c.spec}</p>
      {c.externalUrl && <a href={c.externalUrl} target="_blank" className="mt-1 block text-xs text-brand underline">View on GitHub</a>}
      {c.status === "PROPOSED" && (
        <div className="mt-2 flex gap-2">
          <button onClick={() => onDecide(c.id, true)} className="btn-primary flex-1 py-1.5 text-xs"><Check className="h-3.5 w-3.5" /> Approve</button>
          <button onClick={() => onDecide(c.id, false)} className="btn-secondary py-1.5 text-xs">Reject</button>
        </div>
      )}
    </div>
  );
}
