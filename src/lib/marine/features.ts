import { prisma } from "../prisma";

// Marine app features. Every feature is built; Derrick turns each on from Admin → Marine when it makes sense.
export const MARINE_FEATURES = {
  public: { phase: 0, label: "Marine app open to the public", blurb: "Off = only you can see /marine (preview). On = anyone with the link.", default: false },
  favorites: { phase: 1, label: "Favorites first", blurb: "Boaters' saved mechanics get a head start on new jobs before they open to everyone.", default: true },
  partsProtection: { phase: 1, label: "Parts money protection", blurb: "Parts are paid straight to the shop, tracked on the job, with 7/14-day alerts.", default: true },
  onMyWay: { phase: 1, label: "\"On my way\" ETA & live location", blurb: "Mechanics set an arrival time and can share live location for 1 hour; late arrivals trigger nudges and lower the on-time rate.", default: true },
  changeOrders: { phase: 1, label: "Change orders", blurb: "Hidden problems mid-job need the boater's one-tap approval before extra work.", default: true },
  symptomChecker: { phase: 1, label: "\"What's wrong with my boat?\" checker", blurb: "Symptom questions → likely causes, safe self-checks and typical costs.", default: true },
  priceGuide: { phase: 1, label: "Price guide", blurb: "Typical Michigan price ranges for common boat jobs.", default: true },
  boatHelper: { phase: 1, label: "Boat Helper chat", blurb: "AI assistant (Claude) for boater and mechanic questions.", default: true },
  funServices: { phase: 2, label: "Event & fun services", blurb: "Party setup, photographers and videographers, DJs, catering and captains for hire.", default: false },
  media: { phase: 2, label: "Photo & video posts", blurb: "Members post photos and videos in groups, events and trips (stored on your disk).", default: false },
  groups: { phase: 2, label: "Groups", blurb: "Boaters start public or private groups; every marina gets a page.", default: false },
  groupTexts: { phase: 2, label: "Group chat & group texts", blurb: "Group conversations in the app, with an option to text every member.", default: false },
  dockNeighbors: { phase: 2, label: "Dock Neighbors help", blurb: "Help requests to nearby boaters at the same marina or lake.", default: false },
  events: { phase: 2, label: "Events calendar & RSVPs", blurb: "Main boating events plus group outings, with who's going.", default: false },
  bringList: { phase: 2, label: "Bring list", blurb: "A fun list per outing (ice, grill, floaties) that members claim.", default: false },
  places: { phase: 2, label: "Places map", blurb: "Marinas, launch ramps, dock-and-dine restaurants, beaches and parks.", default: false },
  shops: { phase: 2, label: "Shop directory", blurb: "Parts stores and machine shops with hours, open-now and ratings.", default: false },
  trips: { phase: 2, label: "Trip plans & check-ins", blurb: "Plan outings, check in, and alert an emergency contact if a boat is overdue.", default: false },
  weather: { phase: 2, label: "Marine weather", blurb: "National Weather Service forecast on the home page, events and trips.", default: false },
} as const;
export type MarineFeature = keyof typeof MARINE_FEATURES;
export const MARINE_FEATURE_KEYS = Object.keys(MARINE_FEATURES) as MarineFeature[];
export const isMarineFeature = (k: string): k is MarineFeature => k in MARINE_FEATURES;
const key = (f: MarineFeature) => `marine.${f}`;

export async function getMarineFeatures(): Promise<Record<MarineFeature, boolean>> {
  const rows = await prisma.featureRollout.findMany({ where: { key: { startsWith: "marine." } } });
  const out = Object.fromEntries(MARINE_FEATURE_KEYS.map((k) => [k, MARINE_FEATURES[k].default])) as Record<MarineFeature, boolean>;
  for (const r of rows) { const k = r.key.slice(7); if (isMarineFeature(k)) out[k] = r.enabled; }
  return out;
}
export async function setMarineFeatureFlag(f: MarineFeature, enabled: boolean) {
  await prisma.featureRollout.upsert({ where: { key: key(f) }, update: { enabled }, create: { key: key(f), enabled } });
}
