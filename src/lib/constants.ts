export const TRADES = [
  "HVAC",
  "Electrical",
  "Plumbing",
  "Roofing",
  "Landscaping",
  "Commercial Alteration",
  "Low-Voltage/Security",
] as const;

export const BADGES = ["MBE", "WBE", "HUD Section 3", "Detroit-Based", "Veteran-Owned"] as const;

export const ROLES = [
  { key: "PUBLIC", label: "Public Visitor" },
  { key: "CONTRACTOR", label: "Verified Contractor" },
  { key: "BUYER_MUNICIPAL", label: "Municipal Buyer" },
  { key: "ADMIN", label: "Admin" },
] as const;

export type DemoRole = (typeof ROLES)[number]["key"];

// Seasonal trade demand pipeline (Detroit market)
export const SEASONAL = [
  { season: "Winter", months: "Dec–Feb", trades: ["HVAC", "Plumbing", "Low-Voltage/Security"], note: "Boiler & furnace emergencies, frozen-pipe calls, interior security retrofits" },
  { season: "Spring", months: "Mar–May", trades: ["Roofing", "Landscaping", "Commercial Alteration"], note: "Freeze-thaw roof damage, grounds contracts, capital fund releases" },
  { season: "Summer", months: "Jun–Aug", trades: ["Commercial Alteration", "Roofing", "Electrical"], note: "School summer-break renovations, ADA upgrades, re-roofs" },
  { season: "Fall", months: "Sep–Nov", trades: ["HVAC", "Landscaping", "Electrical"], note: "Heating season PMs, leaf/snow contracts, FY budget spend-down" },
];

export function currentSeasonIndex(d = new Date()) {
  const m = d.getMonth();
  if (m === 11 || m <= 1) return 0;
  if (m <= 4) return 1;
  if (m <= 7) return 2;
  return 3;
}
