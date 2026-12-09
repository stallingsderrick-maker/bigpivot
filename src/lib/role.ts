import { cookies } from "next/headers";
import type { DemoRole } from "./constants";
import { SESSION_COOKIE, verifySessionToken } from "./session";
import { canUseModule, type ModuleKey } from "./rollouts";
import { reginaEnabled } from "./access";

// Privileged roles come only from a signed session (password login).
// Public demo roles (visitor / contractor / buyer) come from the demo bar cookie.
export async function getRole(): Promise<DemoRole> {
  const c = await cookies();
  const priv = verifySessionToken(c.get(SESSION_COOKIE)?.value);
  // Regina's session only counts once Derrick has switched her access on
  if (priv === "SUPER_ADMIN" || (priv === "OPS_DIRECTOR" && (await reginaEnabled()))) return priv;
  const v = c.get("bp_role")?.value;
  if (v === "CONTRACTOR" || v === "BUYER_MUNICIPAL") return v;
  return "PUBLIC";
}

export async function requireRole(...roles: DemoRole[]) {
  const r = await getRole();
  if (!roles.includes(r)) throw new Error(`This action requires: ${roles.join(" or ")}`);
  return r;
}

export async function requireModule(key: ModuleKey) {
  const r = await getRole();
  if (!(await canUseModule(r, key))) throw new Error("Not available.");
  return r;
}

export const isAdmin = (r: DemoRole) => r === "SUPER_ADMIN" || r === "OPS_DIRECTOR";
