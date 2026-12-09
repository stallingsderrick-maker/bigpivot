import { aiAvailable, quickDraft } from "./ai";

export type ScopeAnswers = {
  trade: string;
  buildingType: "MUNICIPAL" | "PUBLIC_HOUSING" | "SCHOOL" | "COMMERCIAL" | "RESIDENTIAL";
  zipCode: string;
  taskKey: string;
  quantity: number;
  details: string;
  fundingSource: "HUD_CAPITAL_FUND" | "FEDERAL_OTHER" | "CITY_GENERAL" | "PRIVATE";
  timeline: string;
  occupied: boolean;
};

type Task = { key: string; label: string; unit: string; low: number; high: number };

// Rough Detroit-area planning ranges (installed cost). Estimates only — refine with real bid data over time.
export const TASKS: Record<string, Task[]> = {
  HVAC: [
    { key: "rtu", label: "Rooftop unit (RTU) replacement", unit: "unit", low: 9000, high: 16000 },
    { key: "furnace", label: "Furnace replacement", unit: "furnace", low: 4500, high: 7500 },
    { key: "boiler", label: "Boiler replacement", unit: "boiler", low: 45000, high: 120000 },
    { key: "pm", label: "Annual preventive maintenance", unit: "unit / yr", low: 350, high: 600 },
  ],
  Electrical: [
    { key: "led", label: "LED high-bay fixture retrofit", unit: "fixture", low: 350, high: 650 },
    { key: "panel", label: "Electrical panel / service upgrade", unit: "panel", low: 2500, high: 5000 },
    { key: "generator", label: "Standby generator install", unit: "generator", low: 25000, high: 60000 },
    { key: "ev", label: "Level 2 EV charger", unit: "charger", low: 2000, high: 4500 },
  ],
  Plumbing: [
    { key: "unitturn", label: "Unit-turn fixture package", unit: "unit", low: 600, high: 1200 },
    { key: "waterheater", label: "Water heater replacement", unit: "heater", low: 1800, high: 3500 },
    { key: "riser", label: "Domestic water riser replacement", unit: "riser", low: 8000, high: 18000 },
    { key: "backflow", label: "Backflow test & certification", unit: "device", low: 150, high: 300 },
  ],
  Roofing: [
    { key: "lowslope", label: "Low-slope re-roof (TPO/EPDM)", unit: "sq ft", low: 9, high: 15 },
    { key: "shingle", label: "Shingle re-roof", unit: "sq ft", low: 5, high: 9 },
    { key: "drain", label: "Roof drain repair", unit: "drain", low: 600, high: 1500 },
    { key: "gutter", label: "Seamless gutters & downspouts", unit: "linear ft", low: 12, high: 25 },
  ],
  Landscaping: [
    { key: "mow", label: "Mowing & grounds visit", unit: "acre-visit", low: 60, high: 120 },
    { key: "snow", label: "Seasonal snow & ice contract", unit: "lot / season", low: 4000, high: 12000 },
    { key: "tree", label: "Tree trimming / removal", unit: "tree", low: 400, high: 1200 },
    { key: "cleanup", label: "Debris / trash cleanup & haul-away", unit: "load", low: 300, high: 900 },
  ],
  "Commercial Alteration": [
    { key: "adadoor", label: "ADA automatic door operator", unit: "door", low: 6000, high: 11000 },
    { key: "adarestroom", label: "ADA restroom renovation", unit: "restroom", low: 25000, high: 60000 },
    { key: "ti", label: "Interior tenant improvement", unit: "sq ft", low: 60, high: 140 },
    { key: "exterior", label: "Exterior repairs (porch, steps, siding, paint)", unit: "repair package", low: 1500, high: 6000 },
    { key: "boardup", label: "Board up / secure openings", unit: "opening", low: 150, high: 400 },
  ],
  "Low-Voltage/Security": [
    { key: "access", label: "Access-control door (fob reader)", unit: "door", low: 2500, high: 5000 },
    { key: "camera", label: "IP security camera", unit: "camera", low: 900, high: 2000 },
    { key: "cabling", label: "Structured cabling drop", unit: "drop", low: 200, high: 450 },
  ],
};

