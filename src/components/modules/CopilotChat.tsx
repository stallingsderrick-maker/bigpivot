"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, GitPullRequest, Headphones, Loader2, MessageSquarePlus, Mic, MicOff, Send, Volume2, VolumeX, Wand2 } from "lucide-react";
import { speakable, useDictation, useSpeaker } from "@/components/voice/useVoice";
import { decideChangeRequest } from "@/app/actions";
import { renderMarkdown } from "./markdown";

type Msg = { id: string; role: string; text: string };
type Change = { id: string; kind: string; title: string; spec: string; status: string; externalUrl: string | null; payloadJson: string };

const STARTERS = [
  "What should I check into today?",
  "Project our next 90 days if we close 40 contractors and 3 DHC jobs at $45,000",
  "Approve Hamtramck Heating & Air",
  "Change standard escrow fee to 8%",
  "Send the Monday bid drop pulse now",
  "Request a change: add a testimonials section to the home page",
];

// Context-aware: every message carries the current route, query filters, page heading and title.
function pageContext(pathname: string, params: URLSearchParams) {
  const h1 = typeof document !== "undefined" ? document.querySelector("main h1")?.textContent ?? "" : "";
  const activeTab = typeof document !== "undefined" ? document.querySelector("[data-active-tab]")?.getAttribute("data-active-tab") ?? "" : "";
  // A short snapshot of what's on screen, so "change this section" makes sense to the Co-Pilot
  const visible = typeof document !== "undefined" ? (document.querySelector("main")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 1500) : "";
  return { path: pathname, filters: Object.fromEntries(params.entries()), heading: h1, title: typeof document !== "undefined" ? document.title : "", activeTab, visible };
}

