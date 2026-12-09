import { createHmac, timingSafeEqual } from "node:crypto";

// Signed session cookie for privileged roles (SUPER_ADMIN / OPS_DIRECTOR).
// Format: role.expiresMs.signature
export const SESSION_COOKIE = "bp_session";
const DEFAULT_SECRET = "bigpivot-demo-secret-change-me";

export const PRIVILEGED = {
  SUPER_ADMIN: { name: "Derrick", title: "Super Admin", envPassword: "SUPER_ADMIN_PASSWORD", defaultPassword: "derrick-demo" },
  OPS_DIRECTOR: { name: "Regina", title: "Ops Director", envPassword: "OPS_DIRECTOR_PASSWORD", defaultPassword: "regina-demo" },
} as const;
export type PrivilegedRole = keyof typeof PRIVILEGED;

const secret = () => process.env.SESSION_SECRET || DEFAULT_SECRET;
export const usingDefaultCredentials = () =>
  !process.env.SESSION_SECRET || !process.env.SUPER_ADMIN_PASSWORD || !process.env.OPS_DIRECTOR_PASSWORD;

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createSessionToken(role: PrivilegedRole, days = 7) {
  const payload = `${role}.${Date.now() + days * 86_400_000}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): PrivilegedRole | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [role, exp, sig] = parts;
  const expected = sign(`${role}.${exp}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) < Date.now()) return null;
  return role === "SUPER_ADMIN" || role === "OPS_DIRECTOR" ? role : null;
}

export function checkPassword(role: PrivilegedRole, password: string) {
  const def = PRIVILEGED[role];
  const expected = process.env[def.envPassword] || def.defaultPassword;
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
