import { prisma } from "./prisma";

// Regina's admin login stays switched off until Derrick turns it on from the Architect drawer.
const KEY = "reginaAccess";

export async function reginaEnabled() {
  const r = await prisma.featureRollout.findUnique({ where: { key: KEY } }).catch(() => null);
  return !!r?.enabled;
}

export async function setReginaEnabled(enabled: boolean) {
  await prisma.featureRollout.upsert({ where: { key: KEY }, update: { enabled }, create: { key: KEY, enabled } });
}
