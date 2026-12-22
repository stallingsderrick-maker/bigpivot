import { prisma } from "../prisma";
import { getMarineFeatures } from "./features";
import { ensureMarineSamples } from "./samples";
import { sendMarine } from "./messages";

const day = 86_400_000;

// Runs with the main automation engine (every 5 minutes).
export async function runMarineAutomations(): Promise<string[]> {
  await ensureMarineSamples();
  const f = await getMarineFeatures();
  const done: string[] = [];
  const now = Date.now();

  // Parts protection: weekly updates required — reminder at 7 days, escalation at 14.
  if (f.partsProtection) {
    const parts = await prisma.marinePart.findMany({ where: { status: { not: "RECEIVED" } }, include: { job: true } });
    for (const p of parts) {
      const age = (now - p.lastUpdate.getTime()) / day;
      const pro = p.job.proId ? await prisma.marinePro.findUnique({ where: { id: p.job.proId } }) : null;
      const boater = await prisma.boater.findUnique({ where: { id: p.job.boaterId } });
      if (age >= 7 && pro && (await sendMarine({ to: `${pro.name} (${pro.phone})`, channel: "SMS", body: `Big Pivot Marine: please post an update on "${p.part}" for ${boater?.name ?? "your customer"} — no update in 7 days.`, dedupeKey: `part7:${p.id}:${p.lastUpdate.getTime()}` }))) {
        await prisma.marineUpdate.create({ data: { jobId: p.jobId, who: "Big Pivot Marine", text: `Reminder sent to the mechanic: no parts update in 7 days (${p.part}).` } });
        done.push(`parts reminder ${p.id}`);
      }
      if (age >= 14 && (await sendMarine({ to: "Admin team", channel: "EMAIL", subject: "Parts order stalled 14 days", body: `${p.part} at ${p.shop} (order ${p.orderNo || "n/a"}) for ${boater?.name ?? "a boater"} has had no update in 14 days.`, dedupeKey: `part14:${p.id}:${p.lastUpdate.getTime()}` }))) {
        if (boater) await sendMarine({ to: `${boater.name} (${boater.phone})`, channel: "SMS", body: `Big Pivot Marine: your part "${p.part}" is ${Math.floor(age)} days without an update. Our team is on it. You can call ${p.shop} directly, or cancel and get back any money not yet spent.`, dedupeKey: `part14b:${p.id}:${p.lastUpdate.getTime()}` });
        await prisma.marineUpdate.create({ data: { jobId: p.jobId, who: "Big Pivot Marine", text: "No parts update in 14 days — sent to the admin team. You can contact the shop directly or cancel unspent money." } });
        done.push(`parts escalation ${p.id}`);
      }
    }
  }

  // "On my way": 15 minutes past the ETA without arriving → nudge the mechanic and tell the boater.
  if (f.onMyWay) {
    const late = await prisma.marineJob.findMany({ where: { enRouteAt: { not: null }, arrivedAt: null, lateNotified: false, etaAt: { lt: new Date(now - 15 * 60_000) } } });
    for (const j of late) {
      const [pro, boater] = await Promise.all([j.proId ? prisma.marinePro.findUnique({ where: { id: j.proId } }) : null, prisma.boater.findUnique({ where: { id: j.boaterId } })]);
      if (pro) await sendMarine({ to: `${pro.name} (${pro.phone})`, channel: "SMS", body: `You're past your arrival time for "${j.symptom}". Please update your ETA in the app — the boater is waiting.` });
      if (boater) await sendMarine({ to: `${boater.name} (${boater.phone})`, channel: "SMS", body: `${pro?.name ?? "Your mechanic"} is running late. We've asked them for a new arrival time.` });
      await prisma.marineJob.update({ where: { id: j.id }, data: { lateNotified: true } });
      await prisma.marineUpdate.create({ data: { jobId: j.id, who: "Big Pivot Marine", text: "Mechanic is 15+ minutes past their arrival time — asked them for an update." } });
      done.push(`late arrival ${j.id}`);
    }
  }

  // Trips: if a boat hasn't checked in home by the return time, alert the organizer's emergency contact.
  if (f.trips) {
    const trips = await prisma.marineTrip.findMany({ where: { alerted: false, returnBy: { lt: new Date() } } });
    for (const t of trips) {
      const boats = JSON.parse(t.boatsJson) as { boat: string; captain: string; status: string }[];
      const late = boats.filter((b) => b.status === "OUT" || b.status === "ARRIVED");
      if (!late.length) continue;
      for (const b of late) {
        const capt = await prisma.boater.findFirst({ where: { name: b.captain } });
        await sendMarine({ to: capt?.emergencyPhone ? `${capt.emergencyName} (${capt.emergencyPhone})` : `${b.captain}'s emergency contact`, channel: "SMS", body: `Big Pivot Marine safety alert: ${b.captain} (${b.boat}) hasn't checked in home from "${t.name}" — expected back by ${t.returnBy.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}. Try calling them. If you can't reach them, call the Coast Guard (VHF 16) or 911.`, dedupeKey: `trip:${t.id}:${b.boat}` });
      }
      await prisma.marineTrip.update({ where: { id: t.id }, data: { alerted: true } });
      done.push(`trip overdue ${t.id}`);
    }
  }

  // Events: reminder to everyone going, the day before.
  if (f.events) {
    const soon = await prisma.marineEvent.findMany({ where: { startsAt: { gt: new Date(), lt: new Date(now + day) } } });
    for (const e of soon) {
      for (const r of (JSON.parse(e.rsvpsJson) as { name: string; status: string; bringing?: string }[]).filter((x) => x.status === "GOING")) {
        if (await sendMarine({ to: r.name, channel: "SMS", body: `Reminder: ${e.title} — ${e.startsAt.toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })} at ${e.place}.${r.bringing ? ` You're bringing: ${r.bringing}.` : ""}`, dedupeKey: `ev:${e.id}:${r.name}` })) done.push(`event reminder ${e.id}`);
      }
    }
  }
  return done;
}
