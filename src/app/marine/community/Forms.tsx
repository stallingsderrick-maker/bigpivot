"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createGroup, joinGroup, postToCommunity, replyToPost } from "../actions";
import { uploadMedia } from "../MediaUpload";

type Res = { ok: true; id?: string } | { ok: false; error: string };
function useRun() {
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const router = useRouter();
  const run = (fn: () => Promise<Res>, after?: (r: Res) => void) => start(async () => { setErr(""); const r = await fn(); if (!r.ok) setErr(r.error); else { after?.(r); router.refresh(); } });
  return { busy, err, run, router };
}

export function PostForm({ groupId, marina, scopes, kinds, memberCount, canText, mediaOn }: { groupId?: string; marina?: string; scopes: { k: string; l: string }[]; kinds: { k: string; l: string }[]; memberCount?: number; canText?: boolean; mediaOn?: boolean }) {
  const { busy, err, run } = useRun();
  const [files, setFiles] = useState<File[]>([]);
  const [upErr, setUpErr] = useState("");
  const [body, setBody] = useState("");
  const [scope, setScope] = useState(scopes[0].k);
  const [kind, setKind] = useState(kinds[0].k);
  const [textAll, setTextAll] = useState(false);
  return (
    <form className="space-y-2 rounded-2xl border border-slate-200 p-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await postToCommunity({ groupId, marina, scope, kind, body, textAll }); if (r.ok && r.id && files.length) { try { await uploadMedia(files, "POST", r.id); } catch (x) { setUpErr(x instanceof Error ? x.message : "Upload failed."); } } return r; }, () => { setBody(""); setTextAll(false); setFiles([]); }); }}>
      <textarea className="input text-sm" rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder={kind === "HELP" ? "What do you need? (e.g. dead battery on C dock — anyone have a jump pack?)" : "Write a message…"} />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select className="input w-auto py-1 text-xs" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Post type">{kinds.map((k) => <option key={k.k} value={k.k}>{k.l}</option>)}</select>
        {scopes.length > 1 && <select className="input w-auto py-1 text-xs" value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Who sees it">{scopes.map((s) => <option key={s.k} value={s.k}>{s.l}</option>)}</select>}
        {canText && memberCount ? <label className="flex items-center gap-1 text-slate-700"><input type="checkbox" checked={textAll} onChange={(e) => setTextAll(e.target.checked)} /> Also text all {memberCount} members</label> : null}
        {mediaOn && <label className="cursor-pointer rounded-full border border-slate-300 px-2.5 py-1 text-slate-700 hover:border-brand">📷 {files.length ? `${files.length} file${files.length > 1 ? "s" : ""}` : "Photos / videos"}<input type="file" accept="image/*,video/*" multiple className="sr-only" onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 6))} /></label>}
        <button disabled={busy} className="btn-primary ml-auto px-3 py-1 text-xs">Post</button>
      </div>
      {(err || upErr) && <p className="text-xs text-red-600">{err || upErr}</p>}
    </form>
  );
}

export function ReplyForm({ postId }: { postId: string }) {
  const { busy, err, run } = useRun();
  const [t, setT] = useState("");
  return (
    <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => replyToPost(postId, t), () => setT("")); }}>
      <input className="input py-1 text-xs" value={t} onChange={(e) => setT(e.target.value)} placeholder="Reply…" aria-label="Reply" />
      <button disabled={busy} className="btn-secondary px-2 py-1 text-xs">Reply</button>
      {err && <span className="text-xs text-red-600">{err}</span>}
    </form>
  );
}

export function JoinButton({ groupId, privateGroup }: { groupId: string; privateGroup: boolean }) {
  const { busy, err, run } = useRun();
  const [sent, setSent] = useState(false);
  return <span>{sent && privateGroup ? <span className="text-xs text-emerald-700">Request sent to the group admin</span> : <button disabled={busy} onClick={() => run(() => joinGroup(groupId), () => setSent(true))} className="btn-primary px-3 py-1 text-xs">{privateGroup ? "Ask to join" : "Join group"}</button>}{err && <span className="text-xs text-red-600"> {err}</span>}</span>;
}

export function NewGroupForm() {
  const { busy, err, run, router } = useRun();
  const [x, setX] = useState({ name: "", description: "", privacy: "PUBLIC" });
  return (
    <form className="space-y-2 rounded-2xl border border-slate-200 p-3" onSubmit={(e) => { e.preventDefault(); run(() => createGroup(x), (r) => r.ok && r.id && router.push(`/marine/community/${r.id}`)); }}>
      <b className="text-sm text-navy">Start a group</b>
      <input className="input text-sm" placeholder="Group name (e.g. Jefferson Beach Pontoon Crew)" value={x.name} onChange={(e) => setX({ ...x, name: e.target.value })} />
      <input className="input text-sm" placeholder="What's it for?" value={x.description} onChange={(e) => setX({ ...x, description: e.target.value })} />
      <div className="flex items-center gap-2 text-xs">
        {["PUBLIC", "PRIVATE"].map((p) => <button type="button" key={p} onClick={() => setX({ ...x, privacy: p })} aria-pressed={x.privacy === p} className={`rounded-full border px-3 py-1 ${x.privacy === p ? "border-brand bg-blue-50 font-semibold" : "border-slate-300"}`}>{p === "PUBLIC" ? "Public" : "Private (approve members)"}</button>)}
        <button disabled={busy} className="btn-primary ml-auto px-3 py-1 text-xs">Create</button>
      </div>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </form>
  );
}
