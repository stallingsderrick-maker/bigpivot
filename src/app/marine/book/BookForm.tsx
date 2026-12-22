"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bookDiagnostic } from "../actions";

export function BookForm({ symptoms, initial, yes, location, favorites }: { symptoms: { key: string; label: string }[]; initial: string; yes: string[]; location: string; favorites: number }) {
  const [symptom, setSymptom] = useState(initial || symptoms[0].key);
  const [details, setDetails] = useState("");
  const [loc, setLoc] = useState(location);
  const [release, setRelease] = useState(favorites ? "FAVORITES" : "EVERYONE");
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  return (
    <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await bookDiagnostic({ symptom, details, location: loc, release, yes }); if (r.ok) router.push(`/marine/jobs/${r.id}`); else setErr(r.error); }); }}>
      <label className="block"><span className="label">What&apos;s happening?</span><select className="input" value={symptom} onChange={(e) => setSymptom(e.target.value)}>{symptoms.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}<option value="other">Something else</option></select></label>
      {yes.length > 0 && <p className="text-xs text-emerald-700">Your symptom-checker answers will be included.</p>}
      <label className="block"><span className="label">Anything else the mechanic should know?</span><textarea className="input" rows={3} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="When it started, sounds, what you've tried…" /></label>
      <label className="block"><span className="label">Where is the boat?</span><input className="input" value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Marina and dock, or address" /></label>
      {favorites > 0 && (
        <fieldset><span className="label">Who should see it first?</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {[["FAVORITES", `My ${favorites} favorite mechanic${favorites > 1 ? "s" : ""} first`, "They get 18 hours, then it opens to everyone."], ["EVERYONE", "Everyone now", "Best for urgent problems."]].map(([k, t, d]) => (
              <button type="button" key={k} onClick={() => setRelease(k)} aria-pressed={release === k} className={`rounded-xl border-2 p-3 text-left ${release === k ? "border-brand bg-blue-50" : "border-slate-200"}`}><b className="block text-sm text-slate-900">{t}</b><span className="text-xs text-slate-600">{d}</span></button>
            ))}
          </div>
        </fieldset>
      )}
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button disabled={busy} className="btn-primary w-full py-3">{busy ? "Booking…" : "Book diagnostic ($125 held)"}</button>
    </form>
  );
}
