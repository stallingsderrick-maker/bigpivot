"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Lightbulb, Sparkles, X } from "lucide-react";

// Easy Mode: friendly 💡 explainers across the site. Remembered in a cookie (bp_easy = on/off).
type Ctx = { on: boolean; set: (v: boolean) => void };
const EasyCtx = createContext<Ctx>({ on: false, set: () => {} });
const save = (v: boolean) => { document.cookie = `bp_easy=${v ? "on" : "off"}; path=/; max-age=31536000; samesite=lax`; };

export function EasyModeProvider({ initial, children }: { initial: boolean; children: ReactNode }) {
  const [on, setOn] = useState(initial);
  return <EasyCtx.Provider value={{ on, set: (v) => { setOn(v); save(v); } }}>{children}</EasyCtx.Provider>;
}

export const useEasyMode = () => useContext(EasyCtx);

export function EasyToggle() {
  const { on, set } = useEasyMode();
  return (
    <button onClick={() => set(!on)} title="Easy Mode shows friendly tips that explain each page" aria-pressed={on}
      className={`hidden items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold sm:flex ${on ? "border-gold bg-amber-50 text-gold" : "border-slate-300 text-slate-500"}`}>
      <Lightbulb className="h-3.5 w-3.5" /> Easy Mode {on ? "on" : "off"}
    </button>
  );
}

// Shown once to visitors who haven't chosen yet.
export function EasyPrompt({ undecided }: { undecided: boolean }) {
  const { set } = useEasyMode();
  const [show, setShow] = useState(undecided);
  if (!show) return null;
  return (
    <div className="border-b border-gold/30 bg-amber-50">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
        <span className="flex items-center gap-2 text-slate-800"><Sparkles className="h-4 w-4 text-gold" /> <b>New here?</b> Turn on Easy Mode and we&apos;ll explain everything in plain words as you go.</span>
        <span className="flex gap-2">
          <button onClick={() => { set(true); setShow(false); }} className="btn-gold px-3 py-1 text-xs">Yes, Easy Mode please</button>
          <button onClick={() => { set(false); setShow(false); }} className="btn-secondary px-3 py-1 text-xs">No thanks</button>
        </span>
      </div>
    </div>
  );
}

// A friendly tip box. Only visible in Easy Mode.
export function Explainer({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  const { on } = useEasyMode();
  const [hidden, setHidden] = useState(false);
  if (!on || hidden) return null;
  return (
    <aside className={`relative my-4 flex gap-3 rounded-xl border border-gold/40 bg-amber-50 p-4 text-sm text-slate-800 ${className}`}>
      <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
      <div className="pr-6"><div className="font-bold text-navy">{title}</div><div className="mt-0.5 leading-relaxed">{children}</div></div>
      <button onClick={() => setHidden(true)} aria-label="Hide tip" className="absolute right-2 top-2 rounded p-1 text-slate-400 hover:text-slate-700"><X className="h-4 w-4" /></button>
    </aside>
  );
}
