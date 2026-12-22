import { cookies } from "next/headers";
import { prisma } from "../prisma";
import { getRole, isAdmin } from "../role";

export const SAMPLE_BOATER = "Sam Rivers";
export const SAMPLE_PRO = "Ray Dawson";

// Demo identities for the marine app (switch with the "Try it as" chips). Swap for real accounts at launch.
export async function getMarineViewer() {
  const jar = await cookies();
  const as = jar.get("bp_mrole")?.value === "PRO" ? "PRO" : "BOATER";
  const role = await getRole();
  const [boater, pro] = await Promise.all([
    prisma.boater.findFirst({ where: { name: SAMPLE_BOATER }, include: { boats: true } }),
    prisma.marinePro.findFirst({ where: { name: SAMPLE_PRO } }),
  ]);
  return { as: as as "BOATER" | "PRO", admin: isAdmin(role), superAdmin: role === "SUPER_ADMIN", boater, pro };
}
