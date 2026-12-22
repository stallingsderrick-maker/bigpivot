"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getMarineFeatures, isMarineFeature, setMarineFeatureFlag } from "@/lib/marine/features";
import { getMarineViewer } from "@/lib/marine/identity";
import { sendMarine } from "@/lib/marine/messages";
import { levelInfo, proLevel, rankCauses, SYMPTOMS, money } from "@/lib/marine/data";
import { requireRole } from "@/lib/role";
import { audit } from "@/lib/audit";

type R = { ok: true; id?: string } | { ok: false; error: string };
const clean = (s: unknown, n = 500) => String(s ?? "").trim().slice(0, n);
const int = (v: unknown, max = 1_000_000) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
const touch = (...p: string[]) => p.forEach((x) => revalidatePath(x));
async function note(jobId: string, who: string, text: string) {
  await prisma.marineUpdate.create({ data: { jobId, who, text } });
  await prisma.marineJob.update({ where: { id: jobId }, data: { lastUpdateAt: new Date() } });
}
async function asBoater() { const v = await getMarineViewer(); if (v.as !== "BOATER" || !v.boater) throw new Error("Switch to the boater view."); return v.boater; }
async function asPro() { const v = await getMarineViewer(); if (v.as !== "PRO" || !v.pro) throw new Error("Switch to the mechanic view."); return v.pro; }
const safe = async (fn: () => Promise<R>): Promise<R> => { try { return await fn(); } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." }; } };

// ---------------------------------------------------------------- admin switches
export async function setMarineFeature(key: string, enabled: boolean) {
  await requireRole("SUPER_ADMIN");
  if (!isMarineFeature(key)) return { ok: false as const, error: "Unknown feature." };
  await setMarineFeatureFlag(key, enabled);
  await audit("Derrick", "marine.feature", "FeatureRollout", `marine.${key}`, { enabled });
  revalidatePath("/marine", "layout"); revalidatePath("/admin");
  return { ok: true as const };
}

// ---------------------------------------------------------------- boater: book a diagnostic
export async function bookDiagnostic(input: { symptom: string; details: string; location: string; release: string; yes?: string[] }): Promise<R> {
  return safe(async () => {
    const b = await asBoater();
    const f = await getMarineFeatures();
    const boat = (await prisma.boat.findFirst({ where: { boaterId: b.id } }));
    const s = SYMPTOMS.find((x) => x.key === input.symptom || x.label === input.symptom);
    const fav = f.favorites && input.release === "FAVORITES" && (JSON.parse(b.favoritesJson) as string[]).length > 0;
    const likely = s ? rankCauses(s, input.yes ?? []).slice(0, 2).map((c) => c.name).join("; ") : "";
    const job = await prisma.marineJob.create({ data: {
      boaterId: b.id, boatId: boat?.id, symptom: s?.label ?? (clean(input.symptom, 120) || "Needs a look"),
      details: clean([input.details, likely && `Checker's likely causes: ${likely}`].filter(Boolean).join("\n"), 1500),
      location: clean(input.location, 200) || boat?.keptAt || "", release: fav ? "FAVORITES" : "EVERYONE",
      opensToAllAt: fav ? new Date(Date.now() + 18 * 3_600_000) : null, diagFee: 125,
    } });
    await note(job.id, b.name, fav ? "Booked a diagnostic — sent to my favorite mechanics first (opens to everyone in 18 hours)." : "Booked a diagnostic — open to all matching mechanics.");
    const pros = fav ? await prisma.marinePro.findMany({ where: { id: { in: JSON.parse(b.favoritesJson) as string[] } } }) : await prisma.marinePro.findMany({ where: { tradesJson: { contains: "Engine mechanic" } } });
    for (const p of pros) await sendMarine({ to: `${p.name} (${p.phone})`, channel: "SMS", body: `New Big Pivot Marine job${fav ? " (you're a favorite — first look)" : ""}: ${job.symptom} at ${job.location}. Open the app to take it.` });
    touch("/marine/jobs");
    return { ok: true, id: job.id };
  });
}

// ---------------------------------------------------------------- mechanic: take, diagnose, quote
export async function takeJob(jobId: string): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.status !== "REQUESTED" || j.proId) throw new Error("Someone already took this job.");
    await prisma.marineJob.update({ where: { id: jobId }, data: { proId: p.id, status: "DIAG_BOOKED", paymentNote: `Diagnostic fee ${money(j.diagFee)} held.` } });
    await note(jobId, p.name, `I'll come take a look. Diagnostic fee ${money(j.diagFee)} is held until I post findings.`);
    const b = await prisma.boater.findUnique({ where: { id: j.boaterId } });
    if (b) await sendMarine({ to: `${b.name} (${b.phone})`, channel: "SMS", body: `${p.name} (${p.business}) is coming to diagnose "${j.symptom}".` });
    touch(`/marine/jobs/${jobId}`, "/marine/jobs");
    return { ok: true };
  });
}

