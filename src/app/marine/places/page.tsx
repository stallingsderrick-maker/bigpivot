import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Star } from "lucide-react";
import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { openNow } from "@/lib/marine/places";
import { PreviewNote } from "../ui";
import { Explainer } from "@/components/easy/EasyMode";

const KINDS = [
  { k: "MARINA", l: "Marinas", f: "places" }, { k: "RAMP", l: "Launch ramps", f: "places" }, { k: "RESTAURANT", l: "Dock & dine", f: "places" },
  { k: "BEACH", l: "Sandbars & beaches", f: "places" }, { k: "PARK", l: "Parks", f: "places" }, { k: "PARTS", l: "Parts stores", f: "shops" }, { k: "MACHINE_SHOP", l: "Machine shops", f: "shops" },
] as const;

export default async function Places({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { f, v } = await marineAccess();
  if (!f.places && !f.shops && !v.admin) notFound();
  const { kind } = await searchParams;
  const kinds = KINDS.filter((k) => f[k.f] || v.admin);
  const active = kinds.find((k) => k.k === kind) ?? kinds[0];
  const places = await prisma.marinePlace.findMany({ where: { kind: active.k }, orderBy: [{ partner: "desc" }, { rating: "desc" }] });
  return (
    <div>
      <PreviewNote show={!f[active.f]} what={active.f === "shops" ? "The shop directory" : "The places map"} />
      <h1 className="text-2xl font-extrabold text-navy">Places on the water</h1>
      <Explainer title="What's here">Marinas, launch ramps, dock-and-dine spots, sandbars, parks and parts shops near Lake St. Clair, with hours and ratings from boaters. Tap Directions to open your maps app.</Explainer>
      <nav className="mt-3 flex flex-wrap gap-1.5">{kinds.map((k) => <Link key={k.k} href={`/marine/places?kind=${k.k}`} className={`rounded-full px-3 py-1 text-sm ${k.k === active.k ? "bg-navy text-white" : "bg-card text-slate-700 hover:bg-blue-50"}`}>{k.l}</Link>)}</nav>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {places.map((p) => { const o = openNow(p.hoursJson); return (
          <li key={p.id} className="rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-2"><b className="text-slate-900">{p.name}</b>{p.partner && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">App partner</span>}</div>
            <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-600"><span className="flex items-center gap-0.5"><Star className="h-3.5 w-3.5 fill-gold-bright text-gold-bright" />{p.rating.toFixed(1)} ({p.reviews})</span><span className={o.open ? "font-semibold text-emerald-700" : "text-slate-500"}>{o.label}</span><span>{p.address}</span></div>
            <div className="mt-1.5 flex flex-wrap gap-1">{(JSON.parse(p.amenities) as string[]).map((a) => <span key={a} className="rounded-full bg-card px-2 py-0.5 text-[11px] text-slate-700">{a}</span>)}</div>
            <a className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}><MapPin className="h-4 w-4" /> Directions</a>
          </li>
        ); })}
      </ul>
      <p className="mt-3 text-xs text-slate-500">Sample places for the demo. Real listings will come from public map data and businesses that claim their page.</p>
    </div>
  );
}