const BUILDING_LABEL: Record<ScopeAnswers["buildingType"], string> = {
  MUNICIPAL: "municipal facility", PUBLIC_HOUSING: "public housing site", SCHOOL: "school campus", COMMERCIAL: "commercial property", RESIDENTIAL: "residential property",
};
const PUBLIC_TYPES = ["MUNICIPAL", "PUBLIC_HOUSING", "SCHOOL"];

export async function estimateScope(a: ScopeAnswers) {
  const task = (TASKS[a.trade] ?? []).find((t) => t.key === a.taskKey) ?? TASKS[a.trade]?.[0];
  const qty = Math.max(1, a.quantity || 1);
  const federal = a.fundingSource === "HUD_CAPITAL_FUND" || a.fundingSource === "FEDERAL_OTHER";
  let low = (task?.low ?? 1000) * qty;
  let high = (task?.high ?? 5000) * qty;
  const adjustments: string[] = [];
  if (federal) { low *= 1.12; high *= 1.12; adjustments.push("+12% Davis-Bacon prevailing wage & certified payroll"); }
  if (a.occupied) { low *= 1.05; high *= 1.05; adjustments.push("+5% occupied-building phasing & resident protection"); }
  if (PUBLIC_TYPES.includes(a.buildingType)) { low *= 1.03; high *= 1.03; adjustments.push("+3% public-owner submittals & closeout documents"); }
  low = Math.round(low / 100) * 100;
  high = Math.round(high / 100) * 100;

  const requirements = {
    davisBacon: federal && high > 2000,
    section3: a.fundingSource === "HUD_CAPITAL_FUND",
    bond: PUBLIC_TYPES.includes(a.buildingType) && high > 50000,
  };
  const reasons = [
    requirements.davisBacon && "Davis-Bacon applies: federally funded construction over $2,000 (prevailing wages + weekly certified payroll).",
    requirements.section3 && "HUD Section 3 applies: HUD-funded work — preference for Section 3 workers and businesses.",
    requirements.bond && "Performance & payment bonds: public building work over $50,000 in Michigan typically requires them.",
  ].filter(Boolean) as string[];

  const title = `${task?.label ?? a.trade} — ${qty} ${task?.unit ?? "units"} at ${BUILDING_LABEL[a.buildingType]} (${a.zipCode || "Detroit"})`;
  const template = [
    `PROJECT: ${title}`,
    "",
    "1. SCOPE OF WORK",
    `   Furnish all labor, materials and equipment for ${task?.label.toLowerCase() ?? a.trade} (${qty} ${task?.unit ?? "units"}) at a ${BUILDING_LABEL[a.buildingType]} in ZIP ${a.zipCode || "TBD"}.`,
    a.details ? `   Owner notes: ${a.details}` : "",
    "2. REQUIREMENTS",
    "   • Licensed in Michigan (LARA); $1M+ General Liability naming the owner as additional insured.",
    requirements.davisBacon ? "   • Davis-Bacon prevailing wages; submit weekly certified payroll (WH-347)." : "",
    requirements.section3 ? "   • HUD Section 3 hiring and reporting." : "",
    requirements.bond ? "   • Performance and payment bonds at 100% of contract value." : "",
    a.occupied ? "   • Occupied building: phase work, protect residents/staff, daily cleanup." : "",
    "3. SCHEDULE",
    `   ${a.timeline || "Flexible start; contractor to propose schedule."}`,
    "4. CLOSEOUT",
    "   • Timestamped before/after photos, permits closed, warranties and O&M manuals.",
    "   • Payment via Big Pivot escrow, released after the post-completion inspection window.",
  ].filter((l) => l !== "").join("\n");

  let sow = template;
  let draftedBy: "template" | "claude" = "template";
  if (aiAvailable()) {
    const ai = await quickDraft(
      `Rewrite this municipal/commercial Scope of Work so it is clear, complete and bid-ready. Keep the same numbered sections and every requirement, add any obvious missing technical items for the trade, stay under 350 words, plain text only, no prices.\n\n${template}`,
    );
    if (ai) { sow = ai; draftedBy = "claude"; }
  }
  return { title, sow, draftedBy, low, high, unit: task?.unit ?? "", unitLow: task?.low ?? 0, unitHigh: task?.high ?? 0, quantity: qty, adjustments, requirements, reasons };
}
