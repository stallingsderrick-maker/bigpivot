import { getRole } from "@/lib/role";
import { canUseModule } from "@/lib/rollouts";
import { forecast, type Assumptions } from "@/lib/revenue";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await canUseModule(await getRole(), "revenue"))) return new Response("Not found", { status: 404 });
  const b = (await req.json()) as { days: number; overrides: Partial<Assumptions>; standardFeePct?: number; largeFeePct?: number; subscriptionMonthly?: number; extraContractors?: number; extraJobs?: { count: number; avgValue: number }[] };
  const days = [30, 90, 365].includes(b.days) ? b.days : 90;
  const res = await Promise.all([30, 90, 365].map((d) =>
    forecast({ days: d, overrides: b.overrides, extraContractors: b.extraContractors, extraJobs: b.extraJobs, feeOverrides: { standardFeePct: b.standardFeePct, largeFeePct: b.largeFeePct, subscriptionMonthly: b.subscriptionMonthly } }),
  ));
  return Response.json({ selected: res.find((r) => r.days === days), all: res });
}
