import { renderToBuffer } from "@react-pdf/renderer";
import { CapabilityPdf } from "./pdf";
import type { CapabilityData } from "@/lib/capability";
import { getRole } from "@/lib/role";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { PRICING } from "@/lib/fees";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const data = (await req.json()) as CapabilityData;
  // Security rule: only a masked EIN may ever be rendered.
  const safe = { ...data, einMasked: data.einMasked && /^\*\*-\*\*\*/.test(data.einMasked) ? data.einMasked : "" };
  const buf = await renderToBuffer(CapabilityPdf({ d: safe }));
  if ((await getRole()) === "CONTRACTOR") {
    // Demo purchase: records the $199 sale (Stripe checkout would sit in front of this when live)
    await prisma.revenueOrder.create({ data: { kind: "CAPABILITY_STATEMENT", amount: PRICING.capabilityStatement, description: `Capability Statement — ${data.companyName}` } });
    await audit(data.companyName, "capability_statement.purchased", "RevenueOrder", "", { amount: PRICING.capabilityStatement });
  }
  const filename = `${(data.companyName || "capability").replace(/[^a-z0-9]+/gi, "-")}-Capability-Statement.pdf`;
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"` },
  });
}
