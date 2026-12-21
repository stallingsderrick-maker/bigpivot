import { JoinFlow } from "./JoinFlow";
import { PRICING } from "@/lib/fees";

export const metadata = { title: "Join Big Pivot — Contractor Sign-Up" };

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ promo?: string; ref?: string }> }) {
  const { promo, ref } = await searchParams;
  return <JoinFlow promo={(promo ?? PRICING.promoCode).toUpperCase()} trialDays={PRICING.promoTrialDays} referredByToken={ref} />;
}
