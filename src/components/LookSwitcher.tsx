"use client";

import { useState, useTransition } from "react";
import { Palette, Type } from "lucide-react";
import { FORMATS, SCHEMES } from "@/lib/looks";
import { setSiteDefaultLook } from "@/app/actions";

// Two buttons: cycle color schemes and reading formats. Your choice is remembered in this browser;
// Derrick can make it the default for every visitor.
export function LookSwitcher({ scheme, format, siteScheme, siteFormat, canSetDefault }: { scheme: string; format: string; siteScheme: string; siteFormat: string; canSetDefault: boolean }) {
  const [s, setS] = useState(Math.max(0, SCHEMES.findIndex((x) => x.key === scheme)));
  const [f, setF] = useState(Math.max(0, FORMATS.findIndex((x) => x.key === format)));
  const [saved, setSaved] = useState("");
  const [, start] = useTransition();
  const apply = (name: "scheme" | "format", key: string) => {
    document.documentElement.dataset[name] = key;
    document.cookie = `bp_${name}=${key}; path=/; max-age=31536000; samesite=lax`;
  };
  const isDefault = SCHEMES[s].key === siteScheme && FORMATS[f].key === siteFormat;
  return (
    <div className="fixed bottom-16 left-5 z-40 flex flex-col items-start gap-1.5">
      <button onClick={() => { const n = (s + 1) % SCHEMES.length; setS(n); apply("scheme", SCHEMES[n].key); setSaved(""); }} aria-label="Next color scheme"
        className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-lg hover:bg-card">
        <Palette className="h-4 w-4 text-brand" />
        <span className="flex gap-0.5">{[SCHEMES[s].navy, SCHEMES[s].brand, SCHEMES[s].goldBright].map((c) => <span key={c} className="h-3 w-3 rounded-full border border-white" style={{ background: c }} />)}</span>
        {SCHEMES[s].name} <span className="text-slate-400">{s + 1}/{SCHEMES.length}</span>
      </button>
      <button onClick={() => { const n = (f + 1) % FORMATS.length; setF(n); apply("format", FORMATS[n].key); setSaved(""); }} aria-label="Next layout format"
        className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-lg hover:bg-card">
        <Type className="h-4 w-4 text-brand" /> Layout: {FORMATS[f].name}
      </button>
      {canSetDefault && (
        <button disabled={isDefault} onClick={() => start(async () => { const r = await setSiteDefaultLook(SCHEMES[s].key, FORMATS[f].key); setSaved(r.ok ? "Saved as the default for everyone ✓" : r.error ?? "Failed"); })}
          className="rounded-full bg-navy px-3 py-1 text-[11px] font-semibold text-white shadow disabled:opacity-50">
          {saved || (isDefault ? "This is the site default" : "Make this the default for everyone")}
        </button>
      )}
    </div>
  );
}