export async function postQuote(jobId: string, q: { diagnosis: string; labor: number; parts: number; notes: string }): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.proId !== p.id) throw new Error("This isn't your job.");
    const total = int(q.labor) + int(q.parts);
    const cap = levelInfo(proLevel(p)).cap;
    if (cap && total > cap) throw new Error(`Your level (${levelInfo(proLevel(p)).label}) can quote up to ${money(cap)}. Level up (add a business registration or insurance) or refer the job to an Insured Pro.`);
    await prisma.marineJob.update({ where: { id: jobId }, data: { status: "QUOTED", diagnosis: clean(q.diagnosis, 1000), quoteLabor: int(q.labor), quoteParts: int(q.parts), quoteNotes: clean(q.notes, 1000), paymentNote: `Diagnostic fee ${money(j.diagFee)} paid to ${p.name}.` } });
    await note(jobId, p.name, `Diagnosis posted with a ${money(total)} quote (labor ${money(int(q.labor))}, parts ${money(int(q.parts))}).`);
    const b = await prisma.boater.findUnique({ where: { id: j.boaterId } });
    if (b) await sendMarine({ to: `${b.name} (${b.phone})`, channel: "SMS", body: `Your quote is ready: ${money(total)} for "${j.symptom}". Approve or decline in the app.` });
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

