import { notFound } from "next/navigation";
import { marineAccess } from "@/lib/marine/access";
import { prisma } from "@/lib/prisma";
import { boatTypeLabel, money, nowMs } from "@/lib/marine/data";
import { Checklist, LevelBadge, Stats, STATUS_LABEL } from "../../ui";
import { JobActions } from "./JobActions";
import { OnMyWay } from "./OnMyWay";

const day = 86_400_000;

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { f, v } = await marineAccess();
  const j = await prisma.marineJob.findUnique({ where: { id }, include: { updates: { orderBy: { createdAt: "asc" } }, parts: { orderBy: { createdAt: "asc" } }, changes: { orderBy: { createdAt: "asc" } } } });
  if (!j) notFound();
  const [pro, boat] = await Promise.all([j.proId ? prisma.marinePro.findUnique({ where: { id: j.proId } }) : null, j.boatId ? prisma.boat.findUnique({ where: { id: j.boatId } }) : null]);
  const isBoater = v.as === "BOATER" && v.boater?.id === j.boaterId;
  const isPro = v.as === "PRO" && !!v.pro && (j.proId === v.pro.id || (!j.proId && j.status === "REQUESTED"));
  const total = j.quoteLabor + j.quoteParts;
  const now = nowMs();
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div>
          <div className="text-xs font-semibold uppercase text-slate-500">{STATUS_LABEL[j.status] ?? j.status}</div>
          <h1 className="text-2xl font-extrabold text-navy">{j.symptom}</h1>
          <p className="text-sm text-slate-600">{boat ? `${boat.name} · ${boat.make} · ${boatTypeLabel(boat.type)} · ${boat.engine}` : ""}{j.location && ` · ${j.location}`}</p>
          {j.details && <p className="mt-2 whitespace-pre-line rounded-lg bg-card p-3 text-sm text-slate-700">{j.details}</p>}
        </div>
        {j.diagnosis && (
          <section className="rounded-2xl border-2 border-brand p-4">
            <h2 className="font-bold text-navy">Diagnosis & quote</h2>
            <p className="mt-1 text-sm text-slate-800">{j.diagnosis}</p>
            <table className="mt-2 w-full max-w-sm text-sm"><tbody>
              <tr><td className="text-slate-600">Labor</td><td className="text-right font-semibold">{money(j.quoteLabor)}</td></tr>
              <tr><td className="text-slate-600">Parts (paid straight to the shop)</td><td className="text-right font-semibold">{money(j.quoteParts)}</td></tr>
              <tr className="border-t border-slate-200"><td className="font-bold text-navy">Total</td><td className="text-right font-bold text-navy">{money(total)}</td></tr>
            </tbody></table>
            {j.quoteNotes && <p className="mt-2 text-xs text-slate-600">{j.quoteNotes}</p>}
          </section>
        )}
        {(f.partsProtection || v.admin) && j.parts.length > 0 && (
          <section className="rounded-2xl border border-slate-200 p-4">
            <h2 className="font-bold text-navy">Parts — paid directly to the shop</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {j.parts.map((p) => { const age = Math.floor((now - p.lastUpdate.getTime()) / day); return (
                <li key={p.id} className="rounded-lg bg-card p-2.5">
                  <div className="flex flex-wrap justify-between gap-2"><b className="text-slate-900">{p.part}</b><span className="text-xs font-semibold uppercase text-navy">{p.status.replace("_", " ")}</span></div>
                  <div className="text-xs text-slate-600">{p.shop}{p.orderNo && ` · order ${p.orderNo}`} · {money(p.amount)} paid to {p.paidTo || p.shop}{p.eta && ` · expected ${p.eta.toLocaleDateString()}`}</div>
                  {p.status !== "RECEIVED" && <div className={`mt-1 text-xs font-semibold ${age >= 14 ? "text-red-700" : age >= 7 ? "text-amber-700" : "text-emerald-700"}`}>Last update {age} day{age === 1 ? "" : "s"} ago{age >= 14 ? " — escalated to the admin team; you can call the shop or cancel unspent money" : age >= 7 ? " — reminder sent to the mechanic" : ""}</div>}
                </li>
              ); })}
            </ul>
          </section>
        )}
        {(f.changeOrders || v.admin) && j.changes.length > 0 && (
          <section className="rounded-2xl border border-slate-200 p-4">
            <h2 className="font-bold text-navy">Change orders</h2>
            <ul className="mt-2 space-y-1 text-sm">{j.changes.map((c) => <li key={c.id} className="flex justify-between gap-2"><span>{c.text}</span><span className="whitespace-nowrap font-semibold">{money(c.amount)} · {c.status.toLowerCase()}</span></li>)}</ul>
          </section>
        )}
        <section>
          <h2 className="font-bold text-navy">Timeline</h2>
          <ol className="mt-2 space-y-2 border-l-2 border-slate-200 pl-4 text-sm">
            {j.updates.map((u) => <li key={u.id}><div className="text-xs text-slate-500">{u.createdAt.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · {u.who}</div><div className="text-slate-800">{u.text}</div></li>)}
          </ol>
        </section>
      </div>
      <aside className="space-y-4">
        {pro && (
          <div className="rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-2"><div><div className="font-bold text-slate-900">{pro.name}</div><div className="text-xs text-slate-600">{pro.business}</div></div><LevelBadge p={pro} /></div>
            <Stats p={pro} /><Checklist p={pro} />
          </div>
        )}
        {(f.onMyWay || v.admin) && (["DIAG_BOOKED", "IN_PROGRESS"].includes(j.status) || (!!j.enRouteAt && !j.arrivedAt && !["COMPLETED", "DECLINED"].includes(j.status))) && (
          <OnMyWay jobId={j.id} isPro={isPro && !!j.proId} isBoater={isBoater} proName={pro?.name ?? "Your mechanic"} now={now}
            etaAt={j.etaAt?.toISOString() ?? null} enRouteAt={j.enRouteAt?.toISOString() ?? null} arrivedAt={j.arrivedAt?.toISOString() ?? null}
            loc={j.locLat != null && j.locLng != null && j.locAt ? { lat: j.locLat, lng: j.locLng, at: j.locAt.toISOString() } : null} />
        )}
        {j.paymentNote && <div className="rounded-2xl bg-card p-4 text-sm text-slate-700"><b className="block text-navy">Payment</b>{j.paymentNote}</div>}
        <JobActions
          id={j.id} status={j.status} isBoater={isBoater} isPro={isPro} proUninsured={!!pro && !pro.insured} total={total}
          parts={j.parts.filter((p) => p.status !== "RECEIVED").map((p) => ({ id: p.id, part: p.part, status: p.status }))}
          changes={j.changes.filter((c) => c.status === "PENDING").map((c) => ({ id: c.id, text: c.text, amount: c.amount }))}
          partsOn={f.partsProtection || v.admin} changesOn={f.changeOrders || v.admin}
        />
      </aside>
    </div>
  );
}
