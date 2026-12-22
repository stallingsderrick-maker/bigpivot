import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const day = 86_400_000;
const now = Date.now();
const d = (offsetDays: number) => new Date(now + offsetDays * day);

type C = {
  legalName: string; dbaName?: string; entityType: string; primaryTrade: string; ein4: string; lara: string;
  gl: number; badges: string[]; zip: string; rating: number; reviews: number; years: number; subs?: boolean;
  bond?: boolean; db?: boolean; hud?: boolean; bio: string; ai: string; radius?: number;
  owner: [string, string]; resp: number; jobs: number; disputes?: number; sub?: "ACTIVE" | "TRIAL" | "NONE";
};

const contractors: C[] = [
  { legalName: "Motor City Comfort Systems LLC", dbaName: "MCC Mechanical", entityType: "LLC", primaryTrade: "HVAC", ein4: "4821", lara: "MI-MECH-7104382", gl: 2000000, badges: ["MBE", "Detroit-Based", "HUD Section 3"], zip: "48207", rating: 4.9, reviews: 212, years: 14, subs: true, bond: true, db: true, hud: true, bio: "Commercial and multifamily HVAC: boiler plants, RTU replacements, and preventive maintenance for public housing and K-12 portfolios across Wayne County.", ai: "City of Detroit; Detroit Housing Commission", owner: ["Marcus", "Reed"], resp: 1.2, jobs: 34, sub: "ACTIVE" },
  { legalName: "Eastside Electric Works Inc.", entityType: "CORPORATION", primaryTrade: "Electrical", ein4: "1937", lara: "MI-ELEC-6110458", gl: 3000000, badges: ["MBE", "Detroit-Based"], zip: "48214", rating: 4.8, reviews: 167, years: 19, bond: true, db: true, hud: true, bio: "Master electrical contractor specializing in service upgrades, LED retrofits, emergency generators and fire alarm systems for municipal facilities.", ai: "City of Detroit", owner: ["Andre", "Coleman"], resp: 1.8, jobs: 41, sub: "ACTIVE" },
  { legalName: "Greater Detroit Plumbing & Drain LLC", dbaName: "GD Plumbing", entityType: "LLC", primaryTrade: "Plumbing", ein4: "5560", lara: "MI-PLMB-8120774", gl: 1000000, badges: ["WBE", "Detroit-Based", "HUD Section 3"], zip: "48204", rating: 4.7, reviews: 143, years: 11, db: true, hud: true, bio: "Woman-owned plumbing firm handling domestic water risers, backflow certification, and unit-turn plumbing for scattered-site housing.", ai: "Detroit Housing Commission; Continental Management", owner: ["Denise", "Harper"], resp: 3.5, jobs: 22, sub: "ACTIVE" },
  { legalName: "Rouge River Roofing Co.", entityType: "CORPORATION", primaryTrade: "Roofing", ein4: "2048", lara: "MI-RES-2101663", gl: 2000000, badges: ["Detroit-Based", "Veteran-Owned"], zip: "48217", rating: 4.8, reviews: 98, years: 22, bond: true, db: true, bio: "TPO, EPDM and modified-bitumen commercial roofing. Manufacturer-certified installer with 20-year NDL warranties.", ai: "City of Detroit", owner: ["Raymond", "Ellis"], resp: 4.0, jobs: 28, sub: "ACTIVE" },
  { legalName: "Belle Isle Grounds & Snow LLC", entityType: "LLC", primaryTrade: "Landscaping", ein4: "7712", lara: "MI-LAND-0098213", gl: 1000000, badges: ["MBE", "Detroit-Based", "HUD Section 3"], zip: "48215", rating: 4.6, reviews: 189, years: 8, hud: true, bio: "Year-round grounds maintenance, snow and ice removal, and vacant-lot stewardship for campuses and housing sites.", ai: "UPrep Schools; Detroit Housing Commission", owner: ["Keith", "Washington"], resp: 6.5, jobs: 19, sub: "TRIAL" },
  { legalName: "Corktown Builders Group LLC", dbaName: "Corktown Builders", entityType: "LLC", primaryTrade: "Commercial Alteration", ein4: "3305", lara: "MI-BLDR-2102297", gl: 5000000, badges: ["MBE", "Detroit-Based"], zip: "48216", rating: 4.9, reviews: 76, years: 16, subs: true, bond: true, db: true, hud: true, bio: "Prime general contractor for tenant improvements, ADA accessibility upgrades and interior renovations. Self-performs carpentry; manages a vetted sub-tier bench.", ai: "City of Detroit; Detroit Housing Commission; UPrep Schools", owner: ["Tasha", "Monroe"], resp: 1.5, jobs: 26, sub: "ACTIVE" },
  { legalName: "Midtown SecureTech Inc.", entityType: "CORPORATION", primaryTrade: "Low-Voltage/Security", ein4: "6619", lara: "MI-ELEC-6112901", gl: 2000000, badges: ["Detroit-Based", "WBE"], zip: "48201", rating: 4.8, reviews: 121, years: 9, db: true, bio: "Access control, CCTV, intercoms, and structured cabling. Lenel/Genetec certified integrator for multi-site public buildings.", ai: "Detroit Housing Commission", owner: ["Lena", "Brooks"], resp: 2.5, jobs: 17, sub: "ACTIVE" },
  { legalName: "Dearborn Heights Mechanical LLC", entityType: "LLC", primaryTrade: "HVAC", ein4: "8844", lara: "MI-MECH-7109015", gl: 1000000, badges: ["MBE"], zip: "48127", rating: 4.5, reviews: 64, years: 7, db: true, bio: "Light-commercial HVAC service with 24/7 emergency response, VRF systems and controls.", ai: "Continental Management", owner: ["Omar", "Haddad"], resp: 9.0, jobs: 8, sub: "TRIAL" },
  { legalName: "Wolverine Power & Light LLC", entityType: "LLC", primaryTrade: "Electrical", ein4: "4410", lara: "MI-ELEC-6115532", gl: 1000000, badges: ["HUD Section 3", "Detroit-Based"], zip: "48238", rating: 4.6, reviews: 88, years: 6, hud: true, bio: "Residential-to-commercial electrical: panel upgrades, EV chargers, site lighting and unit-turn electrical for multifamily.", ai: "Continental Management", owner: ["Jerome", "Carter"], resp: 5.0, jobs: 11, sub: "ACTIVE" },
  { legalName: "Packard Plaza Construction Corp.", entityType: "CORPORATION", primaryTrade: "Commercial Alteration", ein4: "9021", lara: "MI-BLDR-2104418", gl: 3000000, badges: ["Detroit-Based", "Veteran-Owned"], zip: "48211", rating: 4.7, reviews: 52, years: 12, subs: true, bond: true, db: true, bio: "Design-build general contractor for school and municipal facility renovations, including occupied-building phasing.", ai: "UPrep Schools; City of Detroit", owner: ["Victor", "Lane"], resp: 3.0, jobs: 14, sub: "ACTIVE" },
  { legalName: "Southfield Roof & Gutter LLC", entityType: "LLC", primaryTrade: "Roofing", ein4: "1176", lara: "MI-RES-2106250", gl: 1000000, badges: ["WBE"], zip: "48075", rating: 4.5, reviews: 133, years: 10, bio: "Shingle and low-slope roofing, gutters and roof-drain repairs for residential and small commercial buildings.", ai: "", owner: ["Carla", "Simmons"], resp: 14.0, jobs: 9, sub: "TRIAL", disputes: 1 },
  { legalName: "Brightmoor Green Services LLC", entityType: "LLC", primaryTrade: "Landscaping", ein4: "3398", lara: "MI-LAND-0099476", gl: 1000000, badges: ["MBE", "Detroit-Based", "HUD Section 3"], zip: "48223", rating: 4.7, reviews: 71, years: 5, hud: true, bio: "Community-rooted landscaping crew: mowing, tree trimming, blight remediation, and seasonal plantings.", ai: "City of Detroit", owner: ["Darius", "Fields"], resp: 2.2, jobs: 6, sub: "TRIAL" },
];

