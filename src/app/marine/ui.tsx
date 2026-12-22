import { BadgeCheck, Check, ShieldCheck, Star, X } from "lucide-react";
import { levelInfo, proLevel, type ProLevel } from "@/lib/marine/data";

type ProLike = { idChecked: boolean; businessReg: boolean; insured: boolean; certsJson: string; reviews: number; rating: number; fixedRight: number; fixAnswers: number; onTimeJobs: number; jobsDone: number };

const LEVEL_STYLE: Record<ProLevel, string> = {
  STARTER: "bg-slate-100 text-slate-700",
  VERIFIED: "bg-blue-50 text-brand",
  INSURED: "bg-emerald-50 text-emerald-700",
  CERTIFIED: "bg-amber-50 text-gold",
};
export function LevelBadge({ p }: { p: ProLike }) {
  const l = proLevel(p);
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${LEVEL_STYLE[l]}`}>{l === "CERTIFIED" ? <BadgeCheck className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}{levelInfo(l).label}</span>;
}

// Plain checklist shown on every pro card and quote: nothing about qualifications is hidden.
export function Checklist({ p }: { p: ProLike }) {
  const certs = JSON.parse(p.certsJson || "[]") as string[];
  const items = [
    { ok: p.idChecked, t: "ID checked" },
    { ok: p.businessReg, t: "Registered business" },
    { ok: p.insured, t: p.insured ? "Insurance on file" : "No insurance on file" },
    { ok: certs.length > 0, t: certs.length ? certs.join(", ") : "No certifications" },
  ];
  return (
    <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
      {items.map((i) => <li key={i.t} className={`flex items-center gap-1 ${i.ok ? "text-slate-700" : "font-semibold text-amber-700"}`}>{i.ok ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <X className="h-3.5 w-3.5" />}{i.t}</li>)}
    </ul>
  );
}

export function Stats({ p }: { p: ProLike }) {
  const acc = p.fixAnswers ? Math.round((p.fixedRight / p.fixAnswers) * 100) : null;
  const ontime = p.jobsDone ? Math.round((p.onTimeJobs / p.jobsDone) * 100) : null;
  return (
    <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-600">
      <span className="flex items-center gap-0.5"><Star className="h-3.5 w-3.5 fill-gold-bright text-gold-bright" /><b className="text-slate-900">{p.rating.toFixed(1)}</b> ({p.reviews})</span>
      {acc !== null && <span>Fixed it right: <b className="text-slate-900">{acc}%</b></span>}
      {ontime !== null && <span>On time: <b className="text-slate-900">{ontime}%</b></span>}
      <span>{p.jobsDone} jobs</span>
    </div>
  );
}

export function PreviewNote({ show, what }: { show: boolean; what: string }) {
  if (!show) return null;
  return <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-900"><b>Preview:</b> {what} is switched off for the public. Turn it on in Admin → Marine.</p>;
}

export const STATUS_LABEL: Record<string, string> = {
  REQUESTED: "Waiting for a mechanic", DIAG_BOOKED: "Diagnosis booked", QUOTED: "Quote ready", IN_PROGRESS: "Repair in progress",
  AWAITING_APPROVAL: "Done — waiting for your OK", COMPLETED: "Completed", DECLINED: "Quote declined", DISPUTED: "Payment frozen — under review",
};
