import { prisma } from "../prisma";
import { getStatus, setStatus } from "../status";
import { SAMPLE_BOATER, SAMPLE_PRO } from "./identity";

const day = 86_400_000;
const at = (d: number, h = 12) => { const x = new Date(Date.now() + d * day); x.setHours(h, 0, 0, 0); return x; };
const J = (v: unknown) => JSON.stringify(v);
const hours = (open: string, sun = "") => J({ mon: open, tue: open, wed: open, thu: open, fri: open, sat: open, sun });

// Small, believable sample data for the marine app. All business names are made up and flagged sample.
export async function ensureMarineSamples() {
  await ensureFunSamples();
  if (await getStatus("marine.samples.v1")) return;
  const ray = await prisma.marinePro.create({ data: { name: SAMPLE_PRO, business: "Ray's Mobile Marine", phone: "313-555-0161", email: "ray@sample.marine", zip: "48045", idChecked: true, tradesJson: J(["Engine mechanic"]), boatTypesJson: J(["OUTBOARD", "PONTOON"]), brandsJson: J(["Mercury", "Yamaha"]), bio: "Mobile outboard mechanic, 15 years on Lake St. Clair. Comes to your dock.", rating: 4.9, reviews: 14, jobsDone: 22, fixedRight: 19, fixAnswers: 20, onTimeJobs: 20, sample: true } });
  await prisma.marinePro.createMany({ data: [
    { name: "Tony Russo", business: "Lakeshore Marine Service LLC", phone: "586-555-0142", email: "tony@sample.marine", zip: "48047", idChecked: true, businessReg: true, insured: true, tradesJson: J(["Engine mechanic"]), boatTypesJson: J(["OUTBOARD", "INBOARD", "CRUISER"]), brandsJson: J(["MerCruiser", "Volvo Penta", "Mercury"]), bio: "Inboard and sterndrive specialists with a service yard.", rating: 4.7, reviews: 31, jobsDone: 48, fixedRight: 41, fixAnswers: 45, onTimeJobs: 42, sample: true },
    { name: "Dana Cole", business: "Clinton River Marine Electric LLC", phone: "586-555-0177", email: "dana@sample.marine", zip: "48038", idChecked: true, businessReg: true, insured: true, certsJson: J(["ABYC Marine Electrical"]), tradesJson: J(["Marine electrical"]), boatTypesJson: J(["OUTBOARD", "PONTOON", "SAIL", "CRUISER"]), brandsJson: J(["Other"]), bio: "Batteries, wiring, electronics and charging systems.", rating: 4.8, reviews: 19, jobsDone: 26, fixedRight: 24, fixAnswers: 25, onTimeJobs: 25, sample: true },
    { name: "Marcus Shaw", business: "Shine Boat Wraps & Detail", phone: "313-555-0119", email: "marcus@sample.marine", zip: "48236", idChecked: true, businessReg: true, tradesJson: J(["Wraps & detailing"]), boatTypesJson: J(["OUTBOARD", "PONTOON", "PWC", "CRUISER"]), bio: "Wraps, graphics, ceramic coating and full details.", rating: 4.8, reviews: 9, jobsDone: 11, fixedRight: 0, fixAnswers: 0, onTimeJobs: 10, sample: true },
    { name: "Kim Alvarez", business: "Deep Blue Diving Services", phone: "586-555-0130", email: "kim@sample.marine", zip: "48045", idChecked: true, businessReg: true, insured: true, tradesJson: J(["Diver"]), boatTypesJson: J(["OUTBOARD", "INBOARD", "PONTOON", "SAIL", "CRUISER"]), bio: "Lost props, hull cleaning, zinc changes and mooring checks.", rating: 4.9, reviews: 12, jobsDone: 17, fixedRight: 0, fixAnswers: 0, onTimeJobs: 17, sample: true },
  ] });
  const sam = await prisma.boater.create({ data: { name: SAMPLE_BOATER, phone: "586-555-0100", email: "sam@sample.marine", emergencyName: "Jordan Rivers", emergencyPhone: "586-555-0199", favoritesJson: J([ray.id]), sample: true, boats: { create: [{ name: "Reel Time", type: "PONTOON", make: "Bennington 22", engine: "Yamaha", year: 2018, keptAt: "Harbor Point Marina" }] } }, include: { boats: true } });

  const job = await prisma.marineJob.create({ data: { boaterId: sam.id, boatId: sam.boats[0].id, proId: ray.id, symptom: "Overheating / alarm beeping", details: "Alarm went off twice last weekend; weak water stream.", location: "Harbor Point Marina, dock C-14", status: "IN_PROGRESS", release: "FAVORITES", diagFee: 125, diagnosis: "Water pump impeller is worn and cracked. Thermostat looks fine.", quoteLabor: 280, quoteParts: 120, quoteNotes: "Replace impeller and gasket kit, test run at the dock.", paymentNote: "Diagnostic $125 paid. Repair $400 held until you approve the work.", lastUpdateAt: at(-9), createdAt: at(-14) } });
  await prisma.marineUpdate.createMany({ data: [
    { jobId: job.id, who: SAMPLE_BOATER, text: "Booked a diagnostic — sent to my favorite mechanic first.", createdAt: at(-14) },
    { jobId: job.id, who: SAMPLE_PRO, text: "Inspected at the dock. Impeller is cracked — quote posted.", createdAt: at(-12) },
    { jobId: job.id, who: SAMPLE_BOATER, text: "Approved the $400 quote. Repair money is held.", createdAt: at(-11) },
    { jobId: job.id, who: SAMPLE_PRO, text: "Ordered the impeller kit from Bayside Marine Parts.", createdAt: at(-9) },
  ] });
  await prisma.marinePart.create({ data: { jobId: job.id, part: "Water pump impeller kit (Yamaha F115)", shop: "Bayside Marine Parts", orderNo: "BMP-20417", amount: 120, eta: at(-3), status: "ORDERED", paidTo: "Bayside Marine Parts", lastUpdate: at(-9), createdAt: at(-9) } });
  await prisma.marineJob.create({ data: { boaterId: sam.id, boatId: sam.boats[0].id, symptom: "Trim / tilt won't move", details: "Hear a click, no motor sound.", location: "Harbor Point Marina, dock C-14", status: "REQUESTED", release: "FAVORITES", opensToAllAt: at(0, 23), diagFee: 110 } });

  await prisma.marinePlace.createMany({ data: [
    { name: "Harbor Point Marina", kind: "MARINA", address: "Harrison Twp, MI", lat: 42.58, lng: -82.81, phone: "586-555-0200", hoursJson: hours("8-18", "9-15"), amenities: J(["Fuel", "Pump-out", "Transient slips", "Repair yard"]), rating: 4.5, reviews: 41, partner: true, sample: true },
    { name: "Anchor Bay Yacht Basin", kind: "MARINA", address: "New Baltimore, MI", lat: 42.68, lng: -82.74, phone: "586-555-0210", hoursJson: hours("8-17"), amenities: J(["Fuel", "Transient slips", "Showers"]), rating: 4.3, reviews: 22, sample: true },
    { name: "North Shore Public Launch", kind: "RAMP", address: "St. Clair Shores, MI", lat: 42.52, lng: -82.87, hoursJson: hours("5-22", "5-22"), amenities: J(["4 lanes", "Trailer parking"]), rating: 4.1, reviews: 63, sample: true },
    { name: "The Dockside Grill", kind: "RESTAURANT", address: "Harrison Twp, MI", lat: 42.59, lng: -82.80, phone: "586-555-0230", hoursJson: hours("11-22", "11-21"), amenities: J(["Boat-up docking", "Patio"]), rating: 4.4, reviews: 88, sample: true },
    { name: "Mariner's Table", kind: "RESTAURANT", address: "St. Clair Shores, MI", lat: 42.50, lng: -82.88, phone: "586-555-0240", hoursJson: hours("11-23", "10-21"), amenities: J(["Boat-up docking", "Live music Fri"]), rating: 4.2, reviews: 54, sample: true },
    { name: "Gull Point Sandbar", kind: "BEACH", address: "Lake St. Clair", lat: 42.55, lng: -82.71, hoursJson: "{}", amenities: J(["Raft-ups", "Shallow water"]), rating: 4.7, reviews: 37, sample: true },
    { name: "Lakeview Park", kind: "PARK", address: "St. Clair Shores, MI", lat: 42.49, lng: -82.89, hoursJson: hours("7-21", "7-21"), amenities: J(["Picnic", "Restrooms"]), rating: 4.3, reviews: 19, sample: true },
    { name: "Bayside Marine Parts", kind: "PARTS", address: "Harrison Twp, MI", lat: 42.60, lng: -82.83, phone: "586-555-0250", hoursJson: hours("8-18", "10-14"), amenities: J(["OEM parts", "Battery testing"]), rating: 4.6, reviews: 45, partner: true, sample: true },
    { name: "Lakeside Machine & Engine", kind: "MACHINE_SHOP", address: "Roseville, MI", lat: 42.51, lng: -82.94, phone: "586-555-0260", hoursJson: J({ mon: "7-16", tue: "7-16", wed: "7-16", thu: "7-16", fri: "7-15", sat: "", sun: "" }), amenities: J(["Engine rebuilds", "Machining"]), rating: 4.4, reviews: 18, sample: true },
  ] });

  const crew = await prisma.marineGroup.create({ data: { name: "Anchor Bay Pontoon Crew", description: "Pontoon owners on Anchor Bay — raft-ups, help and good times.", privacy: "PUBLIC", owner: SAMPLE_BOATER, members: J([{ name: SAMPLE_BOATER, phone: "586-555-0100" }, { name: "Lisa M.", phone: "586-555-0111" }, { name: "Dre W.", phone: "586-555-0112" }, { name: "Pat K.", phone: "586-555-0113" }]), sample: true } });
  await prisma.marineGroup.create({ data: { name: "Harbor Point Marina", description: "Everyone docked at Harbor Point.", privacy: "PUBLIC", marina: "Harbor Point Marina", owner: "Big Pivot", members: J([{ name: SAMPLE_BOATER, phone: "586-555-0100" }]), sample: true } });
  await prisma.marineGroup.create({ data: { name: "Sailors of St. Clair", description: "Private group for racing crews.", privacy: "PRIVATE", owner: "Lisa M.", members: J([{ name: "Lisa M.", phone: "586-555-0111" }]), sample: true } });
  await prisma.marinePost.createMany({ data: [
    { scope: "MARINA", marina: "Harbor Point Marina", kind: "HELP", author: "Dre W.", body: "Battery dead on C dock — anyone have jumper cables or a jump pack?", replies: J([{ author: SAMPLE_BOATER, text: "On my way with a jump pack.", at: at(-1).toISOString() }]), createdAt: at(-1) },
    { groupId: crew.id, scope: "GROUP", kind: "QUESTION", author: "Pat K.", body: "Anyone know a good canvas shop? Bimini zipper broke.", replies: J([{ author: "Lisa M.", text: "Ask in the Shop directory — there are a couple near the bay.", at: at(-2).toISOString() }]), createdAt: at(-2) },
    { scope: "PUBLIC", kind: "QUESTION", author: "Lisa M.", body: "Lost a prop near Gull Point — does anyone know a diver?", replies: J([{ author: "Kim Alvarez", text: "I can dive for it tomorrow morning — book me in the app.", at: at(-3).toISOString() }]), createdAt: at(-3) },
  ] });
  await prisma.marineEvent.createMany({ data: [
    { title: "Spring Launch Day", startsAt: at(120, 10), place: "Harbor Point Marina", kind: "MAIN", description: "Splash day: free safety checks and a cookout.", sample: true },
    { title: "Fourth of July fireworks raft-up", startsAt: at(194, 20), place: "Gull Point Sandbar", kind: "MAIN", description: "Watch the fireworks from the water. Anchor lights on!", sample: true },
    { title: "Fall poker run", startsAt: at(270, 11), place: "Anchor Bay", kind: "MAIN", description: "Five stops, best hand wins. Proceeds to the lake cleanup.", sample: true },
    { title: "Saturday sandbar raft-up", startsAt: at(5, 13), place: "Gull Point Sandbar", kind: "GROUP", groupId: crew.id, description: "Meet at 1 pm, raft up on the north side.", rsvpsJson: J([{ name: SAMPLE_BOATER, status: "GOING", bringing: "Grill" }, { name: "Lisa M.", status: "GOING", bringing: "" }, { name: "Dre W.", status: "MAYBE", bringing: "" }]), bringJson: J([{ item: "Ice", claimedBy: "" }, { item: "Grill", claimedBy: SAMPLE_BOATER }, { item: "Floaties", claimedBy: "" }, { item: "Extra life jackets", claimedBy: "" }, { item: "Bluetooth speaker", claimedBy: "Lisa M." }]), sample: true },
  ] });
  await prisma.marineTrip.create({ data: { name: "Sunset cruise to The Dockside Grill", date: at(6, 17), groupId: crew.id, stopsJson: J(["Harbor Point Marina", "The Dockside Grill", "Harbor Point Marina"]), returnBy: at(6, 22), organizer: SAMPLE_BOATER, boatsJson: J([{ boat: "Reel Time", captain: SAMPLE_BOATER, status: "PLANNED" }, { boat: "Knot Working", captain: "Lisa M.", status: "PLANNED" }]), sample: true } });
  await setStatus("marine.samples.v1", { at: new Date().toISOString() });
}

