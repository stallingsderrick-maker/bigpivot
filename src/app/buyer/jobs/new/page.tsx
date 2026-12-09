import { ScopeWizard } from "./ScopeWizard";
import { TASKS } from "@/lib/estimator";
import { aiAvailable } from "@/lib/ai";

export const metadata = { title: "Post a Scope · Big Pivot" };

export default function Page() {
  return <ScopeWizard tasks={TASKS} ai={aiAvailable()} />;
}
