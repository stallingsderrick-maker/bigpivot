"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Eye, Link2, Palette, Sparkles, ToggleRight, Type } from "lucide-react";
import { FORMATS, SCHEMES } from "@/lib/looks";
import { setRole, setSiteDefaultLook, setSiteFeature } from "@/app/actions";
import { Explainer } from "@/components/easy/EasyMode";

export type SettingsProps = {
  scheme: string; format: string; siteScheme: string; siteFormat: string;
  features: { key: string; label: string; blurb: string; enabled: boolean }[];
  inviteUrl: string; inviteQr: string;
};

// Ready-made combinations of colors + layout to try with one click.
const SETUPS = [
  { name: "Government formal", scheme: "civic", format: "comfortable", note: "Trustworthy, classic — good for City/DHC meetings." },
  { name: "Bold Detroit", scheme: "redwing", format: "comfortable", note: "Loud and proud, great for contractor marketing." },
  { name: "Ops power-user", scheme: "slate", format: "compact", note: "Calm and dense — more on one screen for daily admin work." },
  { name: "Easy reading", scheme: "civic", format: "large", note: "Bigger text for older users or presenting on a TV." },
  { name: "Modern startup", scheme: "indigo", format: "compact", note: "Fresh tech look for investors and partners." },
  { name: "Motor City", scheme: "steel", format: "comfortable", note: "Industrial black and red — skilled-trades feel." },
] as const;

// Applies a look to this browser right away and remembers it (cookie).
function applyLook(name: "scheme" | "format", key: string) {
  document.documentElement.dataset[name] = key;
  document.cookie = `bp_${name}=${key}; path=/; max-age=31536000; samesite=lax`;
}

const Switch = ({ on, label, onClick, disabled }: { on: boolean; label: string; onClick: () => void; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onClick}
    className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-emerald-500" : "bg-slate-300"}`}>
    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-6" : "left-1"}`} />
  </button>
);

