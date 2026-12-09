import { runAutomations } from "@/lib/automations";

// For an external scheduler (e.g. GitHub Actions / Vercel Cron) when the app isn't always running.
// Set CRON_SECRET and call with header: Authorization: Bearer <CRON_SECRET>
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const report = await runAutomations({ force: true });
  return Response.json(report);
}
