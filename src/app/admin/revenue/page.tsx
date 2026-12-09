import { getRole } from "@/lib/role";
import { AccessDenied } from "@/components/AccessDenied";
import { revenueSnapshot, DEFAULT_ASSUMPTIONS } from "@/lib/revenue";
import { RevenueClient } from "./RevenueClient";

export const metadata = { title: "Revenue & Forecast · Big Pivot" };

export default async function RevenuePage() {
  if ((await getRole()) !== "SUPER_ADMIN") return <AccessDenied who="Super Admin (Derrick)" href="/login?as=SUPER_ADMIN" />;
  const snap = await revenueSnapshot();
  return <RevenueClient snap={JSON.parse(JSON.stringify(snap))} defaults={DEFAULT_ASSUMPTIONS} />;
}
