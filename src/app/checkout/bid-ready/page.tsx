import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { gateChecks } from "@/lib/gate";
import { getDemoContractor } from "@/lib/identity";
import { BidReadyCheckout } from "./BidReadyCheckout";
import { stripeMode } from "@/lib/stripe";

export const metadata = { title: "Concierge Bid-Ready · Big Pivot" };

export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; paid?: string }> }) {
  const { c, paid } = await searchParams;
  const p = c ? await prisma.contractorProfile.findUnique({ where: { id: c } }) : await getDemoContractor();
  if (!p) notFound();
  return <BidReadyCheckout contractorId={p.id} name={p.legalName} missing={gateChecks(p).filter((x) => !x.pass).map((x) => x.label)} live={stripeMode() !== "off"} paid={paid === "1"} />;
}
