// Liveness check for the hosting platform (always 200 while the server is up).
// /api/health is the detailed watchdog report.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ ok: true, at: new Date().toISOString() });
}
