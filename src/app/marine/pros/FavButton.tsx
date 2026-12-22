"use client";

import { useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleFavorite } from "../actions";

export function FavButton({ id, on }: { id: string; on: boolean }) {
  const [busy, start] = useTransition();
  return (
    <button disabled={busy} onClick={() => start(async () => { await toggleFavorite(id); })} className={`mt-2 inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${on ? "border-red-300 bg-red-50 text-red-700" : "border-slate-300 text-slate-700 hover:border-brand"}`}>
      <Heart className={`h-3.5 w-3.5 ${on ? "fill-red-500 text-red-500" : ""}`} /> {on ? "Favorite — gets first look at your jobs" : "Add to favorites"}
    </button>
  );
}