// Event & fun service pros (added separately so existing databases get them too).
async function ensureFunSamples() {
  if (await getStatus("marine.samples.fun.v1")) return;
  await prisma.marinePro.createMany({ data: [
    { name: "Nina Park", business: "Lens on the Lake Photo & Video", phone: "586-555-0181", email: "nina@sample.marine", zip: "48045", idChecked: true, businessReg: true, insured: true, tradesJson: J(["Photographer / videographer"]), boatTypesJson: J(["OUTBOARD", "PONTOON", "SAIL", "CRUISER"]), bio: "On-the-water photos and drone video for raft-ups, birthdays and boat listings.", rating: 4.9, reviews: 16, jobsDone: 21, onTimeJobs: 21, sample: true },
    { name: "Chris Bell", business: "Raft-Up Party Rentals", phone: "586-555-0182", email: "chris@sample.marine", zip: "48047", idChecked: true, businessReg: true, tradesJson: J(["Party setup", "DJ"]), boatTypesJson: J(["PONTOON", "CRUISER"]), bio: "Floating mats, tents, coolers, lights and a DJ for sandbar parties.", rating: 4.7, reviews: 8, jobsDone: 10, onTimeJobs: 9, sample: true },
    { name: "Capt. Lou Grant", business: "Lou's Captain Service", phone: "586-555-0183", email: "lou@sample.marine", zip: "48045", idChecked: true, businessReg: true, insured: true, certsJson: J(["USCG Captain License"]), tradesJson: J(["Captain for hire"]), boatTypesJson: J(["CRUISER", "SAIL", "PONTOON"]), bio: "Licensed captain to run your boat for parties, deliveries or lessons.", rating: 5.0, reviews: 11, jobsDone: 14, onTimeJobs: 14, sample: true },
  ] });
  await setStatus("marine.samples.fun.v1", { at: new Date().toISOString() });
}
