import { OnboardingWizard } from "./Wizard";
import { ProcessSteps } from "@/components/ProcessSteps";

export const metadata = { title: "Get Verified · Big Pivot" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string; promo?: string }> }) {
  const { ref, promo } = await searchParams;
  return <><ProcessSteps flow="contractor" current={1} /><OnboardingWizard referredByToken={ref} promo={promo} /></>;
}