async function main() {
  for (const m of ["notification", "auditEvent", "copilotMessage", "changeRequest", "userPreference", "systemStatus", "platformSetting", "revenueOrder", "spotlight", "dispute", "completionProof", "teamMember", "featureRollout", "referral", "pulseRun", "feedback", "visitorFeedback", "marineUpdate", "marinePart", "marineChange", "marineJob", "boat", "boater", "marinePro", "marineGroup", "marinePost", "marineEvent", "marinePlace", "marineTrip", "marineMessage"] as const) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma as any)[m].deleteMany();
  }
  await prisma.escrowTransaction.deleteMany();
  await prisma.bidSubmission.deleteMany();
  await prisma.jobPosting.deleteMany();
  await prisma.subcontractorCOI.deleteMany();
  await prisma.contractorReference.deleteMany();
  await prisma.contractorProfile.deleteMany();
  await prisma.municipalBidDigest.deleteMany();
  await prisma.workshopRegistration.deleteMany();
  await prisma.user.deleteMany();

  await prisma.user.create({ data: { email: "derrick@bigpivot.demo", name: "Derrick", role: "SUPER_ADMIN", orgName: "Big Pivot / Sedart" } });
  await prisma.user.create({ data: { email: "regina@bigpivot.demo", name: "Regina", role: "OPS_DIRECTOR", orgName: "Big Pivot / Sedart" } });
  const dhc = await prisma.user.create({ data: { email: "procurement@dhc.demo", name: "DHC Procurement", role: "BUYER_MUNICIPAL", orgName: "Detroit Housing Commission" } });
  const city = await prisma.user.create({ data: { email: "facilities@detroit.demo", name: "City Facilities", role: "BUYER_MUNICIPAL", orgName: "City of Detroit — General Services" } });
  const uprep = await prisma.user.create({ data: { email: "ops@uprep.demo", name: "UPrep Operations", role: "BUYER_COMMERCIAL", orgName: "UPrep Schools" } });
  const cont = await prisma.user.create({ data: { email: "pm@continental.demo", name: "Continental PM", role: "BUYER_COMMERCIAL", orgName: "Continental Management" } });

  const profiles = [];
  for (const [i, c] of contractors.entries()) {
    const user = await prisma.user.create({ data: { email: `owner${i + 1}@contractor.demo`, name: c.legalName, role: "CONTRACTOR", orgName: c.legalName } });
    const p = await prisma.contractorProfile.create({
      data: {
        userId: user.id, legalName: c.legalName, dbaName: c.dbaName, entityType: c.entityType, primaryTrade: c.primaryTrade,
        einMasked: `**-***${c.ein4}`, laraLicenseNumber: c.lara, laraVerified: true, glCoverageAmount: c.gl,
        glExpiresAt: i === 6 ? d(18) : d(120 + i * 20), additionalInsuredEntities: c.ai, usesSubcontractors: !!c.subs,
        hasPerformanceBond: !!c.bond, davisBaconReady: !!c.db, hudCapitalFundReady: !!c.hud, net45Capacity: true,
        w9OnFile: true, bankNameMatch: true, badgesJson: JSON.stringify(c.badges), bio: c.bio,
        serviceRadiusMiles: c.radius ?? 30, zipCode: c.zip, yearsInBusiness: c.years, googleRating: c.rating,
        googleReviewCount: c.reviews, verificationStatus: "VERIFIED",
        ownerFirstName: c.owner[0], ownerLastName: c.owner[1], phone: `(313) 555-${String(1200 + i * 37).slice(-4)}`,
        email: `${c.owner[0].toLowerCase()}@${c.legalName.split(" ")[0].toLowerCase()}.demo`, avgResponseHours: c.resp,
        completedJobs: c.jobs, disputesCount: c.disputes ?? 0, subscriptionStatus: c.sub ?? "ACTIVE",
        trialEndsAt: c.sub === "TRIAL" ? d(10 + i * 4) : null, referralCredits: i === 5 ? 1 : 0,
      },
    });
    profiles.push(p);
  }

  // Pending applicants for the Admin queue (fail / pending the gate)
  await prisma.contractorProfile.create({ data: { legalName: "Hamtramck Heating & Air LLC", entityType: "LLC", primaryTrade: "HVAC", einMasked: "**-***2290", laraLicenseNumber: "MI-MECH-7120087", laraVerified: true, glCoverageAmount: 1000000, glExpiresAt: d(200), net45Capacity: true, w9OnFile: true, bankNameMatch: true, badgesJson: JSON.stringify(["MBE", "Detroit-Based"]), bio: "Residential and light-commercial HVAC.", zipCode: "48212", yearsInBusiness: 4, googleRating: 4.6, googleReviewCount: 39, verificationStatus: "PENDING" } });
  await prisma.contractorProfile.create({ data: { legalName: "J. Walker Handyman Services", entityType: "SOLE_PROPRIETOR", primaryTrade: "Commercial Alteration", einMasked: "**-***0000", laraLicenseNumber: "", laraVerified: false, glCoverageAmount: 300000, glExpiresAt: d(-10), net45Capacity: false, w9OnFile: false, bankNameMatch: false, badgesJson: "[]", bio: "General handyman work.", zipCode: "48205", yearsInBusiness: 2, googleRating: 4.1, googleReviewCount: 9, verificationStatus: "PENDING", createdAt: d(-6) } });
  await prisma.contractorProfile.create({ data: { legalName: "New Center Low Voltage LLC", entityType: "LLC", primaryTrade: "Low-Voltage/Security", einMasked: "**-***7763", laraLicenseNumber: "MI-ELEC-6119920", laraVerified: true, glCoverageAmount: 1000000, glExpiresAt: d(300), net45Capacity: true, w9OnFile: true, bankNameMatch: false, badgesJson: JSON.stringify(["Detroit-Based"]), bio: "Structured cabling and CCTV.", zipCode: "48202", yearsInBusiness: 3, googleRating: 4.4, googleReviewCount: 17, verificationStatus: "PENDING", createdAt: d(-4) } });

  // Sub-tier COI vault for the prime GCs
  const corktown = profiles[5];
  const mcc = profiles[0];
  for (const s of [
    { contractorId: corktown.id, subCompanyName: "Delray Drywall LLC", trade: "Drywall & Framing", glPolicyNumber: "GL-44810293", expiresAt: d(190), status: "ACTIVE" },
    { contractorId: corktown.id, subCompanyName: "Midtown SecureTech Inc.", trade: "Access Control", glPolicyNumber: "GL-99120041", expiresAt: d(24), status: "EXPIRING" },
    { contractorId: corktown.id, subCompanyName: "Grand River Glass Co.", trade: "Storefront & Doors", glPolicyNumber: "GL-30019877", expiresAt: d(-6), status: "EXPIRED" },
    { contractorId: mcc.id, subCompanyName: "Detroit Sheet Metal Fab LLC", trade: "Ductwork", glPolicyNumber: "GL-71200345", expiresAt: d(260), status: "ACTIVE" },
  ]) await prisma.subcontractorCOI.create({ data: s });

  // References (growth loop). demo-ref-token is the presentation link.
  const refs = [
    { contractorId: corktown.id, contactName: "Angela Brooks", companyName: "Continental Management", email: "abrooks@continental.demo", phone: "(313) 555-0142", projectSummary: "Lobby ADA renovation at a 140-unit senior building, 2025", verificationToken: "demo-ref-token" },
    { contractorId: corktown.id, contactName: "Marcus Hill", companyName: "Hill & Sons GC", email: "mhill@hillgc.demo", phone: "(313) 555-0177", projectSummary: "Sub-tier carpentry on a charter school expansion", verificationToken: "demo-ref-2", verified: true, rating: 5, comment: "On time, clean site, paperwork always complete." },
    { contractorId: corktown.id, contactName: "Tanya Reed", companyName: "Woodward Property Partners", email: "treed@wpp.demo", phone: "(313) 555-0110", projectSummary: "Office tenant improvement, 8,000 sq ft", verificationToken: "demo-ref-3", verified: true, rating: 5, comment: "Best GC we've used in Midtown.", claimedBuyer: true },
    { contractorId: mcc.id, contactName: "Robert King", companyName: "Lafayette Park Co-op", email: "rking@lpcoop.demo", phone: "(313) 555-0193", projectSummary: "Boiler plant replacement", verificationToken: "demo-ref-4", verified: true, rating: 5, comment: "Saved us a winter." },
  ];
  for (const r of refs) await prisma.contractorReference.create({ data: r });

  // City of Detroit Daily Bid Digest (detroitmi.gov/supplier format)
  const digest = [
    { negotiationId: "26JB0412", title: "HVAC Preventive Maintenance — Municipal Center & Rec Centers", solicitationType: "RFQ", tradeCategory: "HVAC", department: "General Services Department", openDate: d(-5), closeDate: d(9) },
    { negotiationId: "26RB0398", title: "Roof Replacement — Fire Engine Co. 42 & 57", solicitationType: "RFP", tradeCategory: "Roofing", department: "Detroit Fire Department", openDate: d(-8), closeDate: d(12) },
    { negotiationId: "26PP0421", title: "Emergency Plumbing Services — Citywide Facilities (3-Year)", solicitationType: "RFQ", tradeCategory: "Plumbing", department: "General Services Department", openDate: d(-2), closeDate: d(16) },
    { negotiationId: "26LS0377", title: "Winter Snow & Ice Removal — Parks Parking Lots, Zone B", solicitationType: "RFA", tradeCategory: "Landscaping", department: "Parks & Recreation", openDate: d(-12), closeDate: d(3) },
    { negotiationId: "26EL0430", title: "LED Streetlight Pole Electrical Repair — On-Call", solicitationType: "RFP", tradeCategory: "Electrical", department: "Public Lighting Authority", openDate: d(-1), closeDate: d(21) },
    { negotiationId: "26SC0415", title: "Access Control & CCTV Upgrade — Police Precinct 7", solicitationType: "RFP", tradeCategory: "Low-Voltage/Security", department: "Detroit Police Department", openDate: d(-4), closeDate: d(18) },
    { negotiationId: "26CA0402", title: "ADA Restroom Alterations — Coleman A. Young Municipal Center", solicitationType: "RFQ", tradeCategory: "Commercial Alteration", department: "General Services Department", openDate: d(-6), closeDate: d(10) },
    { negotiationId: "DHC-26-117", title: "Unit Turn Plumbing & Fixture Replacement — Scattered Sites", solicitationType: "RFQ", tradeCategory: "Plumbing", department: "Detroit Housing Commission", openDate: d(-3), closeDate: d(14) },
    { negotiationId: "DHC-26-121", title: "Boiler Replacement — Senior High-Rise (HUD Capital Fund)", solicitationType: "RFP", tradeCategory: "HVAC", department: "Detroit Housing Commission", openDate: d(-7), closeDate: d(25) },
    { negotiationId: "26LS0433", title: "Vacant Lot Mowing & Blight Maintenance — District 5", solicitationType: "RFA", tradeCategory: "Landscaping", department: "Land Bank / GSD", openDate: d(0), closeDate: d(30) },
  ];
  for (const x of digest) {
    await prisma.municipalBidDigest.create({ data: { ...x, sourcePortal: x.negotiationId.startsWith("DHC") ? "Detroit Housing Commission" : "City of Detroit supplier portal", isSample: true } });
  }

  // Active job postings
  const j1 = await prisma.jobPosting.create({ data: { buyerId: dhc.id, title: "DHC Hybrid Site ADA Door & Security Upgrade", description: "Install ADA-compliant automatic door operators at 6 entrances and integrate fob access control with existing camera system across two DHC hybrid sites. Occupied buildings; work must be phased to maintain resident access.", tradeCategory: "Commercial Alteration", zipCode: "48207", budgetMin: 85000, budgetMax: 120000, timeline: "Start Jan 2027 · 10 weeks", requiresBond: true, requiresPrevailingWage: true, preferredBadgesJson: JSON.stringify(["HUD Section 3", "Detroit-Based"]), status: "OPEN" } });
  const j2 = await prisma.jobPosting.create({ data: { buyerId: uprep.id, title: "UPrep Multi-Campus HVAC & Grounds Maintenance", description: "Annual preventive maintenance for 38 RTUs and 4 boilers across 3 campuses, plus weekly grounds care and snow removal. Two-year contract with option year.", tradeCategory: "HVAC", zipCode: "48202", budgetMin: 140000, budgetMax: 185000, timeline: "Feb 2027 – Jan 2029", requiresBond: false, requiresPrevailingWage: false, preferredBadgesJson: JSON.stringify(["MBE", "Detroit-Based"]), status: "OPEN" } });
  const j3 = await prisma.jobPosting.create({ data: { buyerId: city.id, title: "Recreation Center Gym Lighting LED Retrofit", description: "Replace 96 metal-halide high-bay fixtures with LED, add occupancy controls. Davis-Bacon wages apply.", tradeCategory: "Electrical", zipCode: "48214", budgetMin: 38000, budgetMax: 52000, timeline: "6 weeks · Spring 2027", requiresBond: true, requiresPrevailingWage: true, preferredBadgesJson: JSON.stringify(["Detroit-Based"]), status: "OPEN" } });
  const j4 = await prisma.jobPosting.create({ data: { buyerId: cont.id, title: "Continental — 12-Unit Turn Plumbing Package", description: "Replace faucets, toilets, and shutoff valves in 12 vacant units; snake and camera main stacks.", tradeCategory: "Plumbing", zipCode: "48204", budgetMin: 3200, budgetMax: 4800, timeline: "2 weeks · ASAP", requiresBond: false, requiresPrevailingWage: false, preferredBadgesJson: "[]", status: "OPEN" } });

  await prisma.bidSubmission.createMany({ data: [
    { jobId: j1.id, contractorId: corktown.id, amount: 104500, timelineEstimate: "9 weeks", notes: "Includes Midtown SecureTech as access-control sub; COI on file in vault.", status: "SHORTLISTED" },
    { jobId: j1.id, contractorId: profiles[9].id, amount: 112000, timelineEstimate: "10 weeks", notes: "Phased plan attached." },
    { jobId: j2.id, contractorId: mcc.id, amount: 161000, timelineEstimate: "24 months", notes: "Grounds via Belle Isle Grounds & Snow (Section 3)." },
    { jobId: j3.id, contractorId: profiles[1].id, amount: 44800, timelineEstimate: "5 weeks", notes: "Utility rebate application included." },
    { jobId: j4.id, contractorId: profiles[2].id, amount: 4150, timelineEstimate: "8 days", notes: "" },
  ] });

  // ---------- Placeholder before/after images (clearly sample artwork) ----------
  const art = (label: string, a: string, b: string) =>
    "data:image/svg+xml;base64," +
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="640" height="420" fill="url(#g)"/><text x="24" y="392" font-family="Arial" font-size="28" font-weight="bold" fill="#fff">${label}</text><text x="24" y="44" font-family="Arial" font-size="16" fill="#ffffffcc">SAMPLE PHOTO</text></svg>`,
    ).toString("base64");

  const fee = (t: number) => (t >= 5000 ? 5 : 10);
  const mkEscrow = (jobId: string, contractorId: string, total: number, extra: Record<string, unknown>) => {
    const pct = fee(total);
    const f = Math.round((total * pct) / 100);
    return prisma.escrowTransaction.create({
      data: { jobId, contractorId, totalAmount: total, depositAmount: Math.round(total * 0.3), platformFeePercent: pct, platformFeeAmount: f, netPayoutAmount: total - f, ...extra },
    });
  };
  const doneJob = (buyerId: string, title: string, trade: string, zip: string, amt: number, daysAgo: number, status = "COMPLETED") =>
    prisma.jobPosting.create({ data: { buyerId, title, description: title, tradeCategory: trade, zipCode: zip, budgetMin: Math.round(amt * 0.9), budgetMax: Math.round(amt * 1.1), timeline: "Completed", status, createdAt: d(-daysAgo) } });

  // History: released escrows over the last few months (drives revenue numbers)
  const history: [string, string, string, string, number, number, number][] = [
    [cont.id, "Boiler Room Emergency Repair — Lafayette Towers", "HVAC", "48207", 7800, 70, 0],
    [cont.id, "Gutter Repair — 4 Townhomes", "Roofing", "48075", 2100, 55, 10],
    [uprep.id, "Gym Floor Outlet & Panel Upgrade", "Electrical", "48202", 12400, 48, 1],
    [city.id, "Rec Center Parking Lot Snow Contract (Jan)", "Landscaping", "48215", 9600, 40, 4],
    [dhc.id, "Unit Turn Plumbing — 6 Units", "Plumbing", "48204", 4300, 33, 2],
    [cont.id, "Lobby Camera & Fob Reader Install", "Low-Voltage/Security", "48201", 6800, 26, 6],
    [uprep.id, "Classroom Wing Ceiling & Lighting Refresh", "Commercial Alteration", "48216", 31500, 18, 5],
  ];
  for (const [buyerId, title, trade, zip, amt, ago, pi] of history) {
    const j = await doneJob(buyerId, title, trade, zip, amt, ago + 20);
    await mkEscrow(j.id, profiles[pi].id, amt, { status: "RELEASED", releasedAt: d(-ago), releaseReason: ago % 2 ? "AUTO_INSPECTION_WINDOW" : "BUYER_APPROVED", createdAt: d(-ago - 14) });
  }

  // DHC job in its 7-day inspection window (demo buyer can approve or flag)
  const dhcDone = await doneJob(dhc.id, "DHC Scattered-Site Furnace Replacements (Phase 1)", "HVAC", "48207", 46200, 12, "IN_PROGRESS");
  const insp = await mkEscrow(dhcDone.id, mcc.id, 46200, { status: "PROOF_SUBMITTED", inspectionWindowEndsAt: d(5), createdAt: d(-12) });
  await prisma.completionProof.create({ data: { escrowId: insp.id, beforeImage: art("Before: failed 1998 furnace", "#475569", "#1e293b"), afterImage: art("After: 96% AFUE furnace installed", "#2563eb", "#1e3a8a"), note: "6 of 6 units complete. Permits closed, startup sheets attached." } });

  // Continental job funded and in progress
  const contJob = await doneJob(cont.id, "Laundry Room Electrical Upgrade — 2 Buildings", "Electrical", "48238", 3900, 6, "IN_PROGRESS");
  await mkEscrow(contJob.id, profiles[8].id, 3900, { status: "FUNDED", createdAt: d(-5) });

  // Disputed job awaiting contractor response (routes to Ops automatically)
  const dispJob = await doneJob(cont.id, "Senior Center Gutter & Downspout Replacement", "Roofing", "48075", 3400, 15, "IN_PROGRESS");
  const dispEsc = await mkEscrow(dispJob.id, profiles[10].id, 3400, { status: "DISPUTED", createdAt: d(-15) });
  await prisma.completionProof.create({ data: { escrowId: dispEsc.id, beforeImage: art("Before: sagging gutters", "#64748b", "#334155"), afterImage: art("After: new 6in seamless gutters", "#0ea5e9", "#1e40af") } });
  await prisma.dispute.create({ data: { escrowId: dispEsc.id, raisedBy: "BUYER", reason: "Two downspouts on the north side still drain onto the walkway.", buyerEvidence: "Photos from Dec 2 rain show water pooling at the north entrance.", createdAt: d(-1) } });

  // Demo contractor (Corktown) jobs: one waiting for completion photos, one finished (can publish a spotlight)
  const ckActive = await doneJob(dhc.id, "DHC Community Room Accessible Entry & Ramp", "Commercial Alteration", "48207", 28600, 9, "IN_PROGRESS");
  await mkEscrow(ckActive.id, corktown.id, 28600, { status: "FUNDED", createdAt: d(-8) });
  const ckDone = await doneJob(cont.id, "Leasing Office ADA Counter & Door Hardware", "Commercial Alteration", "48216", 11800, 30);
  const ckEsc = await mkEscrow(ckDone.id, corktown.id, 11800, { status: "RELEASED", releasedAt: d(-3), releaseReason: "BUYER_APPROVED", createdAt: d(-24) });
  await prisma.completionProof.create({ data: { escrowId: ckEsc.id, beforeImage: art("Before: 1980s leasing counter", "#64748b", "#1e293b"), afterImage: art("After: ADA counter + lever hardware", "#d97706", "#1e3a8a"), note: "Punch list complete." } });
  await prisma.jobPosting.update({ where: { id: j1.id }, data: { requiresSection3: true, buildingType: "PUBLIC_HOUSING", fundingSource: "HUD_CAPITAL_FUND" } });

  // Referral rewards ledger for the demo contractor (2 of 3 toward Founding Detroit Pro)
  await prisma.referral.createMany({ data: [
    { referrerContractorId: corktown.id, kind: "PEER_CONTRACTOR", refereeName: "Midtown SecureTech Inc.", status: "VERIFIED", reward: "FREE_MONTH", createdAt: d(-40) },
    { referrerContractorId: corktown.id, kind: "PEER_CONTRACTOR", refereeName: "Packard Plaza Construction Corp.", status: "VERIFIED", reward: "FREE_MONTH", createdAt: d(-22) },
    { referrerContractorId: corktown.id, kind: "PEER_CONTRACTOR", refereeName: "Hamtramck Heating & Air LLC", status: "PENDING", reward: "FREE_MONTH", createdAt: d(-6) },
    { referrerContractorId: corktown.id, kind: "BID_READY", refereeName: "Wolverine Power & Light LLC", status: "PAID", reward: "BOUNTY_150", rewardAmount: 150, createdAt: d(-37) },
    { referrerContractorId: corktown.id, kind: "BUYER", refereeName: "Woodward Property Partners", status: "VERIFIED", reward: "BUYER_CREDIT_100", rewardAmount: 100, createdAt: d(-30) },
  ] });
  await prisma.contractorProfile.update({ where: { id: corktown.id }, data: { referralCredits: 2 } });
  const ham = await prisma.contractorProfile.findFirst({ where: { legalName: "Hamtramck Heating & Air LLC" } });
  const ckRef = await prisma.contractorReference.findFirst({ where: { contractorId: corktown.id } });
  if (ham && ckRef) await prisma.contractorProfile.update({ where: { id: ham.id }, data: { referredByToken: ckRef.verificationToken } });

  // Prime-to-sub teaming on the DHC ADA bid
  const primeBid = await prisma.bidSubmission.findFirst({ where: { jobId: j1.id, contractorId: corktown.id } });
  if (primeBid) await prisma.teamMember.create({ data: { bidId: primeBid.id, contractorId: profiles[6].id, role: "SUB", splitPercent: 22 } });

  // Detroit Project Spotlights
  const spots = [
    { c: mcc, title: "Boiler plant replacement keeps 140 seniors warm", hood: "Lafayette Park", zip: "48207", review: "Saved us a winter. Zero downtime for residents.", who: "R. King, Lafayette Park Co-op" },
    { c: corktown, title: "ADA lobby renovation, start to finish in 6 weeks", hood: "Corktown", zip: "48216", review: "On time, clean site, paperwork always complete.", who: "A. Brooks, Continental Management" },
    { c: profiles[1], title: "96-fixture LED gym retrofit cuts energy use 60%", hood: "Jefferson-Chalmers", zip: "48214", review: "Lights look amazing and the utility rebate covered a third.", who: "Facilities Manager, UPrep" },
    { c: profiles[4], title: "Year-round grounds care for a 3-campus district", hood: "East English Village", zip: "48215", review: "Snow cleared before the buses every single morning.", who: "Operations, UPrep" },
  ];
  for (const [k, s] of spots.entries()) {
    await prisma.spotlight.create({ data: { contractorId: s.c.id, title: s.title, neighborhood: s.hood, zipCode: s.zip, beforeImage: art("Before", "#64748b", "#1e293b"), afterImage: art("After", k % 2 ? "#d97706" : "#2563eb", "#1e3a8a"), rating: 5, review: s.review, reviewer: s.who, createdAt: d(-k * 6) } });
  }

  // Other revenue streams
  const orders: [string, number, string, number][] = [
    ["CAPABILITY_STATEMENT", 199, "Capability Statement — Corktown Builders", 3],
    ["CAPABILITY_STATEMENT", 199, "Capability Statement — Eastside Electric", 9],
    ["CAPABILITY_STATEMENT", 199, "Capability Statement — Midtown SecureTech", 15],
    ["CAPABILITY_STATEMENT", 199, "Capability Statement — Brightmoor Green", 22],
    ["CAPABILITY_STATEMENT", 199, "Capability Statement — Rouge River Roofing", 41],
    ["CONCIERGE_ORGANIZED", 1000, "Bid-Ready intake — Belle Isle Grounds", 12],
    ["CONCIERGE_DISORGANIZED", 1500, "Bid-Ready intake — Wolverine Power & Light", 37],
    ["FACTORING_REFERRAL", 693, "1.5% referral on $46,200 DHC invoice", 4],
    ["FACTORING_REFERRAL", 473, "1.5% referral on $31,500 UPrep invoice", 17],
  ];
  for (const [kind, amount, description, ago] of orders) await prisma.revenueOrder.create({ data: { kind, amount, description, createdAt: d(-ago) } });

  await prisma.workshopRegistration.createMany({ data: [
    { name: "Darnell Price", email: "dprice@demo.com", companyName: "Price Electric LLC", tier: "VIP", pricePaid: 1497, trialCodeIssued: "BIGPIVOT60", checkedIn: true },
    { name: "Keisha Morgan", email: "kmorgan@demo.com", companyName: "Morgan Mechanical", tier: "ELITE", pricePaid: 697, trialCodeIssued: "BIGPIVOT60", checkedIn: true },
    { name: "Luis Ortega", email: "lortega@demo.com", companyName: "Ortega Concrete LLC", tier: "POWER", pricePaid: 297, trialCodeIssued: "BIGPIVOT60" },
    { name: "Brenda Hayes", email: "bhayes@demo.com", companyName: "Hayes Cleaning Co.", tier: "POWER", pricePaid: 297, trialCodeIssued: null },
    { name: "Andre Wilson", email: "awilson@demo.com", companyName: "Wilson Roofing", tier: "ELITE", pricePaid: 697, trialCodeIssued: "BIGPIVOT60" },
  ] });

  await prisma.auditEvent.createMany({ data: [
    { actor: "seed", action: "platform.launched", detailJson: JSON.stringify({ note: "Demo data loaded" }) },
  ] });

  // Demo data version: ensure-db reloads the demo data automatically when this file's number changes.
  const seedVersion = readFileSync("prisma/seed-version.txt", "utf8").trim();
  await prisma.systemStatus.upsert({ where: { key: "seed.version" }, update: { value: JSON.stringify(seedVersion) }, create: { key: "seed.version", value: JSON.stringify(seedVersion) } });

  console.log(`Seeded ${profiles.length} verified contractors, ${digest.length} bid digest rows, 4 open jobs, revenue history, spotlights and a dispute.`);
}

main().finally(() => prisma.$disconnect());
