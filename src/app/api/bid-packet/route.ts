import { renderToBuffer } from "@react-pdf/renderer";
import { getRole } from "@/lib/role";
import { getDemoContractor } from "@/lib/identity";
import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/public";
import { gateChecks } from "@/lib/gate";
import { audit } from "@/lib/audit";
import { BidPacketPdf } from "./pdf";

export const runtime = "nodejs";

// 1-click bid packet: stamps the target agency as Certificate Holder and bundles compliance status.
// Never includes raw EIN/W-9/bank data, and never stores external portal passwords.
export async function GET(req: Request) {
  if ((await getRole()) !== "CONTRACTOR") return new Response("Verified contractors only", { status: 403 });
  const c = await getDemoContractor();
  if (!c) return new Response("Not found", { status: 404 });
  const u = new URL(req.url);
  const target = (u.searchParams.get("target") || "City of Detroit").slice(0, 120);
  const ref = (u.searchParams.get("ref") || "").slice(0, 40);
  const title = (u.searchParams.get("title") || "").slice(0, 200);
  const refs = await prisma.contractorReference.findMany({ where: { contractorId: c.id, verified: true }, select: { contactName: true, companyName: true, projectSummary: true, rating: true } });
  const subs = await prisma.subcontractorCOI.findMany({ where: { contractorId: c.id }, select: { subCompanyName: true, trade: true, status: true, expiresAt: true } });
  const buf = await renderToBuffer(
    BidPacketPdf({
      target, ref, title,
      c: {
        legalName: c.legalName, dbaName: c.dbaName, entityType: c.entityType, trade: c.primaryTrade, einMasked: c.einMasked, lara: c.laraLicenseNumber,
        gl: c.glCoverageAmount, glExpires: c.glExpiresAt.toLocaleDateString("en-US"), additionalInsured: c.additionalInsuredEntities, badges: parseJson<string[]>(c.badgesJson, []),
        bonded: c.hasPerformanceBond, davisBacon: c.davisBaconReady, hud: c.hudCapitalFundReady, bio: c.bio, years: c.yearsInBusiness, zip: c.zipCode,
      },
      checks: gateChecks(c),
      refs,
      subs: subs.map((s) => ({ ...s, expiresAt: s.expiresAt.toLocaleDateString("en-US") })),
    }),
  );
  await audit(c.legalName, "bid_packet.assembled", "BidPacket", ref, { target });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="Bid-Packet-${(ref || "scope").replace(/[^a-z0-9-]/gi, "")}-${c.legalName.replace(/[^a-z0-9]+/gi, "-")}.pdf"` },
  });
}
