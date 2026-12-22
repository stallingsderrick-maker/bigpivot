import Link from "next/link";
import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { proLevel, money, nowMs } from "@/lib/marine/data";
import { STATUS_LABEL } from "../ui";

const EARLY_MS = 2 * 3_600_000; // Insured / Certified pros see open jobs 2 hours early

export default async function Jobs() {
  const { f, v } = await marineAccess();
  if (v.as === "PRO" && v.pro) {
    const me = v.pro;
    const top = ["INSURED", "CERTIFIED"].includes(proLevel(me));
    const open = await prisma.marineJob.findMany({ where: { status: "REQUESTED", proId: null }, orderBy: { createdAt: "desc" } });
    const boaters = await prisma.boater.findMany({ where: { id: { in: open.map((j) => j.boaterId) } } });
    const now = nowMs();
    const rows = open.map((j) => {
      const b = boaters.find((x) => x.id === j.boaterId);
      const fav = (JSON.parse(b?.favoritesJson ?? "[]") as string[]).includes(me.id);
      const favWindow = f.favorites && j.release === "FAVORITES" && j.opensToAllAt && j.opensToAllAt.getTime() > now;
      const openAt = favWindow && !fav ? j.opensToAllAt!.getTime() : !top && j.release === "EVERYONE" && now - j.createdAt.getTime() < EARLY_MS ? j.createdAt.getTime() + EARLY_MS : 0;
      return { j, fav, openAt };
    });
    const mine = await prisma.marineJob.findMany({ where: { proId: me.id }, orderBy: { lastUpdateAt: "desc" } });
    return (
      <div className="space-y-6">
        <section>
          <h1 className="text-2xl font-extrabold text-navy">Open jobs</h1>
          <ul className="mt-3 space-y-2">
            {rows.length === 0 && <li className="text-sm text-slate-500">No open jobs right now.</li>}
            {rows.map(({ j, fav, openAt }) => (
              <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                <div><b className="text-slate-900">{j.symptom}</b> <span className="text-sm text-slate-600">· {j.location}</span>{fav && <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">You&apos;re a favorite — first look</span>}<div className="text-xs text-slate-500">Diagnostic fee {money(j.diagFee)}</div></div>
                {openAt ? <span className="text-xs text-slate-500">Opens to you {new Date(openAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</span> : <Link href={`/marine/jobs/${j.id}`} className="btn-primary text-sm">View & take</Link>}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-lg font-bold text-navy">My work</h2>
          <ul className="mt-2 space-y-2">{mine.map((j) => <li key={j.id}><Link href={`/marine/jobs/${j.id}`} className="flex justify-between rounded-xl bg-card p-3 text-sm hover:bg-blue-50"><b className="text-slate-900">{j.symptom}</b><span className="text-slate-600">{STATUS_LABEL[j.status] ?? j.status}</span></Link></li>)}</ul>
        </section>
      </div>
    );
  }
  const jobs = v.boater ? await prisma.marineJob.findMany({ where: { boaterId: v.boater.id }, orderBy: { lastUpdateAt: "desc" } }) : [];
  return (
    <div>
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold text-navy">My jobs</h1><Link href="/marine/book" className="btn-primary text-sm">Book a diagnostic</Link></div>
      <ul className="mt-3 space-y-2">
        {jobs.map((j) => <li key={j.id}><Link href={`/marine/jobs/${j.id}`} className="flex flex-wrap justify-between gap-2 rounded-xl border border-slate-200 p-3 hover:border-brand"><span><b className="text-slate-900">{j.symptom}</b><span className="block text-xs text-slate-500">{j.location}</span></span><span className="text-sm font-semibold text-navy">{STATUS_LABEL[j.status] ?? j.status}</span></Link></li>)}
      </ul>
    </div>
  );
}
