import { getRole } from "@/lib/role";
import { notFound } from "next/navigation";
import { canUseModule } from "@/lib/rollouts";
import { revenueSnapshot, DEFAULT_ASSUMPTIONS } from "@/lib/revenue";
import { RevenueClient } from "./RevenueClient";

export const metadata = { title: "Revenue & Forecast · Big Pivot" };

export default async function RevenuePage() {
  if (!(await canUseModule(await getRole(), "revenue"))) notFound();
  const snap = await revenueSnapshot();
  return <RevenueClient snap={JSON.parse(JSON.stringify(snap))} defaults={DEFAULT_ASSUMPTIONS} />;
}
