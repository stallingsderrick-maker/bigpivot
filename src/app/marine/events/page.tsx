import { CloudSun } from "lucide-react";
import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { forecast, roughWeather } from "@/lib/marine/weather";
import { PreviewNote } from "../ui";
import { BringList, NewEventForm, Rsvp } from "./EventBits";
import { MediaGallery } from "../Media";
import { MediaUpload } from "../MediaUpload";
import { Explainer } from "@/components/easy/EasyMode";

export default async function Events({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const { f, v, featureOff } = await marineAccess("events");
  const { group } = await searchParams;
  const me = (v.as === "PRO" ? v.pro?.name : v.boater?.name) ?? "";
  const [events, groups, wx] = await Promise.all([
    prisma.marineEvent.findMany({ where: { startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } }),
    prisma.marineGroup.findMany({ select: { id: true, name: true, members: true } }),
    f.weather || v.admin ? forecast() : Promise.resolve(null),
  ]);
  const myGroups = groups.filter((g) => v.admin || (JSON.parse(g.members) as { name: string }[]).some((m) => m.name === me));
  const months = [...new Set(events.map((e) => e.startsAt.toLocaleDateString([], { month: "long", year: "numeric" })))];
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div>
        <PreviewNote show={featureOff} what="The events calendar" />
        <h1 className="text-2xl font-extrabold text-navy">Boating calendar</h1>
        <Explainer title="How RSVPs work">Tap &ldquo;I&apos;m in&rdquo; and say what you&apos;re bringing. Everyone going gets a reminder text the day before, with the weather.</Explainer>
        {months.map((m) => (
          <section key={m} className="mt-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{m}</h2>
            <ul className="mt-2 space-y-3">
              {events.filter((e) => e.startsAt.toLocaleDateString([], { month: "long", year: "numeric" }) === m).map((e) => {
                const rsvps = JSON.parse(e.rsvpsJson) as { name: string; status: string; bringing?: string }[];
                const going = rsvps.filter((r) => r.status === "GOING");
                const g = groups.find((x) => x.id === e.groupId);
                const daysOut = (e.startsAt.getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000;
                const w = wx && daysOut < 3 ? wx.find((p) => p.isDaytime) : null;
                return (
                  <li key={e.id} id={e.id} className={`rounded-2xl border p-4 ${e.kind === "MAIN" ? "border-brand/40" : "border-slate-200"}`}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2"><b className="text-slate-900">{e.title}</b><span className="text-sm text-slate-600">{e.startsAt.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></div>
                    <div className="text-xs text-slate-500">{e.place}{g ? ` · ${g.name}` : " · Main calendar"}</div>
                    {e.description && <p className="mt-1 text-sm text-slate-700">{e.description}</p>}
                    {w && <p className={`mt-1 flex items-center gap-1 text-xs ${roughWeather(w) ? "font-semibold text-red-700" : "text-slate-600"}`}><CloudSun className="h-3.5 w-3.5" /> {w.name}: {w.shortForecast}, wind {w.windSpeed}</p>}
                    <p className="mt-1 text-xs text-slate-600"><b>{going.length} going</b>{going.length > 0 && `: ${going.map((r) => r.name + (r.bringing ? ` (${r.bringing})` : "")).join(", ")}`}</p>
                    {me && <Rsvp eventId={e.id} mine={rsvps.find((r) => r.name === me)} />}
                    {(f.bringList || v.admin) && e.kind === "GROUP" && <BringList eventId={e.id} me={me} items={JSON.parse(e.bringJson)} />}
                    {(f.media || v.admin) && <><MediaGallery targetType="EVENT" targetId={e.id} />{me && <MediaUpload targetType="EVENT" targetId={e.id} />}</>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <aside>{myGroups.length > 0 || v.admin ? <NewEventForm groups={myGroups.map((g) => ({ id: g.id, name: g.name }))} admin={v.admin} initialGroup={group} /> : <p className="text-sm text-slate-500">Join a group to plan outings.</p>}</aside>
    </div>
  );
}
