import Link from "next/link";
import { notFound } from "next/navigation";
import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { forecast, roughWeather } from "@/lib/marine/weather";
import { PreviewNote } from "../../ui";
import { TripActions } from "../TripBits";
import { MediaGallery } from "../../Media";
import { MediaUpload } from "../../MediaUpload";

const LABEL: Record<string, string> = { PLANNED: "Planned", OUT: "On the water", ARRIVED: "Arrived", HOME: "Home safe" };

export default async function Trip({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { f, v, featureOff } = await marineAccess("trips");
  const t = await prisma.marineTrip.findUnique({ where: { id } });
  if (!t) notFound();
  const me = (v.as === "PRO" ? v.pro?.name : v.boater?.name) ?? "";
  const boats = JSON.parse(t.boatsJson) as { boat: string; captain: string; status: string; at?: string }[];
  const mine = boats.find((b) => b.captain === me);
  const wx = f.weather || v.admin ? await forecast() : null;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PreviewNote show={featureOff} what="Trip plans" />
      <Link href="/marine/trips" className="text-sm text-brand hover:underline">← Trips</Link>
      <h1 className="text-2xl font-extrabold text-navy">{t.name}</h1>
      <p className="text-sm text-slate-600">{t.date.toLocaleString([], { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })} · back by {t.returnBy.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · organized by {t.organizer}</p>
      <ol className="flex flex-wrap items-center gap-1 text-sm">{(JSON.parse(t.stopsJson) as string[]).map((s, i, a) => <li key={i} className="flex items-center gap-1"><span className="rounded-full bg-card px-2.5 py-1">{s}</span>{i < a.length - 1 && <span className="text-slate-400">→</span>}</li>)}</ol>
      {wx && wx[0] && <p className={`text-sm ${roughWeather(wx[0]) ? "font-semibold text-red-700" : "text-slate-600"}`}>Weather {wx[0].name.toLowerCase()}: {wx[0].shortForecast}, wind {wx[0].windSpeed}{roughWeather(wx[0]) ? " — rough conditions, consider rescheduling" : ""}</p>}
      <section className="rounded-2xl border border-slate-200 p-4">
        <h2 className="font-bold text-navy">Boats</h2>
        <ul className="mt-2 divide-y divide-slate-100 text-sm">{boats.map((b) => <li key={b.captain} className="flex justify-between py-1.5"><span><b>{b.boat}</b> · {b.captain}</span><span className={b.status === "HOME" ? "font-semibold text-emerald-700" : b.status === "OUT" ? "font-semibold text-brand" : "text-slate-600"}>{LABEL[b.status] ?? b.status}{b.at && ` · ${new Date(b.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`}</span></li>)}</ul>
      </section>
      {(f.media || v.admin) && <section><h2 className="font-bold text-navy">Photos & videos</h2><MediaGallery targetType="TRIP" targetId={t.id} />{me && <MediaUpload targetType="TRIP" targetId={t.id} />}</section>}
      {me && <TripActions tripId={t.id} joined={!!mine} status={mine?.status} boat={v.boater?.boats[0]?.name ?? "My boat"} />}
      <p className="text-xs text-slate-500">If a boat isn&apos;t checked in &ldquo;Home safe&rdquo; by {t.returnBy.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, the captain&apos;s emergency contact gets a text automatically.</p>
    </div>
  );
}