// ---------------------------------------------------------------- boater: approve / decline
export async function approveQuote(jobId: string, uninsuredAck: boolean): Promise<R> {
  return safe(async () => {
    const b = await asBoater();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.boaterId !== b.id || j.status !== "QUOTED") throw new Error("Nothing to approve.");
    const p = j.proId ? await prisma.marinePro.findUnique({ where: { id: j.proId } }) : null;
    if (p && !p.insured && !uninsuredAck) throw new Error("Please confirm you understand this mechanic has no insurance on file.");
    const total = j.quoteLabor + j.quoteParts;
    await prisma.marineJob.update({ where: { id: jobId }, data: { status: "IN_PROGRESS", uninsuredAck: p ? !p.insured : false, paymentNote: `Repair ${money(total)} held. Parts are paid straight to the shop; labor is released after you approve the work.` } });
    await note(jobId, b.name, `Approved the ${money(total)} quote${p && !p.insured ? " (acknowledged: no insurance on file)" : ""}. Repair money is held.`);
    if (p) await sendMarine({ to: `${p.name} (${p.phone})`, channel: "SMS", body: `Quote approved: ${money(total)} for "${j.symptom}". Money is held — go ahead.` });
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

export async function declineQuote(jobId: string): Promise<R> {
  return safe(async () => {
    const b = await asBoater();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.boaterId !== b.id || j.status !== "QUOTED") throw new Error("Nothing to decline.");
    await prisma.marineJob.update({ where: { id: jobId }, data: { status: "DECLINED", paymentNote: `Quote declined. The mechanic keeps the ${money(j.diagFee)} diagnostic fee.` } });
    await note(jobId, b.name, "Declined the quote. The diagnostic fee goes to the mechanic for their time.");
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

export async function requestSecondOpinion(jobId: string): Promise<R> {
  return safe(async () => {
    const b = await asBoater();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.boaterId !== b.id) throw new Error("Not your job.");
    const second = await prisma.marineJob.create({ data: { boaterId: b.id, boatId: j.boatId, symptom: j.symptom, details: `Second opinion on: ${j.diagnosis}`.slice(0, 1500), location: j.location, release: "EVERYONE", diagFee: j.diagFee } });
    await note(jobId, b.name, "Asked for a second opinion before deciding.");
    await note(second.id, b.name, "Second-opinion diagnostic requested.");
    touch("/marine/jobs");
    return { ok: true, id: second.id };
  });
}

// ---------------------------------------------------------------- mechanic: parts, updates, change orders, done
export async function addPart(jobId: string, x: { part: string; shop: string; orderNo: string; amount: number; etaDays: number }): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.proId !== p.id || j.status !== "IN_PROGRESS") throw new Error("Parts can be added once the quote is approved.");
    if (!clean(x.part) || !clean(x.shop)) throw new Error("Add the part and the shop.");
    await prisma.marinePart.create({ data: { jobId, part: clean(x.part, 160), shop: clean(x.shop, 120), orderNo: clean(x.orderNo, 60), amount: int(x.amount, 100000), eta: new Date(Date.now() + int(x.etaDays, 120) * 86_400_000), paidTo: clean(x.shop, 120) } });
    await note(jobId, p.name, `Ordered ${clean(x.part, 160)} from ${clean(x.shop, 120)}${x.orderNo ? ` (order ${clean(x.orderNo, 60)})` : ""}. Big Pivot paid the shop ${money(int(x.amount, 100000))} directly.`);
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

export async function updatePart(partId: string, status: string, text: string): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const part = await prisma.marinePart.findUniqueOrThrow({ where: { id: partId }, include: { job: true } });
    if (part.job.proId !== p.id) throw new Error("Not your job.");
    const st = ["ORDERED", "AT_SHOP", "READY", "RECEIVED"].includes(status) ? status : part.status;
    await prisma.marinePart.update({ where: { id: partId }, data: { status: st, lastUpdate: new Date() } });
    await note(part.jobId, p.name, `${part.part}: ${st.replace("_", " ").toLowerCase()}${clean(text) ? ` — ${clean(text)}` : ""}`);
    touch(`/marine/jobs/${part.jobId}`);
    return { ok: true };
  });
}

export async function postUpdate(jobId: string, text: string): Promise<R> {
  return safe(async () => {
    const v = await getMarineViewer();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    const who = v.as === "PRO" && v.pro?.id === j.proId ? v.pro.name : v.boater?.id === j.boaterId ? v.boater.name : null;
    if (!who) throw new Error("Not your job.");
    if (!clean(text)) throw new Error("Write an update.");
    await note(jobId, who, clean(text, 800));
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

export async function addChangeOrder(jobId: string, text: string, amount: number): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.proId !== p.id || j.status !== "IN_PROGRESS") throw new Error("Change orders are for jobs in progress.");
    await prisma.marineChange.create({ data: { jobId, text: clean(text, 600), amount: int(amount, 100000) } });
    await note(jobId, p.name, `Found something extra: ${clean(text, 600)} (${money(int(amount, 100000))}). Waiting for the boater's OK — no extra work until then.`);
    const b = await prisma.boater.findUnique({ where: { id: j.boaterId } });
    if (b) await sendMarine({ to: `${b.name} (${b.phone})`, channel: "SMS", body: `Change order on "${j.symptom}": ${clean(text, 200)} — ${money(int(amount, 100000))}. Approve or decline in the app.` });
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

export async function decideChangeOrder(changeId: string, approve: boolean): Promise<R> {
  return safe(async () => {
    const b = await asBoater();
    const c = await prisma.marineChange.findUniqueOrThrow({ where: { id: changeId }, include: { job: true } });
    if (c.job.boaterId !== b.id || c.status !== "PENDING") throw new Error("Nothing to decide.");
    await prisma.marineChange.update({ where: { id: changeId }, data: { status: approve ? "APPROVED" : "DECLINED" } });
    if (approve) await prisma.marineJob.update({ where: { id: c.jobId }, data: { quoteLabor: { increment: c.amount } } });
    await note(c.jobId, b.name, `${approve ? "Approved" : "Declined"} the change order (${money(c.amount)}).`);
    touch(`/marine/jobs/${c.jobId}`);
    return { ok: true };
  });
}

export async function markDone(jobId: string): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId }, include: { parts: true } });
    if (j.proId !== p.id || j.status !== "IN_PROGRESS") throw new Error("Only jobs in progress can be marked done.");
    await prisma.marinePart.updateMany({ where: { jobId, status: { not: "RECEIVED" } }, data: { status: "RECEIVED", lastUpdate: new Date() } });
    await prisma.marineJob.update({ where: { id: jobId }, data: { status: "AWAITING_APPROVAL" } });
    await note(jobId, p.name, "Work is done — before/after photos attached. Please inspect and approve.");
    const b = await prisma.boater.findUnique({ where: { id: j.boaterId } });
    if (b) await sendMarine({ to: `${b.name} (${b.phone})`, channel: "SMS", body: `"${j.symptom}" is done. Please check the work and approve payment in the app.` });
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

