"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";

export async function uploadMedia(files: File[], targetType: string, targetId: string, caption = "") {
  for (const file of files.slice(0, 6)) {
    const fd = new FormData();
    fd.append("file", file); fd.append("targetType", targetType); fd.append("targetId", targetId); fd.append("caption", caption);
    const r = await fetch("/api/marine/upload", { method: "POST", body: fd });
    if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error ?? "Upload failed.");
  }
}

export function MediaUpload({ targetType, targetId }: { targetType: string; targetId: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const router = useRouter();
  return (
    <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-brand">
      <Camera className="h-3.5 w-3.5" /> {busy ? "Uploading…" : "Add photos / videos"}
      <input type="file" accept="image/*,video/*" multiple className="sr-only" disabled={busy} onChange={async (e) => {
        const files = Array.from(e.target.files ?? []); e.target.value = "";
        if (!files.length) return;
        setBusy(true); setErr("");
        try { await uploadMedia(files, targetType, targetId); router.refresh(); } catch (x) { setErr(x instanceof Error ? x.message : "Upload failed."); }
        setBusy(false);
      }} />
      {err && <span className="text-red-600">{err}</span>}
    </label>
  );
}
