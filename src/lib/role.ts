import { cookies } from "next/headers";
import type { DemoRole } from "./constants";

export async function getRole(): Promise<DemoRole> {
  const c = await cookies();
  const v = c.get("bp_role")?.value;
  if (v === "CONTRACTOR" || v === "BUYER_MUNICIPAL" || v === "ADMIN") return v;
  return "PUBLIC";
}
