import { prisma } from "./prisma";
import { DEMO_BUYER_EMAIL, DEMO_CONTRACTOR_NAME } from "./constants";

// Demo identities behind the role bar. Swap for real auth (e.g. Auth.js) when going live.
export async function getDemoContractor() {
  return prisma.contractorProfile.findFirst({ where: { legalName: DEMO_CONTRACTOR_NAME } });
}
export async function getDemoBuyer() {
  return prisma.user.findUnique({ where: { email: DEMO_BUYER_EMAIL } });
}
