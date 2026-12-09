"use client";

import { useState } from "react";
import { Download, FileText, Loader2, Plus, Trash2 } from "lucide-react";
import { CAPABILITY_DEFAULT, type CapabilityData } from "@/lib/capability";
import { PRICING, usd } from "@/lib/fees";

export function CapabilityBuilder() {
  const [d, setD] = useState<CapabilityData>(CAPABILITY_DEFAULT);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const set = <K extends keyof CapabilityData>(k: K, v: CapabilityData[K]) => setD((p) => ({ ...p, [k]: v }));
  const list = (k: "coreCompetencies" | "differentiators" | "naics" | "certifications") => (
    <textarea className="input" rows={k === "certifications" ? 2 : 4} value={d[k].join("\n")} onChange={(e) => set(k, e.target.value.split("\n"))} />
  );

  async function download() {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/capability-statement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });
      if (!res.ok) throw new Error(`PDF failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${d.companyName.replace(/[^a-z0-9]+/gi, "-")}-Capability-Statement.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "PDF failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="section-title">Capability Statement Generator</h1>
          <p className="text-slate-600">A one-page, government-ready PDF built from your verified profile. {usd(PRICING.capabilityStatement)} one-time.</p>
        </div>
        <button onClick={download} disabled={loading} className="btn-primary px-6 py-3">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download PDF
        </button>
      </div>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}

      <div className="mt-8 grid gap-8 lg:grid-cols-[420px_1fr]">
        {/* Editor */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-card p-5">
          <div><label className="label">Company name</label><input className="input" value={d.companyName} onChange={(e) => set("companyName", e.target.value)} /></div>
          <div><label className="label">Tagline</label><input className="input" value={d.tagline} onChange={(e) => set("tagline", e.target.value)} /></div>
          <div><label className="label">Overview</label><textarea className="input" rows={4} value={d.overview} onChange={(e) => set("overview", e.target.value)} /></div>
          <div><label className="label">Core competencies (one per line)</label>{list("coreCompetencies")}</div>
          <div><label className="label">Differentiators (one per line)</label>{list("differentiators")}</div>
          <div>
            <span className="label">Past performance</span>
            <div className="space-y-2">
              {d.pastPerformance.map((p, i) => {
                const upd = (k: keyof typeof p, v: string) => set("pastPerformance", d.pastPerformance.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
                return (
                  <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-1.5 rounded-lg border border-slate-200 bg-white p-2">
                    <input className="input" placeholder="Client" value={p.client} onChange={(e) => upd("client", e.target.value)} />
                    <input className="input" placeholder="Value" value={p.value} onChange={(e) => upd("value", e.target.value)} />
                    <button onClick={() => set("pastPerformance", d.pastPerformance.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4 text-slate-400" /></button>
                    <input className="input col-span-2" placeholder="Project" value={p.project} onChange={(e) => upd("project", e.target.value)} />
                    <input className="input w-16" placeholder="Year" value={p.year} onChange={(e) => upd("year", e.target.value)} />
                  </div>
                );
              })}
              <button className="btn-secondary text-xs" onClick={() => set("pastPerformance", [...d.pastPerformance, { client: "", project: "", value: "", year: "" }])}><Plus className="h-3.5 w-3.5" /> Add project</button>
            </div>
          </div>
          <div><label className="label">NAICS codes (one per line)</label>{list("naics")}</div>
          <div><label className="label">Certifications (one per line)</label>{list("certifications")}</div>
          <div className="grid grid-cols-2 gap-2">
            {(["uei", "cage", "laraLicense", "glCoverage", "bonding", "contactName", "contactTitle", "phone", "email", "address"] as const).map((k) => (
              <div key={k} className={k === "address" ? "col-span-2" : ""}>
                <label className="label">{k.replace(/([A-Z])/g, " $1")}</label>
                <input className="input" value={d[k]} onChange={(e) => set(k, e.target.value)} />
              </div>
            ))}
            <div className="col-span-2 text-xs text-slate-500">EIN prints masked only ({d.einMasked}). Raw EINs are never included.</div>
          </div>
        </div>

        {/* Live preview (mirrors PDF layout) */}
        <div className="lg:sticky lg:top-24 lg:h-fit">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-500"><FileText className="h-4 w-4" /> Live preview · US Letter</div>
          <div className="mx-auto aspect-[8.5/11] w-full max-w-[680px] overflow-hidden rounded-md border border-slate-300 bg-white text-[11px] shadow-2xl">
            <div className="bg-navy px-6 py-5 text-white">
              <div className="text-[9px] font-bold tracking-[0.2em] text-amber-300">CAPABILITY STATEMENT</div>
              <div className="text-2xl font-extrabold">{d.companyName}</div>
              <div className="text-blue-200">{d.tagline}</div>
            </div>
            <div className="h-1 bg-gold-bright" />
            <div className="grid grid-cols-[1.6fr_1fr] gap-4 p-6">
              <div className="space-y-3">
                <Sec t="Company Overview"><p className="leading-relaxed">{d.overview}</p></Sec>
                <Sec t="Core Competencies"><Ul items={d.coreCompetencies} /></Sec>
                <Sec t="Differentiators"><Ul items={d.differentiators} /></Sec>
                <Sec t="Past Performance">
                  <table className="w-full">
                    <tbody>
                      {d.pastPerformance.filter((p) => p.client).map((p, i) => (
                        <tr key={i} className="border-b border-slate-200">
                          <td className="py-1 pr-2 font-semibold">{p.client}</td><td className="py-1 pr-2">{p.project}</td><td className="py-1 text-right">{p.value}</td><td className="py-1 pl-2 text-right">{p.year}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Sec>
              </div>
              <div className="space-y-3 rounded bg-card p-3">
                <Sec t="Company Data">
                  {[["UEI", d.uei], ["CAGE", d.cage], ["EIN", d.einMasked], ["MI LARA", d.laraLicense], ["General Liability", d.glCoverage], ["Bonding", d.bonding]].map(([k, v]) => (
                    <div key={k} className="mb-1"><div className="text-[8px] uppercase text-slate-500">{k}</div><div className="font-bold">{v}</div></div>
                  ))}
                </Sec>
                <Sec t="NAICS"><Ul items={d.naics} /></Sec>
                <Sec t="Certifications">
                  <div className="flex flex-wrap gap-1">{[...d.certifications.filter(Boolean), "No Jack Legs Verified"].map((c) => <span key={c} className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-gold">{c}</span>)}</div>
                </Sec>
                <Sec t="Point of Contact">
                  <div className="font-bold">{d.contactName}</div><div>{d.contactTitle}</div><div>{d.phone}</div><div className="text-brand">{d.email}</div><div>{d.address}</div>
                </Sec>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Sec({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 border-b border-brand pb-0.5 text-[10px] font-bold uppercase tracking-wider text-navy">{t}</div>
      {children}
    </div>
  );
}
function Ul({ items }: { items: string[] }) {
  return <ul className="space-y-0.5">{items.filter(Boolean).map((x, i) => <li key={i} className="flex gap-1.5"><span className="text-gold">■</span>{x}</li>)}</ul>;
}