// ---------------------------------------------------------------- boater: finish, rate, dispute
export async function completeJob(jobId: string, x: { fixedIt: boolean; rating: number; review: string }): Promise<R> {
  return safe(async () => {
    const b = await asBoater();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId }, include: { parts: true } });
    if (j.boaterId !== b.id || j.status !== "AWAITING_APPROVAL") throw new Error("Nothing to approve yet.");
    const stars = Math.max(1, Math.min(5, int(x.rating, 5)));
    await prisma.marineJob.update({ where: { id: jobId }, data: { status: "COMPLETED", fixedIt: !!x.fixedIt, rating: stars, review: clean(x.review, 600), paymentNote: `Paid. ${money(j.quoteLabor)} labor released to the mechanic (minus the platform fee); parts were paid to the shop.` } });
    if (j.proId) {
      const p = await prisma.marinePro.findUniqueOrThrow({ where: { id: j.proId } });
      const stalled = j.parts.some((pt) => pt.eta && pt.lastUpdate.getTime() - pt.eta.getTime() > 7 * 86_400_000)
        || (!!j.etaAt && (j.arrivedAt ? j.arrivedAt.getTime() : Date.now()) - j.etaAt.getTime() > 15 * 60_000); // late parts or a late arrival
      await prisma.marinePro.update({ where: { id: p.id }, data: {
        jobsDone: { increment: 1 }, fixAnswers: { increment: 1 }, fixedRight: { increment: x.fixedIt ? 1 : 0 }, onTimeJobs: { increment: stalled ? 0 : 1 },
        reviews: { increment: 1 }, rating: Math.round(((p.rating * p.reviews + stars) / (p.reviews + 1)) * 10) / 10,
      } });
    }
    await note(jobId, b.name, `Approved the work: ${stars}★${x.fixedIt ? ", problem fixed" : ", problem NOT fixed — 30-day fix-it-right guarantee applies"}.`);
    touch(`/marine/jobs/${jobId}`, "/marine/pros");
    return { ok: true };
  });
}

