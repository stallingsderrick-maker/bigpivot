import { Crown, Medal, ShieldCheck, Zap } from "lucide-react";
import { TIER_LABEL, type Tier } from "@/lib/trust";

export function TierBadge({ tier, fast }: { tier: Tier; fast?: boolean }) {
  const style = tier === "MUNICIPAL_ELITE" ? "bg-navy text-gold-bright" : tier === "GOLD_STANDARD" ? "bg-gold-bright text-slate-900" : "bg-blue-100 text-navy";
  const Icon = tier === "MUNICIPAL_ELITE" ? Crown : tier === "GOLD_STANDARD" ? Medal : ShieldCheck;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${style}`}><Icon className="h-3.5 w-3.5" /> {TIER_LABEL[tier]}</span>
      {fast && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800"><Zap className="h-3 w-3" /> Fast Responder (&lt; 2 hrs)</span>}
    </span>
  );
}
