import Link from "next/link";
import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { PreviewNote } from "../ui";
import { NewTripForm } from "./TripBits";
import { Explainer } from "@/components/easy/EasyMode";

export default async function Trips() {
  const { v, featureOff } = await marineAccess("trips");
  const me = (v.as === "PRO" ? v.pro?.name : v.boater?.name) ?? "";
  const [trips, groups] = await Promise.all([prisma.marineTrip.findMany({ orderBy: { date: "asc" } }), prisma.marineGroup.findMany({ select: { id: true, name: true, members: true } })]);
  const mine = groups.filter((g) => (JSON.parse(g.members) as { name: string }[]).some((m) => m.name === me));
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div>
        <PreviewNote show={featureOff} what="Trip plans" />
        <h1 className="text-2xl font-extrabold text-navy">Trips</h1>
        <Explainer title="Safety check-ins">Each boat taps &ldquo;Left the dock&rdquo;, &ldquo;Arrived&rdquo; and &ldquo;Home safe&rdquo;. If a boat isn&apos;t home by the return time, the captain&apos;s emergency contact gets a text. It doesn&apos;t replace calling the Coast Guard (VHF 16) or 911.</Explainer>
        <ul className="mt-3 space-y-2">
          {trips.map((t) => { const boats = JSON.parse(t.boatsJson) as { captain: string }[]; return (
            <li key={t.id}><Link href={`/marine/trips/${t.id}`} className="block rounded-xl border border-slate-200 p-3 hover:border-brand">
              <div className="flex flex-wrap justify-between gap-2"><b className="text-slate-900">{t.name}</b><span className="text-sm text-slate-600">{t.date.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></div>
              <span className="text-xs text-slate-500">{(JSON.parse(t.stopsJson) as string[]).join(" → ")} · {boats.length} boat{boats.length === 1 ? "" : "s"} · organized by {t.organizer}</span>
            </Link></li>
          ); })}
        </ul>
      </div>
      <aside><NewTripForm groups={mine.map((g) => ({ id: g.id, name: g.name }))} boat={v.boater?.boats[0]?.name ?? ""} /></aside>
    </div>
  );
}