export function AdminSettings(p: SettingsProps) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [scheme, setScheme] = useState(p.scheme);
  const [format, setFormat] = useState(p.format);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");
  const apply = (name: "scheme" | "format", key: string) => {
    applyLook(name, key);
    if (name === "scheme") setScheme(key); else setFormat(key);
    setMsg("");
  };
  const copy = async (text: string, what: string) => { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(""), 2000); };
  const isDefault = scheme === p.siteScheme && format === p.siteFormat;
  const sms = `Hi! I'd like you on Big Pivot — Detroit's verified contractor marketplace for City, DHC and commercial work. Sign up in about 10 minutes (first 60 days free): ${p.inviteUrl}`;

  return (
    <div className="space-y-8">
      <Explainer title="Your settings">Try different looks for the site, turn public features on or off, preview the site the way others see it, and grab the sign-up link to send contractors.</Explainer>

      {/* Contractor invite */}
      <section className="rounded-2xl border-2 border-gold-bright bg-amber-50 p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><Link2 className="h-5 w-5 text-gold" /> Contractor sign-up link</h2>
        <p className="text-sm text-slate-700">Send this to contractors. It opens a simple step-by-step sign-up — no menus or tabs — with the 60-day free trial already applied.</p>
        <div className="mt-3 flex flex-col gap-4 md:flex-row md:items-start">
          <div className="flex-1 space-y-2">
            <div className="flex gap-2">
              <input readOnly value={p.inviteUrl} className="input flex-1 font-mono text-sm" aria-label="Contractor sign-up link" onFocus={(e) => e.currentTarget.select()} />
              <button onClick={() => copy(p.inviteUrl, "link")} className="btn-primary whitespace-nowrap">{copied === "link" ? <><Check className="h-4 w-4" /> Copied</> : <><Copy className="h-4 w-4" /> Copy link</>}</button>
            </div>
            <div className="rounded-lg bg-white p-3 text-sm text-slate-700">{sms}</div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => copy(sms, "sms")} className="btn-secondary text-sm">{copied === "sms" ? "Copied ✓" : "Copy text message"}</button>
              <a href={p.inviteUrl} target="_blank" rel="noreferrer" className="btn-secondary text-sm"><Eye className="h-4 w-4" /> Try it yourself</a>
            </div>
          </div>
          <div className="rounded-xl bg-white p-2 text-center text-xs text-slate-500"><div className="h-40 w-40 [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: p.inviteQr }} />Scan to sign up</div>
        </div>
      </section>

      {/* Setups */}
      <section>
        <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><Sparkles className="h-5 w-5 text-gold" /> Ready-made setups</h2>
        <p className="text-sm text-slate-600">Click one to see the whole site that way (only in your browser until you make it the default).</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SETUPS.map((s) => {
            const sc = SCHEMES.find((x) => x.key === s.scheme)!;
            const active = scheme === s.scheme && format === s.format;
            return (
              <button key={s.name} onClick={() => { apply("scheme", s.scheme); apply("format", s.format); }} aria-pressed={active}
                className={`rounded-2xl border-2 bg-white p-3 text-left transition ${active ? "border-brand shadow-lg" : "border-slate-200 hover:border-brand/40"}`}>
                <Preview sc={sc} large={s.format === "large"} compact={s.format === "compact"} />
                <div className="mt-2 flex items-center justify-between"><span className="font-bold text-slate-900">{s.name}</span>{active && <Check className="h-4 w-4 text-brand" />}</div>
                <div className="text-xs text-slate-500">{sc.name} · {FORMATS.find((f) => f.key === s.format)!.name}</div>
                <div className="mt-1 text-xs text-slate-600">{s.note}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* All schemes + formats */}
      <section className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><Palette className="h-5 w-5 text-brand" /> All color schemes</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {SCHEMES.map((sc) => (
              <button key={sc.key} onClick={() => apply("scheme", sc.key)} aria-pressed={scheme === sc.key}
                className={`rounded-xl border-2 bg-white p-2 text-left ${scheme === sc.key ? "border-brand shadow" : "border-slate-200 hover:border-brand/40"}`}>
                <Preview sc={sc} />
                <div className="mt-1.5 text-xs font-semibold text-slate-800">{sc.name}</div>
              </button>
            ))}
          </div>
        </div>
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><Type className="h-5 w-5 text-brand" /> Layout</h2>
          <div className="mt-3 space-y-2">
            {FORMATS.map((f) => (
              <button key={f.key} onClick={() => apply("format", f.key)} aria-pressed={format === f.key}
                className={`flex w-full items-center justify-between rounded-xl border-2 bg-white p-3 text-left text-sm font-semibold ${format === f.key ? "border-brand" : "border-slate-200 hover:border-brand/40"}`}>
                {f.name}{format === f.key && <Check className="h-4 w-4 text-brand" />}
              </button>
            ))}
          </div>
          <button disabled={isDefault || busy} onClick={() => start(async () => { const r = await setSiteDefaultLook(scheme, format); setMsg(r.ok ? "Saved — everyone now sees this look ✓" : r.error ?? "Failed"); router.refresh(); })}
            className="btn-primary mt-4 w-full disabled:opacity-50">{isDefault ? "This is the site default" : "Make this the default for everyone"}</button>
          {msg && <p className="mt-2 text-sm text-emerald-700">{msg}</p>}
        </div>
      </section>

      {/* Switches */}
      <section>
        <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><ToggleRight className="h-5 w-5 text-brand" /> What the public sees</h2>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {p.features.map((f) => (
            <label key={f.key} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <span><span className="block text-sm font-semibold text-slate-900">{f.label}</span><span className="block text-xs text-slate-500">{f.blurb}</span></span>
              <Switch on={f.enabled} label={`Site feature: ${f.label}`} disabled={busy} onClick={() => start(async () => { await setSiteFeature(f.key, !f.enabled); router.refresh(); })} />
            </label>
          ))}
        </div>
      </section>

      {/* Preview as */}
      <section className="rounded-2xl border border-slate-200 bg-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><Eye className="h-5 w-5 text-brand" /> See the site as someone else</h2>
        <p className="text-sm text-slate-600">This signs you out of admin. Sign back in at /login when you&apos;re done.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {([["PUBLIC", "A visitor", "/"], ["CONTRACTOR", "A verified contractor", "/contractor"], ["BUYER_MUNICIPAL", "A property owner / buyer", "/buyer"]] as const).map(([r, l, href]) => (
            <button key={r} disabled={busy} onClick={() => start(async () => { await setRole(r); router.push(href); router.refresh(); })} className="btn-secondary text-sm">{l}</button>
          ))}
        </div>
      </section>
    </div>
  );
}

function Preview({ sc, large, compact }: { sc: (typeof SCHEMES)[number]; large?: boolean; compact?: boolean }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white" aria-hidden>
      <div className="flex items-center gap-1 px-2 py-1.5" style={{ background: sc.navy }}>
        <span className="h-2 w-2 rounded-sm" style={{ background: sc.goldBright }} /><span className="h-1.5 w-10 rounded bg-white/70" />
        <span className="ml-auto h-1.5 w-6 rounded bg-white/40" /><span className="h-1.5 w-6 rounded bg-white/40" />
      </div>
      <div className={compact ? "space-y-1 p-1.5" : "space-y-1.5 p-2"} style={{ background: sc.card }}>
        <div className={`${large ? "h-3 w-3/4" : "h-2 w-2/3"} rounded`} style={{ background: sc.navy }} />
        <div className="h-1.5 w-full rounded bg-slate-200" /><div className="h-1.5 w-5/6 rounded bg-slate-200" />
        <div className="flex items-center gap-1.5 pt-0.5">
          <span className={`${large ? "h-4 w-14" : "h-3 w-10"} rounded`} style={{ background: sc.brand }} />
          <span className="h-3 w-8 rounded-full" style={{ background: sc.goldBright }} />
        </div>
      </div>
    </div>
  );
}
