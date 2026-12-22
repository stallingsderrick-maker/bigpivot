import { finalizeCheckoutSession } from "@/lib/payments";

const safe = (p: string | null) => (p && p.startsWith("/") && !p.startsWith("//") ? p : "/");

// Where Stripe Checkout sends people back. Finishes the order right away (the webhook does the same, whichever comes first).
export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("session_id");
  if (id) {
    try { await finalizeCheckoutSession(id); } catch (e) { console.error("[stripe return]", e instanceof Error ? e.message : e); }
  }
  return new Response(null, { status: 303, headers: { Location: safe(u.searchParams.get("next")) } });
}
