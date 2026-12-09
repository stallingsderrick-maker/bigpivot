"use client";

import { useEffect, useState } from "react";
import { Activity, Award, Bot, DollarSign, FileText, Gavel, Landmark, Maximize2, Minimize2, Radar, Scale, Settings2, Telescope, ToggleRight, Users, X, Zap, Sparkles, MessageSquareHeart } from "lucide-react";
import type { ModuleKey } from "@/lib/rollouts";
import { ModuleView } from "@/components/modules/ModuleView";
import { RolloutsPanel } from "@/components/modules/RolloutsPanel";

type Tab = ModuleKey | "rollouts";
const TABS: { k: Tab; label: string; icon: typeof Bot }[] = [
  { k: "copilot", label: "Co-Pilot", icon: Bot },
  { k: "radar", label: "Money & Risk Radar", icon: Radar },
  { k: "revenue", label: "Revenue & 51/49 Forecaster", icon: DollarSign },
  { k: "pulses", label: "Energy Pulses", icon: Zap },
  { k: "grants", label: "Grant Impact Scorecard", icon: Award },
  { k: "competitor", label: "Competitor & Procurement Radar", icon: Telescope },
  { k: "disputes", label: "Dispute Desk", icon: Scale },
  { k: "references", label: "Reference Desk", icon: Users },
  { k: "escrow", label: "Escrow Monitor", icon: Landmark },
  { k: "pricing", label: "Pricing & Fees", icon: Settings2 },
  { k: "audit", label: "Audit & Message Log", icon: FileText },
  { k: "feedback", label: "Visitor Feedback", icon: MessageSquareHeart },
  { k: "watchdog", label: "Fail-Safe Watchdog", icon: Activity },
  { k: "rollouts", label: "Switches: Site Features & Rollouts", icon: ToggleRight },
];

// Derrick's private Architect drawer. Rendered only for SUPER_ADMIN (never in Regina's DOM).
export function ArchitectDrawer({ badge }: { badge: number }) {
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [tab, setTab] = useState<Tab>("copilot");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ctrl + . (Cmd + . on Mac). Not used by Chrome, Edge, Firefox or Safari.
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "." || e.code === "Period")) { e.preventDefault(); setOpen((o) => !o); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const current = TABS.find((t) => t.k === tab)!;
  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        title="Architect (Ctrl + .)"
        aria-label="Open Architect drawer"
        className="fixed bottom-5 right-5 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-gold-bright shadow-xl ring-2 ring-gold-bright/40 transition hover:scale-105"
      >
        {open ? <X className="h-5 w-5" /> : <Gavel className="h-5 w-5" />}
        {!open && badge > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{badge}</span>}
      </button>

      {open && (
        <div className={`fixed z-50 flex overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl ${wide ? "inset-4" : "bottom-20 right-3 h-[min(760px,calc(100vh-7rem))] w-[min(620px,calc(100vw-1.5rem))]"}`}>
          <nav className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto bg-slate-900 py-2">
            {TABS.map((t) => (
              <button key={t.k} onClick={() => setTab(t.k)} title={t.label} aria-label={t.label}
                className={`rounded-lg p-2 ${tab === t.k ? "bg-gold-bright text-slate-900" : "text-slate-300 hover:bg-white/10"}`}>
                <t.icon className="h-4 w-4" />
              </button>
            ))}
          </nav>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between bg-navy px-4 py-2.5 text-white">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold"><Sparkles className="h-4 w-4 text-gold-bright" /> Architect · {current.label}</div>
                <div className="text-[10px] text-blue-200">Private to Derrick · Ctrl + .</div>
              </div>
              <div className="flex gap-1">
                <button onClick={() => setWide((w) => !w)} className="rounded-md bg-white/10 p-1.5 hover:bg-white/20" aria-label={wide ? "Shrink" : "Expand"}>{wide ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</button>
                <button onClick={() => setOpen(false)} className="rounded-md bg-white/10 p-1.5 hover:bg-white/20" aria-label="Close"><X className="h-4 w-4" /></button>
              </div>
            </div>
            <div className={`min-h-0 flex-1 ${tab === "copilot" ? "" : "overflow-y-auto p-4"}`}>
              {tab === "rollouts" ? <RolloutsPanel /> : <ModuleView k={tab} compact />}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
