import { notFound } from "next/navigation";
import { getMarineFeatures, type MarineFeature } from "./features";
import { getMarineViewer } from "./identity";

// Marine pages: hidden from the public until "public" is on; each feature hidden until its switch is on.
// Admins always see everything, with a preview note on anything that's switched off.
export async function marineAccess(feature?: MarineFeature) {
  const [f, v] = await Promise.all([getMarineFeatures(), getMarineViewer()]);
  if (!f.public && !v.admin) notFound();
  if (feature && !f[feature] && !v.admin) notFound();
  return { f, v, featureOff: !!feature && !f[feature] };
}
