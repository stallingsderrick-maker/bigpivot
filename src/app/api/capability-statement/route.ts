import { renderToBuffer } from "@react-pdf/renderer";
import { CapabilityPdf } from "./pdf";
import type { CapabilityData } from "@/lib/capability";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const data = (await req.json()) as CapabilityData;
  // Security rule: only a masked EIN may ever be rendered.
  const safe = { ...data, einMasked: data.einMasked && /^\*\*-\*\*\*/.test(data.einMasked) ? data.einMasked : "" };
  const buf = await renderToBuffer(CapabilityPdf({ d: safe }));
  const filename = `${(data.companyName || "capability").replace(/[^a-z0-9]+/gi, "-")}-Capability-Statement.pdf`;
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"` },
  });
}
