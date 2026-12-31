import { JoinFlow } from "./JoinFlow";
import { PRICING } from "@/lib/fees";
import { cookies } from "next/headers";

export const metadata = { title: "Join Big Pivot — Contractor Sign-Up" };

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ promo?: string; ref?: string }> }) {
  const { promo, ref } = await searchParams;
  const tour = (await cookies()).get("bp_tour")?.value === "1";
  return <JoinFlow tour={tour} promo={(promo ?? PRICING.promoCode).toUpperCase()} trialDays={PRICING.promoTrialDays} referredByToken={ref} />;
}