export async function disputeJob(jobId: string, reason: string): Promise<R> {
  return safe(async () => {
    const b = await asBoater();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.boaterId !== b.id || !["IN_PROGRESS", "AWAITING_APPROVAL"].includes(j.status)) throw new Error("This job can't be disputed now.");
    if (!clean(reason)) throw new Error("Say what's wrong.");
    await prisma.marineJob.update({ where: { id: jobId }, data: { status: "DISPUTED", paymentNote: "Payment frozen while the admin team reviews both sides." } });
    await note(jobId, b.name, `Flagged a problem: ${clean(reason, 600)}. Payment is frozen.`);
    await sendMarine({ to: "Admin team", channel: "EMAIL", subject: "Marine dispute", body: `${b.name} disputed "${j.symptom}": ${clean(reason, 600)}` });
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

export async function toggleFavorite(proId: string): Promise<R> {
  return safe(async () => {
    const b = await asBoater();
    const favs = JSON.parse(b.favoritesJson) as string[];
    const next = favs.includes(proId) ? favs.filter((x) => x !== proId) : [...favs, proId];
    await prisma.boater.update({ where: { id: b.id }, data: { favoritesJson: JSON.stringify(next) } });
    touch("/marine/pros");
    return { ok: true };
  });
}

// ---------------------------------------------------------------- "On my way": ETA + live location (1 hour, opt-in)
const LOC_WINDOW = 60 * 60_000;
export async function startOnMyWay(jobId: string, minutes: number): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.proId !== p.id || !["DIAG_BOOKED", "IN_PROGRESS"].includes(j.status)) throw new Error("Not available for this job.");
    const mins = Math.max(5, Math.min(240, int(minutes, 240)));
    const eta = new Date(Date.now() + mins * 60_000);
    await prisma.marineJob.update({ where: { id: jobId }, data: { etaAt: eta, enRouteAt: new Date(), arrivedAt: null, lateNotified: false, locLat: null, locLng: null, locAt: null } });
    const t = eta.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    await note(jobId, p.name, `On my way — arriving about ${t}.`);
    const b = await prisma.boater.findUnique({ where: { id: j.boaterId } });
    if (b) await sendMarine({ to: `${b.name} (${b.phone})`, channel: "SMS", body: `${p.name} is on the way for "${j.symptom}" — arriving about ${t}. Track them in the app.` });
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

export async function updateEta(jobId: string, minutes: number): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.proId !== p.id || !j.enRouteAt || j.arrivedAt) throw new Error("Not on the way to this job.");
    const eta = new Date(Date.now() + Math.max(5, Math.min(240, int(minutes, 240))) * 60_000);
    await prisma.marineJob.update({ where: { id: jobId }, data: { etaAt: eta, lateNotified: false } });
    const t = eta.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    await note(jobId, p.name, `Updated arrival time: about ${t}.`);
    const b = await prisma.boater.findUnique({ where: { id: j.boaterId } });
    if (b) await sendMarine({ to: `${b.name} (${b.phone})`, channel: "SMS", body: `${p.name} updated their arrival: about ${t}.` });
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

export async function shareLocation(jobId: string, lat: number, lng: number): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.proId !== p.id || !j.enRouteAt || j.arrivedAt || Date.now() - j.enRouteAt.getTime() > LOC_WINDOW) throw new Error("Location sharing has ended.");
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error("Bad location.");
    await prisma.marineJob.update({ where: { id: jobId }, data: { locLat: Math.round(lat * 1e5) / 1e5, locLng: Math.round(lng * 1e5) / 1e5, locAt: new Date() } });
    return { ok: true };
  });
}

export async function markArrived(jobId: string): Promise<R> {
  return safe(async () => {
    const p = await asPro();
    const j = await prisma.marineJob.findUniqueOrThrow({ where: { id: jobId } });
    if (j.proId !== p.id || !j.enRouteAt || j.arrivedAt) throw new Error("Not on the way to this job.");
    const late = j.etaAt ? Math.round((Date.now() - j.etaAt.getTime()) / 60_000) : 0;
    await prisma.marineJob.update({ where: { id: jobId }, data: { arrivedAt: new Date(), locLat: null, locLng: null, locAt: null } });
    await note(jobId, p.name, late > 15 ? `Arrived (${late} minutes later than estimated).` : "Arrived.");
    touch(`/marine/jobs/${jobId}`);
    return { ok: true };
  });
}

// ---------------------------------------------------------------- Boat Helper chat
export async function askBoatHelper(history: { role: "user" | "assistant"; text: string }[]) {
  const { boatHelperReply } = await import("@/lib/marine/helper");
  const h = history.filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string").slice(-12).map((m) => ({ role: m.role, text: m.text.slice(0, 2000) }));
  if (!h.length || h.at(-1)!.role !== "user") return { text: "Ask me anything about your boat.", mode: "basic" as const };
  return boatHelperReply(h);
}

