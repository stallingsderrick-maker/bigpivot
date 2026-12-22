import Link from "next/link";
import { ArrowRight, CalendarDays, CloudSun, HardHat, LifeBuoy, Stethoscope, Users } from "lucide-react";
import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { forecast, roughWeather } from "@/lib/marine/weather";
import { Explainer } from "@/components/easy/EasyMode";
import { isFunPro } from "@/lib/marine/data";

export default async function MarineHome() {
  const { f, v } = await marineAccess();
  const [pros, events, wx] = await Promise.all([
    prisma.marinePro.findMany({ select: { tradesJson: true } }).then((r) => r.filter((p) => !isFunPro(p.tradesJson)).length),
    f.events || v.admin ? prisma.marineEvent.findMany({ where: { startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" }, take: 3 }) : Promise.resolve([]),
    f.weather || v.admin ? forecast() : Promise.resolve(null),
  ]);
  const steps = ["Tell us what's wrong", "A trusted mechanic diagnoses it", "Approve the quote — money is held", "Approve the work — mechanic is paid"];
  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-navy to-brand p-6 text-white">
        <h1 className="text-3xl font-extrabold leading-tight">Boat trouble? Get a trusted mechanic — and pay only when it&apos;s fixed right.</h1>
        <p className="mt-2 max-w-2xl text-white/85">Every job starts with a quick diagnosis. You see the mechanic&apos;s qualifications, approve the price, and your money is held until you approve the work.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(f.symptomChecker || v.admin) && <Link href="/marine/diagnose" className="btn-gold"><Stethoscope className="h-4 w-4" /> What&apos;s wrong with my boat?</Link>}
          <Link href="/marine/book" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-blue-50">Book a diagnostic <ArrowRight className="inline h-4 w-4" /></Link>
          <Link href="/marine/pros" className="rounded-lg px-3 py-2 text-sm font-semibold text-white underline-offset-4 hover:underline">See {pros} mechanics →</Link>
        </div>
      </section>
      <Explainer title="How this works">Mechanics come in levels — from Starter to Certified — and every quote shows what they&apos;ve proven, like ID, business registration and insurance. Your money is held safely, parts are paid straight to the parts shop, and you approve the work before anyone is paid.</Explainer>
      <ol className="grid gap-2 sm:grid-cols-4">
        {steps.map((s, i) => <li key={s} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-card p-3 text-sm"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span><b className="text-slate-800">{s}</b></li>)}
      </ol>
      <div className="grid gap-4 md:grid-cols-3">
        {(f.weather || v.admin) && (
          <section className="rounded-2xl border border-slate-200 p-4">
            <h2 className="flex items-center gap-2 font-bold text-navy"><CloudSun className="h-5 w-5 text-brand" /> Lake St. Clair weather</h2>
            {!f.weather && <p className="text-[11px] text-amber-700">Preview — switched off for the public</p>}
            {wx ? <ul className="mt-2 space-y-1 text-sm">{wx.slice(0, 4).map((p) => <li key={p.name} className={roughWeather(p) ? "font-semibold text-red-700" : "text-slate-700"}><b>{p.name}:</b> {p.temperature}°{p.temperatureUnit}, wind {p.windSpeed} {p.windDirection} — {p.shortForecast}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Forecast unavailable right now (National Weather Service).</p>}
          </section>
        )}
        {(f.events || v.admin) && (
          <section className="rounded-2xl border border-slate-200 p-4">
            <h2 className="flex items-center gap-2 font-bold text-navy"><CalendarDays className="h-5 w-5 text-brand" /> Coming up</h2>
            <ul className="mt-2 space-y-1.5 text-sm">{events.map((e) => <li key={e.id}><Link href={`/marine/events#${e.id}`} className="text-slate-800 hover:text-brand"><b>{e.startsAt.toLocaleDateString([], { month: "short", day: "numeric" })}</b> · {e.title}</Link></li>)}</ul>
          </section>
        )}
        <section className="rounded-2xl border border-slate-200 p-4">
          <h2 className="flex items-center gap-2 font-bold text-navy">{v.as === "PRO" ? <HardHat className="h-5 w-5 text-brand" /> : <LifeBuoy className="h-5 w-5 text-brand" />} {v.as === "PRO" ? "Mechanics" : "Need a hand?"}</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {v.as === "PRO" ? <><li><Link href="/marine/jobs" className="text-brand hover:underline">Open jobs near you →</Link></li><li className="text-slate-600">Starter mechanics can take jobs up to $1,500 — add insurance to take any job.</li></> : <>
              {(f.dockNeighbors || f.groups || v.admin) && <li><Link href="/marine/community" className="text-brand hover:underline"><Users className="inline h-4 w-4" /> Ask the dock — neighbors help</Link></li>}
              <li><Link href="/marine/jobs" className="text-brand hover:underline">Track my jobs →</Link></li>
              {(f.boatHelper || v.admin) && <li><Link href="/marine/helper" className="text-brand hover:underline">Ask the Boat Helper →</Link></li>}
            </>}
          </ul>
        </section>
      </div>
    </div>
  );
}
