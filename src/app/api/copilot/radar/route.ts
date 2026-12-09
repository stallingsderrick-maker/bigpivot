import { getRole } from "@/lib/role";
import { radarItems, RADAR_BRIEF } from "@/lib/radar";
import { healthReport } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET() {
  if ((await getRole()) !== "SUPER_ADMIN") return new Response("Forbidden", { status: 403 });
  const [items, health] = await Promise.all([radarItems(), healthReport()]);
  return Response.json({ items, brief: RADAR_BRIEF, health });
}
