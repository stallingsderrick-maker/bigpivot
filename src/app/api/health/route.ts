import { alertIfUnhealthy } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await alertIfUnhealthy();
  return Response.json(r, { status: r.ok ? 200 : 503 });
}
