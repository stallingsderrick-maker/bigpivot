import { prisma } from "./prisma";

// Parses bid digest CSV: NegotiationID,Title,Type,Trade,OpenDate,CloseDate,Department
export async function importDigestCsv(csv: string, opts: { isSample: boolean }) {
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let imported = 0;
  const errors: string[] = [];
  for (const line of lines) {
    if (/^negotiation/i.test(line)) continue;
    const [negotiationId, title, solicitationType, tradeCategory, openDate, closeDate, department] = line.split(",").map((s) => s?.trim());
    if (!negotiationId || !title || !closeDate) { errors.push(`Skipped: ${line.slice(0, 40)}`); continue; }
    const open = new Date(openDate), close = new Date(closeDate);
    if (isNaN(open.getTime()) || isNaN(close.getTime())) { errors.push(`Bad date: ${negotiationId}`); continue; }
    const data = {
      title, solicitationType: solicitationType || "RFQ", tradeCategory: tradeCategory || "Commercial Alteration",
      openDate: open, closeDate: close, department: department || "", isSample: opts.isSample,
    };
    await prisma.municipalBidDigest.upsert({
      where: { negotiationId },
      update: data,
      create: { negotiationId, ...data, sourcePortal: negotiationId.startsWith("DHC") ? "Detroit Housing Commission" : "City of Detroit supplier portal" },
    });
    imported++;
  }
  return { imported, errors };
}
