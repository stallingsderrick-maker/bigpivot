"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { ClipboardCopy, GitPullRequest, Loader2, MessageSquareText, Mic, MicOff, X } from "lucide-react";
import { addComment, commentToChangeRequest, listComments, setCommentStatus } from "@/app/actions";
import { useDictation } from "@/components/voice/useVoice";

type Comment = { id: string; author: string; pagePath: string; pageTitle: string; body: string; status: string; changeRequestId: string | null; createdAt: Date | string };
const STATUS = ["OPEN", "PLANNED", "DONE", "DISMISSED"] as const;

// Small "Comments" button on every page for the admins: capture ideas and fixes right where you see them.
export function CommentsButton({ canMakeRequests }: { canMakeRequests: boolean }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"page" | "all">("page");
  const [items, setItems] = useState<Comment[]>([]);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, start] = useTransition();
  const pathname = usePathname();
  const dictation = useDictation({ onInterim: (t) => setText(t), onFinal: (t) => setText(t) });

  const load = useCallback(async () => { setItems(await listComments()); }, []);
  useEffect(() => { let live = true; listComments().then((r) => live && setItems(r)).catch(() => {}); return () => { live = false; }; }, []);

  const here = items.filter((c) => c.pagePath === pathname && (c.status === "OPEN" || c.status === "PLANNED"));
  const shown = tab === "page" ? items.filter((c) => c.pagePath === pathname) : items.filter((c) => c.status !== "DISMISSED");

  return (
    <>
      <button onClick={() => { setOpen((o) => !o); void load(); }} aria-label="Page comments"
        className="fixed bottom-5 left-5 z-40 flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-navy shadow-lg hover:bg-card">
        <MessageSquareText className="h-4 w-4 text-gold" /> Comments{here.length > 0 && <span className="rounded-full bg-gold-bright px-1.5 text-xs text-slate-900">{here.length}</span>}
      </button>
      {open && (
        <div className="fixed bottom-20 left-3 z-50 flex max-h-[min(640px,calc(100vh-7rem))] w-[min(420px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-navy px-4 py-2.5 text-white">
            <div><div className="text-sm font-bold">Page comments</div><div className="text-[10px] text-blue-200">{pathname} · saved for review</div></div>
            <button onClick={() => setOpen(false)} aria-label="Close comments" className="rounded-md bg-white/10 p-1.5 hover:bg-white/20"><X className="h-4 w-4" /></button>
          </div>
          <form className="space-y-2 border-b border-slate-200 p-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await addComment({ pagePath: pathname, pageTitle: document.querySelector("main h1")?.textContent ?? document.title, body: text }); if (r.ok) { setText(""); setMsg("Saved."); await load(); } else setMsg(r.error ?? "Failed"); setTimeout(() => setMsg(""), 3000); }); }}>
            <textarea className="input text-sm" rows={3} placeholder={dictation.listening ? "Listening…" : "What should change on this page? What's working, what's confusing?"} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => (dictation.listening ? dictation.stop() : dictation.start())} disabled={!dictation.supported} className={`btn-secondary px-3 py-1.5 text-xs ${dictation.listening ? "text-red-600" : ""}`} title={dictation.supported ? "Dictate" : "Voice needs Chrome or Edge"}>
                {dictation.listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />} {dictation.listening ? "Stop" : "Dictate"}
              </button>
              <button disabled={busy || !text.trim()} className="btn-primary flex-1 py-1.5 text-xs">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save comment"}</button>
              {msg && <span className="text-xs text-emerald-700">{msg}</span>}
            </div>
          </form>
          {canMakeRequests && (
            <button type="button" onClick={async () => {
              const open = items.filter((c) => c.status === "OPEN" || c.status === "PLANNED");
              const text = `My Big Pivot comments (${open.length}):\n\n` + open.map((c, i) => `${i + 1}. Page ${c.pagePath}${c.pageTitle ? ` (${c.pageTitle})` : ""}:\n${c.body}`).join("\n\n");
              await navigator.clipboard.writeText(text); setMsg(`Copied ${open.length} comment${open.length === 1 ? "" : "s"} — paste them to Claude.`); setTimeout(() => setMsg(""), 4000);
            }} className="flex items-center justify-center gap-1.5 border-b border-slate-200 bg-amber-50 py-2 text-xs font-semibold text-navy hover:bg-amber-100">
              <ClipboardCopy className="h-3.5 w-3.5 text-gold" /> Copy all open comments for Claude
            </button>
          )}
          <div className="flex border-b border-slate-200 text-xs font-semibold">
            {(["page", "all"] as const).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={`flex-1 border-b-2 py-2 ${tab === k ? "border-brand text-navy" : "border-transparent text-slate-500"}`}>{k === "page" ? "This page" : "All pages"}</button>
            ))}
          </div>
          <ul className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {shown.length === 0 && <li className="text-xs text-slate-500">No comments {tab === "page" ? "on this page " : ""}yet.</li>}
            {shown.map((c) => (
              <li key={c.id} className="rounded-lg border border-slate-200 bg-card p-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span><b className="text-slate-700">{c.author}</b> · {new Date(c.createdAt).toLocaleString()}{tab === "all" && <> · <a href={c.pagePath} className="text-brand underline">{c.pagePath}</a></>}</span>
                  <select value={c.status} onChange={(e) => start(async () => { await setCommentStatus(c.id, e.target.value as (typeof STATUS)[number]); await load(); })} className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[11px]">
                    {STATUS.map((st) => <option key={st} value={st}>{st.toLowerCase()}</option>)}
                  </select>
                </div>
                <p className="mt-1 whitespace-pre-line text-slate-800">{c.body}</p>
                {canMakeRequests && !c.changeRequestId && c.status !== "DONE" && c.status !== "DISMISSED" && (
                  <button onClick={() => start(async () => { const r = await commentToChangeRequest(c.id); setMsg(r.ok ? "Change request created — confirm it in the Co-Pilot." : r.error ?? "Failed"); await load(); })} className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-brand"><GitPullRequest className="h-3.5 w-3.5" /> Make a change request</button>
                )}
                {c.changeRequestId && <div className="mt-1 text-[11px] font-semibold text-emerald-700">✓ Change request created</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
