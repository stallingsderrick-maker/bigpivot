import { BadgeCheck, Star } from "lucide-react";

export function BadgeList({ badges, size = "sm" }: { badges: string[]; size?: "sm" | "md" }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {badges.map((b) => (
        <span key={b} className={`badge-gold ${size === "md" ? "px-3 py-1 text-sm" : ""}`}>
          <BadgeCheck className="h-3.5 w-3.5" /> {b}
        </span>
      ))}
    </div>
  );
}

export function Stars({ rating, count }: { rating: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <span className="flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={`h-4 w-4 ${i <= Math.round(rating) ? "fill-gold-bright text-gold-bright" : "text-slate-300"}`} />
        ))}
      </span>
      <span className="font-semibold text-slate-900">{rating.toFixed(1)}</span>
      {count !== undefined && <span className="text-slate-500">({count} Google reviews)</span>}
    </span>
  );
}

export function VerifiedPill() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gold-bright px-2.5 py-0.5 text-xs font-bold text-slate-900">
      <BadgeCheck className="h-3.5 w-3.5" /> No Jack Legs Verified
    </span>
  );
}
