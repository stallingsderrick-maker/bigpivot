import { prisma } from "./prisma";

export type NotifyInput = {
  audience: "SUPER_ADMIN" | "OPS_DIRECTOR" | "CONTRACTOR" | "BUYER";
  kind: string;
  title: string;
  body: string;
  link?: string;
  contractorId?: string;
  buyerId?: string;
  channels?: ("IN_APP" | "EMAIL" | "SMS")[];
  dedupeKey?: string; // prevents the same automated alert from firing twice
};

// Writes one row per channel. EMAIL/SMS are logged as SIMULATED until a provider
// (e.g. Resend / Twilio) is configured — see README "Going live".
export async function notify(n: NotifyInput) {
  const channels = n.channels ?? ["IN_APP"];
  let created = 0;
  for (const channel of channels) {
    const dedupeKey = n.dedupeKey ? `${n.dedupeKey}:${channel}` : undefined;
    if (dedupeKey && (await prisma.notification.findUnique({ where: { dedupeKey } }))) continue;
    await prisma.notification.create({
      data: {
        audience: n.audience, kind: n.kind, title: n.title, body: n.body, link: n.link, contractorId: n.contractorId,
        buyerId: n.buyerId, channel, dedupeKey, deliveryStatus: channel === "IN_APP" ? "SENT" : "SIMULATED",
      },
    });
    created++;
  }
  return created;
}
