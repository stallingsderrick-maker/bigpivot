// "No Jack Legs" hard quality gate.
export type GateInput = {
  entityType: string;
  einMasked: string;
  w9OnFile: boolean;
  bankNameMatch: boolean;
  laraLicenseNumber: string;
  laraVerified: boolean;
  glCoverageAmount: number;
  glExpiresAt: Date | string;
  net45Capacity: boolean;
};

export const MIN_GL = 1_000_000;

export function gateChecks(c: GateInput) {
  const glExp = new Date(c.glExpiresAt);
  return [
    { key: "entity", label: "LLC or Corporation (no sole proprietors)", pass: ["LLC", "CORPORATION", "S_CORP"].includes(c.entityType) },
    { key: "ein", label: "EIN on file (stored masked)", pass: /\d{4}$/.test(c.einMasked) },
    { key: "w9", label: "W-9 (Rev. March 2024) on file", pass: c.w9OnFile },
    { key: "bank", label: "Business bank account matches legal/DBA name", pass: c.bankNameMatch },
    { key: "lara", label: "Michigan LARA trade license verified", pass: !!c.laraLicenseNumber && c.laraVerified },
    { key: "gl", label: "$1M+ General Liability ACORD 25 (unexpired)", pass: c.glCoverageAmount >= MIN_GL && glExp > new Date() },
    { key: "net45", label: "Net-30/45 financial capacity", pass: c.net45Capacity },
  ];
}

export function passesGate(c: GateInput) {
  return gateChecks(c).every((x) => x.pass);
}

export function maskEin(raw: string) {
  const digits = raw.replace(/\D/g, "");
  return `**-***${digits.slice(-4).padStart(4, "*")}`;
}
