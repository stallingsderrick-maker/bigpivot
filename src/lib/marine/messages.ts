import { prisma } from "../prisma";

// Logs every marine text/email. Delivery is simulated until an SMS/email provider is connected.
export async function sendMarine(m: { to: string; channel: "SMS" | "EMAIL" | "IN_APP"; subject?: string; body: string; dedupeKey?: string }) {
  if (m.dedupeKey && (await prisma.marineMessage.findUnique({ where: { dedupeKey: m.dedupeKey } }))) return false;
  await prisma.marineMessage.create({ data: { to: m.to.slice(0, 120), channel: m.channel, subject: (m.subject ?? "").slice(0, 160), body: m.body.slice(0, 1200), status: m.channel === "IN_APP" ? "SENT" : "SIMULATED", dedupeKey: m.dedupeKey } });
  return true;
}