export function CopilotChat({ compact = false, onBadge }: { compact?: boolean; onBadge?: (n: number) => void }) {
  const [thread, setThread] = useState("main");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);
  const [mode, setMode] = useState<"claude" | "demo">("demo");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [toast, setToast] = useState("");
  const [, start] = useTransition();
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const endRef = useRef<HTMLDivElement>(null);
  const [convo, setConvo] = useState(false); // hands-free conversation mode
  const [voiceOut, setVoiceOut] = useState(false); // speak replies
  const convoRef = useRef(false);
  useEffect(() => { convoRef.current = convo; }, [convo]);
  const speaker = useSpeaker();
  const sendRef = useRef<(t: string) => Promise<void>>(async () => {});
  const dictation = useDictation({
    onInterim: (t) => setInput(t),
    onFinal: (t) => {
      if (/^(stop|stop listening|end conversation|goodbye|that's all)\.?$/i.test(t.trim())) { setConvo(false); setInput(""); speaker.speak("Okay, I'll stop listening."); return; }
      void sendRef.current(t);
    },
  });

  const load = useCallback(async (t: string) => {
    const r = await fetch(`/api/copilot?thread=${encodeURIComponent(t)}`, { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    setMsgs(j.messages);
    setChanges(j.changes);
    setMode(j.mode);
    onBadge?.(j.changes.filter((c: Change) => c.status === "PROPOSED").length);
  }, [onBadge]);

  useEffect(() => {
    let live = true;
    fetch(`/api/copilot?thread=main`, { cache: "no-store" }).then(async (r) => {
      if (!r.ok || !live) return;
      const j = await r.json();
      setMsgs(j.messages); setChanges(j.changes); setMode(j.mode);
    });
    return () => { live = false; };
  }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setErr(""); setBusy(true);
    setMsgs((m) => [...m, { id: `tmp-${Date.now()}`, role: "user", text }]);
    setInput("");
    try {
      const r = await fetch("/api/copilot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, threadId: thread, context: pageContext(pathname, new URLSearchParams(params.toString())) }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Co-Pilot error");
      await load(thread);
      if (voiceOut || convoRef.current) {
        speaker.speak(speakable(j.reply ?? ""), () => { if (convoRef.current) dictation.start(); });
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { sendRef.current = send; });

  function toggleConvo() {
    if (convo) { setConvo(false); dictation.stop(); speaker.cancel(); return; }
    setConvo(true);
    setVoiceOut(true);
    speaker.speak("I'm listening. Tell me what you'd like to change or ask.", () => dictation.start());
  }

  function decide(id: string, approve: boolean) {
    start(async () => {
      const r = await decideChangeRequest(id, approve);
      setToast(r.ok ? r.message ?? "Done" : r.error ?? "Failed");
      await load(thread);
      router.refresh();
      setTimeout(() => setToast(""), 7000);
    });
  }

  const pending = changes.filter((c) => c.status === "PROPOSED");
  return (
    <div className={`flex flex-col ${compact ? "h-full" : "h-[560px] rounded-xl border border-slate-200"}`}>
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 text-[11px] text-slate-500">
        <span>{mode === "claude" ? "Claude · reads this page + live data · remembers everything" : "Demo brain · add ANTHROPIC_API_KEY for full Claude AI"} · {pathname}</span>
        <button onClick={() => { const t = `t-${Date.now()}`; setThread(t); setMsgs([]); }} className="rounded p-1 hover:bg-card" title="New conversation"><MessageSquarePlus className="h-4 w-4" /></button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm">
        {msgs.length === 0 && (
          <div>
            <p className="text-slate-600">I can see the page you&apos;re on and the live database. Ask anything, or try:</p>
            <div className="mt-3 flex flex-col gap-1.5">
              {STARTERS.map((s) => <button key={s} onClick={() => send(s)} className="rounded-lg border border-slate-200 bg-card px-3 py-2 text-left text-xs text-slate-700 hover:border-brand">{s}</button>)}
            </div>
          </div>
        )}
        {msgs.map((m) => (
          <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
            {m.role === "user"
              ? <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-3 py-2 text-white">{m.text}</div>
              : <div className="prose-chat max-w-full rounded-2xl rounded-bl-sm bg-card px-3 py-2 text-slate-800" dangerouslySetInnerHTML={{ __html: renderMarkdown(m.text) }} />}
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Reading the page and records…</div>}
        {pending.map((c) => <ChangeCard key={c.id} c={c} onDecide={decide} />)}
        {changes.filter((c) => c.status === "PR_PREVIEW").slice(0, 1).map((c) => <PrPreview key={c.id} c={c} />)}
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{err}</p>}
        <div ref={endRef} />
      </div>
      {toast && <div className="mx-3 mb-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">{toast}</div>}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200 px-3 pt-2 text-xs">
        <button type="button" onClick={toggleConvo} disabled={!dictation.supported} title={dictation.supported ? "Talk hands-free: I listen, answer out loud, then listen again" : "Voice needs Chrome or Edge"}
          className={`flex items-center gap-1 rounded-full px-3 py-1 font-semibold ${convo ? "bg-red-600 text-white" : "bg-navy text-white"} disabled:opacity-40`}>
          <Headphones className="h-3.5 w-3.5" /> {convo ? (dictation.listening ? "Listening… (tap to end)" : speaker.speaking ? "Speaking… (tap to end)" : "Conversation on") : "Conversation mode"}
        </button>
        <button type="button" onClick={() => { if (voiceOut) speaker.cancel(); setVoiceOut((v) => !v); }} className="flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-slate-600" title="Read replies out loud">
          {voiceOut ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />} {voiceOut ? "Voice on" : "Voice off"}
        </button>
        <button type="button" onClick={() => setInput((v) => (v.startsWith("Request a change:") ? v : `Request a change: ${v}`))} className="flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-slate-600" title="Describe a change to this page; it becomes a change request for your approval">
          <Wand2 className="h-3.5 w-3.5" /> Request a change
        </button>
      </div>
      {dictation.error && <p className="px-3 pt-1 text-xs text-red-600">{dictation.error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex gap-2 p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={dictation.listening ? "Listening…" : "Ask, plan, or request a change…"} className="input" disabled={busy} />
        <button type="button" onClick={() => (dictation.listening ? dictation.stop() : dictation.start())} disabled={busy || !dictation.supported}
          className={`btn-secondary px-3 ${dictation.listening ? "border-red-400 text-red-600" : ""}`} aria-label={dictation.listening ? "Stop listening" : "Speak"} title={dictation.supported ? "Speak your message" : "Voice needs Chrome or Edge"}>
          {dictation.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button disabled={busy || !input.trim()} className="btn-primary px-3" aria-label="Send"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}

const KIND_LABEL: Record<string, string> = { SETTING: "Setting change", ACTION: "Database action", CODE: "UI / feature change → GitHub PR" };

function ChangeCard({ c, onDecide }: { c: Change; onDecide: (id: string, approve: boolean) => void }) {
  return (
    <div className="rounded-xl border-2 border-gold-bright/60 bg-amber-50/50 p-3">
      <div className="flex items-center justify-between"><span className="badge-gold">{KIND_LABEL[c.kind] ?? c.kind}</span><span className="text-[10px] font-bold uppercase text-slate-500">needs your OK</span></div>
      <div className="mt-1.5 font-semibold text-slate-900">{c.title}</div>
      <p className="mt-1 line-clamp-5 whitespace-pre-line text-xs text-slate-600">{c.spec}</p>
      <div className="mt-2 flex gap-2">
        <button onClick={() => onDecide(c.id, true)} className="btn-primary flex-1 py-1.5 text-xs"><Check className="h-3.5 w-3.5" /> Confirm</button>
        <button onClick={() => onDecide(c.id, false)} className="btn-secondary py-1.5 text-xs">Cancel</button>
      </div>
    </div>
  );
}

function PrPreview({ c }: { c: Change }) {
  const slug = c.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return (
    <div className="rounded-xl border border-slate-300 bg-white p-3 font-mono text-[11px]">
      <div className="flex items-center gap-1 font-sans text-xs font-bold text-navy"><GitPullRequest className="h-4 w-4" /> Simulated pull request preview</div>
      <div className="mt-1 text-slate-600">stallingsderrick-maker/bigpivot · <span className="text-emerald-700">copilot/{slug}-{c.id.slice(-6)}</span> → main</div>
      <div className="mt-1 text-slate-900">[Co-Pilot] {c.title}</div>
      <div className="mt-1 text-slate-500">+ change-requests/{c.id}.md</div>
      <div className="mt-1 font-sans text-[11px] text-slate-500">Add a GITHUB_TOKEN to open it for real; Claude then builds it on that branch.</div>
    </div>
  );
}
