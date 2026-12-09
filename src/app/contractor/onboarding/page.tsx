import { OnboardingWizard } from "./Wizard";

export const metadata = { title: "Get Verified · Big Pivot" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  return <OnboardingWizard referredByToken={ref} />;
}
