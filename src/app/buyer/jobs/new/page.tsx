import { ScopeWizard } from "./ScopeWizard";
import { ProcessSteps } from "@/components/ProcessSteps";
import { TASKS } from "@/lib/estimator";
import { aiAvailable } from "@/lib/ai";

export const metadata = { title: "Post a Scope · Big Pivot" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  // Optional prefill from links like /buyer/jobs/new?trade=Landscaping&task=cleanup&details=...
  const trade = sp.trade && sp.trade in TASKS ? sp.trade : undefined;
  return <><ProcessSteps flow="buyer" current={0} /><ScopeWizard tasks={TASKS} ai={aiAvailable()} prefill={trade ? { trade, taskKey: sp.task ?? "", details: (sp.details ?? "").slice(0, 300), buildingType: sp.building } : undefined} /></>;
}
