import { prisma } from "./prisma";

export async function setStatus(key: string, value: unknown) {
  const v = JSON.stringify(value);
  await prisma.systemStatus.upsert({ where: { key }, update: { value: v }, create: { key, value: v } });
}
export async function getStatus<T>(key: string): Promise<{ value: T; updatedAt: Date } | null> {
  const r = await prisma.systemStatus.findUnique({ where: { key } });
  if (!r) return null;
  try {
    return { value: JSON.parse(r.value) as T, updatedAt: r.updatedAt };
  } catch {
    return null;
  }
}
