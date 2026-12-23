import { prisma } from "./prisma";

// Public site features Derrick can show or hide with one switch (Architect → Site Features).
export const SITE_FEATURES = {
  feedback: { label: "Visitor feedback box", blurb: "\"Was this page helpful?\" on public pages. Answers show in Architect → Visitor Feedback.", default: true },
  blight: { label: "Fix My Blight Ticket page", blurb: "Public page that turns a blight violation into a matched repair scope with photo proof.", default: false },
  priceTool: { label: "District price benchmarks", blurb: "What Detroit Public Schools pays contractors (unit prices pulled from public contracts). Full detail for verified contractors and admins; visitors see a preview.", default: true },
  govBids: { label: "City & DHC bids", blurb: "Show City of Detroit / DHC solicitations and government jobs on the Bid Board, contractor dashboards and home page. Off = private-owner work only.", default: false },
  demoBanner: { label: "Orange \"DEMO\" banner", blurb: "The sample-data warning strip across the top of every page.", default: false },
  viewBar: { label: "\"View as\" demo bar", blurb: "The dark strip that lets anyone switch between Visitor / Contractor / Buyer views.", default: false },
} as const;
export type SiteFeature = keyof typeof SITE_FEATURES;
export const isSiteFeature = (k: string): k is SiteFeature => k in SITE_FEATURES;
export const SITE_FEATURE_KEYS = Object.keys(SITE_FEATURES) as SiteFeature[];
const key = (f: SiteFeature) => `site.${f}`;

export async function getSiteFeatures(): Promise<Record<SiteFeature, boolean>> {
  const rows = await prisma.featureRollout.findMany({ where: { key: { startsWith: "site." } } }).catch(() => []);
  const out = {} as Record<SiteFeature, boolean>;
  for (const f of Object.keys(SITE_FEATURES) as SiteFeature[]) {
    const r = rows.find((x) => x.key === key(f));
    out[f] = r ? r.enabled : SITE_FEATURES[f].default;
  }
  return out;
}

export async function setSiteFeatureFlag(f: SiteFeature, enabled: boolean) {
  await prisma.featureRollout.upsert({ where: { key: key(f) }, update: { enabled }, create: { key: key(f), enabled } });
}
