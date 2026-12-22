import { prisma } from "./prisma";
import { getStatus, setStatus } from "./status";

// Private-owner sample jobs (landlords, homeowners, small businesses) — most real work on Big Pivot.
// Idempotent: runs once per database (also on the live server, which never reseeds).
const OWNERS = [
  { email: "landlord@private.demo", name: "Marcus T.", org: "Private landlord · 8 rental units" },
  { email: "homeowner@private.demo", name: "Denise W.", org: "Homeowner · Boston-Edison" },
  { email: "store@private.demo", name: "Ali H.", org: "Corner store owner · Southwest Detroit" },
  { email: "owner@midtown.demo", name: "Midtown Property Owner", org: "Building owner · Midtown" },
];
const JOBS = [
  { o: 0, title: "Rental duplex — furnace & AC replacement", trade: "HVAC", zip: "48221", min: 6500, max: 9500, timeline: "Before tenants move in · 2 weeks", desc: "Replace a 20-year-old furnace and AC condenser in the upper unit of a duplex. Pull the permit and haul away old equipment." },
  { o: 1, title: "Two-flat roof tear-off & reshingle", trade: "Roofing", zip: "48206", min: 11000, max: 16000, timeline: "Spring · about 4 days", desc: "Full tear-off of a two-flat roof, replace damaged decking as needed, new architectural shingles, gutters re-hung." },
  { o: 2, title: "Store electrical panel upgrade to 200 amp", trade: "Electrical", zip: "48210", min: 4000, max: 6500, timeline: "ASAP · 1–2 days", desc: "Upgrade the main panel to 200A, add two dedicated circuits for coolers, and get the City inspection signed off." },
  { o: 0, title: "Vacant lot cleanup & fence before sale", trade: "Landscaping", zip: "48213", min: 2500, max: 4000, timeline: "Within 3 weeks", desc: "Clear debris and overgrowth from a side lot, haul away, and install 120 ft of chain-link fence with a gate." },
  { o: 3, title: "Café build-out — ground-floor storefront", trade: "Commercial Alteration", zip: "48201", min: 45000, max: 70000, timeline: "Feb–Apr 2027", desc: "Tenant improvement for a new café: framing, drywall, ADA restroom, finishes. Plans are drawn; owner wants 3 quotes." },
  { o: 3, title: "Cameras & door entry for 24-unit apartment building", trade: "Low-Voltage/Security", zip: "48202", min: 8000, max: 12000, timeline: "Next month", desc: "Install 12 cameras with cloud recording and a video intercom at the main entrance." },
  { o: 1, title: "Rehab house — kitchen & bath plumbing", trade: "Plumbing", zip: "48238", min: 7000, max: 10000, timeline: "Start in 2 weeks", desc: "New supply and drain lines for kitchen and full bath in a rehab, set fixtures, pressure test for inspection." },
];

export async function ensurePrivateSamples() {
  if (await getStatus("samples.private.v1")) return;
  const users = [];
  for (const o of OWNERS) {
    users.push(await prisma.user.upsert({ where: { email: o.email }, update: {}, create: { email: o.email, name: o.name, role: "BUYER_COMMERCIAL", orgName: o.org } }));
  }
  for (const j of JOBS) {
    const exists = await prisma.jobPosting.findFirst({ where: { title: j.title } });
    if (exists) continue;
    await prisma.jobPosting.create({ data: { buyerId: users[j.o].id, title: j.title, description: j.desc, tradeCategory: j.trade, zipCode: j.zip, budgetMin: j.min, budgetMax: j.max, timeline: j.timeline, requiresBond: false, requiresPrevailingWage: false, preferredBadgesJson: "[]", status: "OPEN", buildingType: j.trade === "Commercial Alteration" || j.trade === "Low-Voltage/Security" ? "COMMERCIAL" : "RESIDENTIAL", fundingSource: "PRIVATE" } });
  }
  await setStatus("samples.private.v1", { at: new Date().toISOString() });
}

// Government (City / DHC) buyers — their jobs are hidden when the "City & DHC bids" switch is off.
export const GOV_ROLE = "BUYER_MUNICIPAL";
