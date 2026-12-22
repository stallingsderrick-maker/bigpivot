import { syncPayoutAccount } from "@/lib/payments";

// Contractors land here after Stripe's payout setup.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const c = u.searchParams.get("c");
  let ok = false;
  if (c) { try { ok = await syncPayoutAccount(c); } catch (e) { console.error("[stripe connect]", e instanceof Error ? e.message : e); } }
  return new Response(null, { status: 303, headers: { Location: `/contractor?payouts=${ok ? "ready" : "pending"}` } });
}
