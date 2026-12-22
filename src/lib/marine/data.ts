// Reference data for the marine app. Price ranges are starting estimates for planning and are labeled as such in the UI;
// they will be replaced by real completed-job data over time.

export const BOAT_TYPES = [
  { key: "OUTBOARD", label: "Outboard boat" },
  { key: "INBOARD", label: "Inboard / sterndrive" },
  { key: "PONTOON", label: "Pontoon" },
  { key: "PWC", label: "Jet ski / PWC" },
  { key: "SAIL", label: "Sailboat" },
  { key: "CRUISER", label: "Cabin cruiser" },
] as const;
export const boatTypeLabel = (k: string) => BOAT_TYPES.find((b) => b.key === k)?.label ?? k;

export const ENGINE_BRANDS = ["Mercury", "Yamaha", "Suzuki", "Honda", "Evinrude", "Volvo Penta", "MerCruiser", "Sea-Doo / Rotax", "Other"] as const;

export const MARINE_TRADES = ["Engine mechanic", "Wraps & detailing", "Fiberglass & gelcoat", "Marine electrical", "Canvas & upholstery", "Dock & lift work", "Diver"] as const;
export const FUN_TRADES = ["Party setup", "Photographer / videographer", "DJ", "Catering", "Captain for hire"] as const;
export const isFunPro = (tradesJson: string) => (JSON.parse(tradesJson || "[]") as string[]).some((t) => (FUN_TRADES as readonly string[]).includes(t));

export const PRO_LEVELS = [
  { key: "STARTER", label: "Starter", need: "Photo ID, phone and references", cap: 1500 },
  { key: "VERIFIED", label: "Verified", need: "+ registered business", cap: 5000 },
  { key: "INSURED", label: "Insured Pro", need: "+ liability insurance on file", cap: null },
  { key: "CERTIFIED", label: "Certified", need: "+ ABYC or engine-brand certificate", cap: null },
] as const;
export type ProLevel = (typeof PRO_LEVELS)[number]["key"];
export function proLevel(p: { idChecked: boolean; businessReg: boolean; insured: boolean; certsJson: string }): ProLevel {
  const certs = JSON.parse(p.certsJson || "[]") as string[];
  if (p.insured && certs.length) return "CERTIFIED";
  if (p.insured) return "INSURED";
  if (p.businessReg) return "VERIFIED";
  return "STARTER";
}
export const levelInfo = (k: ProLevel) => PRO_LEVELS.find((l) => l.key === k)!;

