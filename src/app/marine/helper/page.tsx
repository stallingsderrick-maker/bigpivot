import { marineAccess } from "@/lib/marine/access";
import { PreviewNote } from "../ui";
import { HelperChat } from "./HelperChat";
import { Explainer } from "@/components/easy/EasyMode";

export default async function Helper() {
  const { featureOff, v } = await marineAccess("boatHelper");
  return (
    <div className="mx-auto max-w-2xl">
      <PreviewNote show={featureOff} what="The Boat Helper" />
      <h1 className="text-2xl font-extrabold text-navy">Boat Helper</h1>
      <p className="text-slate-600">{v.as === "PRO" ? "Ask about the app, levels, getting paid — or paste notes and ask for a clean quote." : "Ask about a problem, a price, or how the app works."}</p>
      <Explainer title="Can I trust the answers?">It&apos;s guidance, not a diagnosis. For anything beyond simple checks, book a diagnostic. In an emergency on the water, call VHF 16 or 911.</Explainer>
      <HelperChat />
    </div>
  );
}
