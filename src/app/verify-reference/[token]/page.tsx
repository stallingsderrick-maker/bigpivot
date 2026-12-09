import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/public";
import { ReferenceFlow } from "./ReferenceFlow";

export default async function VerifyReferencePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ref = await prisma.contractorReference.findUnique({
    where: { verificationToken: token },
    select: {
      contactName: true, companyName: true, projectSummary: true, verified: true, claimedBuyer: true,
      contractor: { select: { legalName: true, dbaName: true, primaryTrade: true, badgesJson: true, laraVerified: true, glCoverageAmount: true } },
    },
  });
  if (!ref) notFound();
  return (
    <ReferenceFlow
      token={token}
      reference={{ contactName: ref.contactName, companyName: ref.companyName, projectSummary: ref.projectSummary, verified: ref.verified, claimedBuyer: ref.claimedBuyer }}
      contractor={{ name: ref.contractor.dbaName ?? ref.contractor.legalName, legalName: ref.contractor.legalName, trade: ref.contractor.primaryTrade, badges: parseJson<string[]>(ref.contractor.badgesJson, []) }}
    />
  );
}