// ================================================================ PHASE 2 — community, events, trips
type Member = { name: string; phone?: string };
type Rsvp = { name: string; status: string; bringing?: string };
type Item = { item: string; claimedBy: string };
type TripBoat = { boat: string; captain: string; status: string; at?: string };
async function viewerName() { const v = await getMarineViewer(); const n = v.as === "PRO" ? v.pro?.name : v.boater?.name; if (!n) throw new Error("Sign in first."); return { name: n, phone: v.as === "PRO" ? v.pro?.phone : v.boater?.phone, admin: v.admin }; }
async function need(key: Parameters<typeof isMarineFeature>[0]) {
  const f = await getMarineFeatures(); const v = await getMarineViewer();
  if (!isMarineFeature(key) || (!f[key] && !v.admin)) throw new Error("That feature isn't turned on yet.");
  return f;
}
const parse = <T,>(s: string, d: T): T => { try { return JSON.parse(s) as T; } catch { return d; } };

export async function createGroup(x: { name: string; description: string; privacy: string }): Promise<R> {
  return safe(async () => {
    await need("groups");
    const me = await viewerName();
    if (clean(x.name, 80).length < 3) throw new Error("Give the group a name.");
    const g = await prisma.marineGroup.create({ data: { name: clean(x.name, 80), description: clean(x.description, 300), privacy: x.privacy === "PRIVATE" ? "PRIVATE" : "PUBLIC", owner: me.name, members: JSON.stringify([{ name: me.name, phone: me.phone ?? "" }]) } });
    touch("/marine/community");
    return { ok: true, id: g.id };
  });
}

export async function joinGroup(groupId: string): Promise<R> {
  return safe(async () => {
    await need("groups");
    const me = await viewerName();
    const g = await prisma.marineGroup.findUniqueOrThrow({ where: { id: groupId } });
    const m = parse<Member[]>(g.members, []);
    if (!m.some((x) => x.name === me.name)) {
      if (g.privacy === "PRIVATE") { await sendMarine({ to: g.owner, channel: "IN_APP", body: `${me.name} asked to join "${g.name}".` }); return { ok: true }; }
      m.push({ name: me.name, phone: me.phone ?? "" });
      await prisma.marineGroup.update({ where: { id: groupId }, data: { members: JSON.stringify(m) } });
    }
    touch(`/marine/community/${groupId}`, "/marine/community");
    return { ok: true };
  });
}

export async function postToCommunity(x: { groupId?: string; scope: string; marina?: string; kind: string; body: string; textAll?: boolean }): Promise<R> {
  return safe(async () => {
    const f = await getMarineFeatures();
    const me = await viewerName();
    const scope = ["GROUP", "MARINA", "PUBLIC"].includes(x.scope) ? x.scope : "PUBLIC";
    const kind = ["HELP", "QUESTION", "TRIP", "EVENT", "FORSALE", "CHAT"].includes(x.kind) ? x.kind : "QUESTION";
    if (kind === "HELP" && !f.dockNeighbors && !me.admin) throw new Error("Help requests aren't turned on yet.");
    if (scope === "GROUP" && !f.groups && !me.admin) throw new Error("Groups aren't turned on yet.");
    if (!clean(x.body)) throw new Error("Write something.");
    const g = x.groupId ? await prisma.marineGroup.findUnique({ where: { id: x.groupId } }) : null;
    if (scope === "GROUP" && g && g.privacy === "PRIVATE" && !parse<Member[]>(g.members, []).some((m) => m.name === me.name)) throw new Error("Join this group to post.");
    const post = await prisma.marinePost.create({ data: { groupId: g?.id ?? null, scope, marina: clean(x.marina ?? g?.marina ?? "", 120), kind, author: me.name, body: clean(x.body, 1500) } });
    // Group text: send the message to every member's phone (simulated until SMS is connected).
    if (x.textAll && g && (f.groupTexts || me.admin)) {
      for (const m of parse<Member[]>(g.members, []).filter((m) => m.name !== me.name)) {
        await sendMarine({ to: m.phone ? `${m.name} (${m.phone})` : m.name, channel: "SMS", body: `[${g.name}] ${me.name}: ${clean(x.body, 300)}` });
      }
    }
    // Dock Neighbors: help requests ping people at the same marina.
    if (kind === "HELP" && (f.dockNeighbors || me.admin)) {
      const marinaGroup = await prisma.marineGroup.findFirst({ where: { marina: post.marina || undefined, NOT: { marina: "" } } });
      for (const m of parse<Member[]>(marinaGroup?.members ?? "[]", []).filter((m) => m.name !== me.name)) await sendMarine({ to: m.name, channel: "IN_APP", body: `Help needed at ${post.marina || "the lake"}: ${clean(x.body, 200)}` });
    }
    touch("/marine/community", g ? `/marine/community/${g.id}` : "/marine/community");
    return { ok: true, id: post.id };
  });
}