// ---------------------------------------------------------------- symptom checker
export type Symptom = {
  key: string; label: string; safety?: string;
  questions: { id: string; q: string }[];
  causes: { name: string; base: number; boost?: string[]; cut?: string[]; diy: string; cost: [number, number] }[];
};
export const SYMPTOMS: Symptom[] = [
  {
    key: "no-start", label: "Engine won't start", safety: "If you smell gasoline, don't try to start it — open hatches, run the blower and get off the boat until the smell clears.",
    questions: [{ id: "clicks", q: "Do you hear a click (or nothing) when you turn the key?" }, { id: "cranks", q: "Does the engine crank (turn over) but not catch?" }, { id: "oldgas", q: "Has the fuel been sitting more than 2 months?" }],
    causes: [
      { name: "Weak or dead battery / loose cable", base: 3, boost: ["clicks"], cut: ["cranks"], diy: "Check the battery switch is ON, clean and tighten the terminals, try a jump or charger.", cost: [0, 250] },
      { name: "Kill switch lanyard not attached", base: 2, boost: ["clicks"], diy: "Make sure the safety lanyard clip is pushed fully onto the switch.", cost: [0, 0] },
      { name: "Old or contaminated fuel / clogged filter", base: 2, boost: ["cranks", "oldgas"], diy: "Look at the fuel-water separator bowl for water; check the fuel valve is open and squeeze the primer bulb until firm.", cost: [80, 400] },
      { name: "Starter motor or solenoid", base: 1, boost: ["clicks"], cut: ["cranks"], diy: "Not a DIY fix — book a diagnostic.", cost: [250, 700] },
      { name: "Ignition / spark problem", base: 1, boost: ["cranks"], diy: "Not a DIY fix — book a diagnostic.", cost: [150, 600] },
    ],
  },
  {
    key: "overheat", label: "Overheating / alarm beeping", safety: "Shut the engine off when the alarm sounds. Running hot can wreck the engine in minutes.",
    questions: [{ id: "nostream", q: "Is the little 'pee stream' of water from the engine weak or missing?" }, { id: "weeds", q: "Were you in shallow water, weeds or sand?" }, { id: "oldpump", q: "Is the water pump impeller more than 3 years old (or unknown)?" }],
    causes: [
      { name: "Worn water pump impeller", base: 3, boost: ["nostream", "oldpump"], diy: "Not a DIY fix for most owners — a common, affordable repair.", cost: [200, 600] },
      { name: "Blocked water intake (weeds, sand, bag)", base: 2, boost: ["weeds", "nostream"], diy: "With the engine OFF, tilt up and clear the intake grates on the lower unit.", cost: [0, 150] },
      { name: "Clogged tell-tale hole only", base: 1, boost: ["nostream"], diy: "With the engine running at idle, poke a small wire into the tell-tale outlet.", cost: [0, 0] },
      { name: "Thermostat stuck", base: 1, diy: "Not a DIY fix — book a diagnostic.", cost: [150, 400] },
    ],
  },
  {
    key: "power-loss", label: "Loses power / won't get on plane",
    questions: [{ id: "sputter", q: "Does it sputter or surge?" }, { id: "prop", q: "Did you hit anything (rock, log, bottom) recently?" }, { id: "oldgas", q: "Has the fuel been sitting more than 2 months?" }],
    causes: [
      { name: "Fuel delivery (filter, old gas, vent)", base: 3, boost: ["sputter", "oldgas"], diy: "Open the fuel tank vent, check the primer bulb and the water separator.", cost: [80, 450] },
      { name: "Damaged or spun propeller", base: 2, boost: ["prop"], diy: "Tilt up and look for bent or chipped blades.", cost: [150, 700] },
      { name: "Fouled spark plugs", base: 2, boost: ["sputter"], diy: "If you're handy, pull and inspect plugs; otherwise book a diagnostic.", cost: [80, 250] },
      { name: "Overloaded or trim set wrong", base: 1, diy: "Trim fully down to get on plane, move weight forward.", cost: [0, 0] },
    ],
  },
  {
    key: "battery", label: "Battery keeps dying",
    questions: [{ id: "old", q: "Is the battery more than 4 years old?" }, { id: "left", q: "Do you leave electronics on, or keep the boat on a lift without a charger?" }],
    causes: [
      { name: "Old battery that won't hold charge", base: 3, boost: ["old"], diy: "Have it load-tested at a parts store (often free).", cost: [150, 400] },
      { name: "Something draining power when off", base: 2, boost: ["left"], diy: "Turn the battery switch OFF when you leave the boat.", cost: [0, 300] },
      { name: "Charging system / alternator", base: 1, diy: "Not a DIY fix — book a diagnostic.", cost: [200, 700] },
    ],
  },
  {
    key: "leak", label: "Water in the boat / bilge pump runs a lot", safety: "If water is rising fast, head to shore and call for help (VHF 16 or 911). Wear life jackets.",
    questions: [{ id: "plug", q: "Is it possible the drain plug is loose or missing?" }, { id: "rain", q: "Has it rained a lot or is the cover leaking?" }],
    causes: [
      { name: "Drain plug loose or missing", base: 3, boost: ["plug"], diy: "Check the transom drain plug is in and tight.", cost: [0, 20] },
      { name: "Rain water / cover leak", base: 2, boost: ["rain"], diy: "Watch whether it only happens after rain.", cost: [0, 300] },
      { name: "Leaking through-hull, hose or seal", base: 2, diy: "Book a diagnostic soon — don't leave the boat unattended.", cost: [200, 1200] },
    ],
  },
  {
    key: "steering", label: "Steering is stiff or loose",
    questions: [{ id: "hydraulic", q: "Do you have hydraulic steering (fluid reservoir at the helm)?" }],
    causes: [
      { name: "Low hydraulic fluid / air in lines", base: 2, boost: ["hydraulic"], diy: "Check the helm reservoir level (see your manual).", cost: [100, 350] },
      { name: "Corroded or worn steering cable", base: 2, cut: ["hydraulic"], diy: "Not a DIY fix — book a diagnostic.", cost: [300, 900] },
      { name: "Engine tilt tube needs grease", base: 1, diy: "Grease the tilt tube fitting if you know where it is.", cost: [0, 150] },
    ],
  },
  {
    key: "trim", label: "Trim / tilt won't move",
    questions: [{ id: "noise", q: "Do you hear the trim motor running when you press the switch?" }],
    causes: [
      { name: "Low trim fluid", base: 2, boost: ["noise"], diy: "Check the trim reservoir level.", cost: [50, 200] },
      { name: "Bad trim relay, switch or wiring", base: 2, cut: ["noise"], diy: "Check the fuse; not much else is DIY.", cost: [100, 400] },
      { name: "Trim motor failed", base: 1, cut: ["noise"], diy: "Not a DIY fix — book a diagnostic.", cost: [400, 1100] },
    ],
  },
  {
    key: "noise", label: "Strange noise or vibration",
    questions: [{ id: "speed", q: "Does it get worse with speed?" }, { id: "hit", q: "Did you hit anything recently?" }],
    causes: [
      { name: "Bent or damaged propeller", base: 3, boost: ["speed", "hit"], diy: "Tilt up and inspect the prop.", cost: [150, 700] },
      { name: "Loose engine mounts or hardware", base: 2, diy: "Not a DIY fix — book a diagnostic.", cost: [200, 800] },
      { name: "Lower unit / gearcase problem", base: 1, boost: ["hit"], diy: "Not a DIY fix — book a diagnostic soon.", cost: [500, 3500] },
    ],
  },
];

