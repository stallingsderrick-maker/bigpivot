import { OnboardingWizard } from "./Wizard";

export const metadata = { title: "Get Verified · Big Pivot" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string; promo?: string }> }) {
  const { ref, promo } = await searchParams;
  return <OnboardingWizard referredByToken={ref} promo={promo} />;
}