export async function replyToPost(postId: string, text: string): Promise<R> {
  return safe(async () => {
    const me = await viewerName();
    if (!clean(text)) throw new Error("Write a reply.");
    const p = await prisma.marinePost.findUniqueOrThrow({ where: { id: postId } });
    const replies = parse<{ author: string; text: string; at: string }[]>(p.replies, []);
    replies.push({ author: me.name, text: clean(text, 800), at: new Date().toISOString() });
    await prisma.marinePost.update({ where: { id: postId }, data: { replies: JSON.stringify(replies.slice(-50)) } });
    touch("/marine/community", p.groupId ? `/marine/community/${p.groupId}` : "/marine/community");
    return { ok: true };
  });
}

export async function createEvent(x: { title: string; date: string; time: string; place: string; groupId?: string; description: string; items: string }): Promise<R> {
  return safe(async () => {
    await need("events");
    const me = await viewerName();
    const startsAt = new Date(`${x.date}T${x.time || "12:00"}`);
    if (!clean(x.title) || isNaN(startsAt.getTime())) throw new Error("Add a title and a date.");
    const isMain = !x.groupId;
    if (isMain && !me.admin) throw new Error("Only the admin team adds main calendar events — post it in a group instead.");
    const items = clean(x.items, 400).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20).map((item) => ({ item, claimedBy: "" }));
    const e = await prisma.marineEvent.create({ data: { title: clean(x.title, 120), startsAt, place: clean(x.place, 120), kind: isMain ? "MAIN" : "GROUP", groupId: x.groupId || null, description: clean(x.description, 600), rsvpsJson: JSON.stringify([{ name: me.name, status: "GOING", bringing: "" }]), bringJson: JSON.stringify(items) } });
    if (x.groupId) {
      const g = await prisma.marineGroup.findUnique({ where: { id: x.groupId } });
      for (const m of parse<Member[]>(g?.members ?? "[]", []).filter((m) => m.name !== me.name)) await sendMarine({ to: m.phone ? `${m.name} (${m.phone})` : m.name, channel: "SMS", body: `[${g?.name}] ${me.name} is planning "${e.title}" on ${startsAt.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}. Are you in? RSVP in the app.` });
    }
    touch("/marine/events", x.groupId ? `/marine/community/${x.groupId}` : "/marine/events");
    return { ok: true, id: e.id };
  });
}

export async function rsvpEvent(eventId: string, status: string, bringing: string): Promise<R> {
  return safe(async () => {
    await need("events");
    const me = await viewerName();
    const e = await prisma.marineEvent.findUniqueOrThrow({ where: { id: eventId } });
    const r = parse<Rsvp[]>(e.rsvpsJson, []).filter((x) => x.name !== me.name);
    r.push({ name: me.name, status: ["GOING", "MAYBE", "NO"].includes(status) ? status : "GOING", bringing: clean(bringing, 80) });
    await prisma.marineEvent.update({ where: { id: eventId }, data: { rsvpsJson: JSON.stringify(r) } });
    touch("/marine/events");
    return { ok: true };
  });
}

export async function claimBringItem(eventId: string, item: string, add = false): Promise<R> {
  return safe(async () => {
    await need("bringList");
    const me = await viewerName();
    const e = await prisma.marineEvent.findUniqueOrThrow({ where: { id: eventId } });
    const list = parse<Item[]>(e.bringJson, []);
    const name = clean(item, 60);
    if (!name) throw new Error("Name the item.");
    const found = list.find((i) => i.item.toLowerCase() === name.toLowerCase());
    if (found) found.claimedBy = found.claimedBy === me.name ? "" : found.claimedBy || me.name;
    else if (add) list.push({ item: name, claimedBy: "" });
    await prisma.marineEvent.update({ where: { id: eventId }, data: { bringJson: JSON.stringify(list.slice(0, 30)) } });
    touch("/marine/events");
    return { ok: true };
  });
}

