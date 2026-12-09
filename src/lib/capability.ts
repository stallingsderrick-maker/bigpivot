export type CapabilityData = {
  companyName: string;
  tagline: string;
  overview: string;
  coreCompetencies: string[];
  differentiators: string[];
  pastPerformance: { client: string; project: string; value: string; year: string }[];
  naics: string[];
  certifications: string[];
  uei: string;
  cage: string;
  einMasked: string;
  laraLicense: string;
  glCoverage: string;
  bonding: string;
  contactName: string;
  contactTitle: string;
  phone: string;
  email: string;
  address: string;
};

export const CAPABILITY_DEFAULT: CapabilityData = {
  companyName: "Corktown Builders Group LLC",
  tagline: "Prime General Contractor · Commercial Alteration & ADA Accessibility",
  overview:
    "Detroit-based, MBE-certified general contractor delivering occupied-building renovations, ADA accessibility upgrades and tenant improvements for municipal, public housing and K-12 owners. Self-performs carpentry and manages a vetted, fully insured sub-tier bench.",
  coreCompetencies: [
    "ADA door operators, restrooms & path-of-travel upgrades",
    "Occupied-building phasing for public housing",
    "Tenant improvements & interior build-outs",
    "Access control & security integration (via certified subs)",
    "Davis-Bacon certified payroll & Section 3 hiring",
  ],
  differentiators: [
    "No Jack Legs Verified: LARA, $5M GL, bonded",
    "Sub-Tier COI Vault: 100% of subs insured & tracked",
    "16 years in Detroit; 70%+ Detroit-resident workforce",
  ],
  pastPerformance: [
    { client: "Continental Management", project: "Senior building lobby ADA renovation", value: "$184,000", year: "2025" },
    { client: "Woodward Property Partners", project: "8,000 sq ft office tenant improvement", value: "$412,000", year: "2024" },
    { client: "Charter school (via Hill & Sons GC)", project: "Classroom wing carpentry & finishes", value: "$96,000", year: "2024" },
  ],
  naics: ["236220 — Commercial & Institutional Building Construction", "238350 — Finish Carpentry Contractors", "238990 — All Other Specialty Trade Contractors"],
  certifications: ["MBE", "Detroit-Based Business", "HUD Section 3"],
  uei: "KJ7XN4M2P8L3",
  cage: "9R4T2",
  einMasked: "**-***3305",
  laraLicense: "MI-BLDR-2102297",
  glCoverage: "$5,000,000 per occurrence",
  bonding: "$2.5M single / $5M aggregate",
  contactName: "Jordan Ellis",
  contactTitle: "Principal",
  phone: "(313) 555-0100",
  email: "bids@corktownbuilders.demo",
  address: "1400 Michigan Ave, Detroit, MI 48216",
};
