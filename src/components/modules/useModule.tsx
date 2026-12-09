"use client";

import { useCallback, useEffect, useState } from "react";

// Fetches a module's data from /api/admin/data (server checks Derrick / rollout access).
export function useModule<T>(key: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    const r = await fetch(`/api/admin/data?module=${key}`, { cache: "no-store" });
    if (!r.ok) { setError("Unavailable"); return; }
    setData((await r.json()) as T);
  }, [key]);
  useEffect(() => {
    let live = true;
    fetch(`/api/admin/data?module=${key}`, { cache: "no-store" })
      .then(async (r) => { if (!live) return; if (!r.ok) setError("Unavailable"); else setData((await r.json()) as T); })
      .catch(() => live && setError("Unavailable"));
    return () => { live = false; };
  }, [key]);
  return { data, error, reload };
}

export const Loading = () => <p className="text-sm text-slate-500">Loading…</p>;
