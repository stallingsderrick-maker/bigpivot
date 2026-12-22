import { marineAccess } from "@/lib/marine/access";
import { PreviewNote } from "../ui";
import { Checker } from "./Checker";
import { Explainer } from "@/components/easy/EasyMode";

export default async function Diagnose() {
  const { featureOff } = await marineAccess("symptomChecker");
  return (
    <div className="mx-auto max-w-2xl">
      <PreviewNote show={featureOff} what="The symptom checker" />
      <h1 className="text-2xl font-extrabold text-navy">What&apos;s wrong with my boat?</h1>
      <p className="text-slate-600">Pick what&apos;s happening and answer a few questions. You&apos;ll see the likely causes, safe things to check yourself, and typical costs.</p>
      <Explainer title="Is this a diagnosis?">No — it&apos;s a helpful guess based on common problems. A mechanic confirms it. Your answers are sent along with your booking so they arrive knowing more.</Explainer>
      <Checker />
    </div>
  );
}
