"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Explainer } from "@/components/easy/EasyMode";
import { LayoutGrid, Check } from "lucide-react";
import { saveWidgets } from "@/app/actions";

export function Dashboard({ kind, title, subtitle, defs, widgets, enabled }: {
  kind: "CONTRACTOR" | "BUYER";
  title: string;
  subtitle: string;
  defs: { key: string; label: string; wide?: boolean }[];
  widgets: Record<string, ReactNode>;
  enabled: string[];
}) {
  const [on, setOn] = useState<string[]>(enabled);
  const [editing, setEditing] = useState(false);
  const [, start] = useTransition();
  const toggle = (k: string) => {
    const next = on.includes(k) ? on.filter((x) => x !== k) : [...on, k];
    setOn(next);
    start(() => saveWidgets(kind, next));
  };
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="section-title">{title}</h1>
          <p className="text-slate-600">{subtitle}</p>
        </div>
        <button onClick={() => setEditing((e) => !e)} className="btn-secondary"><LayoutGrid className="h-4 w-4" /> {editing ? "Done" : "Customize widgets"}</button>
      </div>
      <Explainer title="Your dashboard, your way">These boxes are &ldquo;widgets&rdquo;. Click <b>Customize widgets</b> to show only what you care about — your choice is saved. Anything that needs your attention (a quote, an inspection, a payout) shows up here first.</Explainer>
      {editing && (
        <div className="mt-4 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-card p-3">
          {defs.map((d) => (
            <button key={d.key} onClick={() => toggle(d.key)} className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-semibold ${on.includes(d.key) ? "border-brand bg-blue-50 text-navy" : "border-slate-300 text-slate-500"}`}>
              {on.includes(d.key) && <Check className="h-3.5 w-3.5" />} {d.label}
            </button>
          ))}
          <span className="self-center text-xs text-slate-500">Saved automatically.</span>
        </div>
      )}
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {defs.filter((d) => on.includes(d.key)).map((d) => (
          <section key={d.key} className={`rounded-2xl border border-slate-200 bg-white p-5 ${d.wide ? "lg:col-span-2" : ""}`}>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">{d.label}</h2>
            {widgets[d.key]}
          </section>
        ))}
        {on.length === 0 && <p className="text-slate-500">All widgets hidden — click Customize to add some.</p>}
      </div>
    </div>
  );
}