export async function createTrip(x: { name: string; date: string; time: string; returnTime: string; stops: string; groupId?: string; boat: string }): Promise<R> {
  return safe(async () => {
    await need("trips");
    const me = await viewerName();
    const date = new Date(`${x.date}T${x.time || "12:00"}`);
    const returnBy = new Date(`${x.date}T${x.returnTime || "21:00"}`);
    if (!clean(x.name) || isNaN(date.getTime()) || isNaN(returnBy.getTime())) throw new Error("Add a name, date and return time.");
    const t = await prisma.marineTrip.create({ data: { name: clean(x.name, 120), date, returnBy, groupId: x.groupId || null, organizer: me.name, stopsJson: JSON.stringify(clean(x.stops, 400).split(/,|→/).map((s) => s.trim()).filter(Boolean).slice(0, 10)), boatsJson: JSON.stringify([{ boat: clean(x.boat, 60) || "My boat", captain: me.name, status: "PLANNED" }]) } });
    touch("/marine/trips");
    return { ok: true, id: t.id };
  });
}

export async function joinTrip(tripId: string, boat: string): Promise<R> {
  return safe(async () => {
    await need("trips");
    const me = await viewerName();
    const t = await prisma.marineTrip.findUniqueOrThrow({ where: { id: tripId } });
    const boats = parse<TripBoat[]>(t.boatsJson, []);
    if (!boats.some((b) => b.captain === me.name)) boats.push({ boat: clean(boat, 60) || "My boat", captain: me.name, status: "PLANNED" });
    await prisma.marineTrip.update({ where: { id: tripId }, data: { boatsJson: JSON.stringify(boats) } });
    touch(`/marine/trips/${tripId}`);
    return { ok: true };
  });
}

export async function tripCheckIn(tripId: string, status: string): Promise<R> {
  return safe(async () => {
    await need("trips");
    const me = await viewerName();
    const t = await prisma.marineTrip.findUniqueOrThrow({ where: { id: tripId } });
    const boats = parse<TripBoat[]>(t.boatsJson, []);
    const mine = boats.find((b) => b.captain === me.name);
    if (!mine) throw new Error("Join the trip first.");
    mine.status = ["OUT", "ARRIVED", "HOME"].includes(status) ? status : mine.status;
    mine.at = new Date().toISOString();
    await prisma.marineTrip.update({ where: { id: tripId }, data: { boatsJson: JSON.stringify(boats) } });
    const label = { OUT: "left the dock", ARRIVED: "arrived", HOME: "is back home safe" }[mine.status] ?? mine.status;
    for (const b of boats.filter((b) => b.captain !== me.name)) await sendMarine({ to: b.captain, channel: "IN_APP", body: `${me.name} (${mine.boat}) ${label} — ${t.name}.` });
    touch(`/marine/trips/${tripId}`);
    return { ok: true };
  });
}

// ---------------------------------------------------------------- event & fun services: request a booking from a specific pro
export async function requestService(proId: string, x: { date: string; details: string }): Promise<R> {
  return safe(async () => {
    await need("funServices");
    const b = await asBoater();
    const p = await prisma.marinePro.findUniqueOrThrow({ where: { id: proId } });
    const trade = (JSON.parse(p.tradesJson) as string[])[0] ?? "Service";
    const when = x.date ? new Date(`${x.date}T12:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) : "date to be set";
    const job = await prisma.marineJob.create({ data: { boaterId: b.id, proId: p.id, symptom: `Booking: ${trade}`, details: clean(`${when}. ${x.details}`, 1500), location: b.boats?.[0]?.keptAt ?? "", status: "DIAG_BOOKED", release: "EVERYONE", diagFee: 0, paymentNote: "No charge until you approve the quote." } });
    await note(job.id, b.name, `Requested ${trade.toLowerCase()} from ${p.business} for ${when}.`);
    await sendMarine({ to: `${p.name} (${p.phone})`, channel: "SMS", body: `New booking request: ${trade} for ${when}. Send a quote in the app.` });
    touch("/marine/jobs");
    return { ok: true, id: job.id };
  });
}