export function rankCauses(s: Symptom, yes: string[]) {
  return s.causes
    .map((c) => ({ ...c, score: c.base + (c.boost ?? []).filter((b) => yes.includes(b)).length * 2 - (c.cut ?? []).filter((b) => yes.includes(b)).length * 2 }))
    .sort((a, b) => b.score - a.score);
}

// ---------------------------------------------------------------- price guide (starting estimates)
export const PRICE_GUIDE: { job: string; range: [number, number]; note?: string }[] = [
  { job: "Diagnostic visit (mobile mechanic)", range: [95, 150] },
  { job: "Winterize — single outboard", range: [250, 400] },
  { job: "Winterize — inboard / sterndrive", range: [350, 650] },
  { job: "Spring launch / de-winterize", range: [200, 450] },
  { job: "Water pump impeller replacement", range: [250, 600] },
  { job: "Lower unit oil change", range: [80, 180] },
  { job: "Spark plugs replaced (outboard)", range: [100, 250] },
  { job: "Fuel system cleaning / filters", range: [150, 450] },
  { job: "Starter motor replacement", range: [300, 800] },
  { job: "Battery replacement (installed)", range: [180, 450] },
  { job: "Propeller repair", range: [100, 300] },
  { job: "New propeller (installed)", range: [250, 900] },
  { job: "Trim motor replacement", range: [500, 1300] },
  { job: "Hydraulic steering service", range: [150, 400] },
  { job: "Bottom cleaning by diver", range: [75, 200] },
  { job: "Full detail (25 ft boat)", range: [400, 900] },
  { job: "Full boat wrap (20–25 ft)", range: [2500, 5500], note: "Partial wraps and graphics cost less." },
  { job: "Gelcoat / fiberglass chip repair", range: [150, 600] },
  { job: "Canvas / bimini top replacement", range: [800, 2500] },
  { job: "Shrink wrap for winter (25 ft)", range: [350, 650] },
];
export const LABOR_RATES = [{ label: "Mobile mechanics", range: [95, 150] as [number, number] }, { label: "Marina / dealer shops", range: [120, 185] as [number, number] }];
export const money = (n: number) => `$${n.toLocaleString()}`;
export const range = (r: [number, number]) => (r[1] === 0 ? "Free" : `${money(r[0])}–${money(r[1])}`);

// Current time for server pages (kept out of component bodies for the render-purity lint rule).
export const nowMs = () => Date.now();
