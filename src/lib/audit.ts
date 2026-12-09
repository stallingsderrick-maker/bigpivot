import { prisma } from "./prisma";

// Everything important is recorded so the Co-Pilot can look back over the whole history.
export async function audit(actor: string, action: string, entity = "", entityId = "", detail: Record<string, unknown> = {}) {
  try {
    await prisma.auditEvent.create({ data: { actor, action, entity, entityId, detailJson: JSON.stringify(detail) } });
  } catch {
    // never let logging break a user action
  }
}
