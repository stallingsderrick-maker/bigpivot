import { getStripe, webhookSecret } from "@/lib/stripe";
import { finalizeCheckoutSession, syncPayoutAccount } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

// Stripe → Big Pivot events. Signature-checked; every handler is safe to run twice.
export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = await webhookSecret();
  if (!stripe || !secret) return new Response("Stripe not configured", { status: 400 });
  const body = await req.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(body, req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
  try {
    switch (event.type) {
      case "checkout.session.completed":
        await finalizeCheckoutSession(event.data.object.id);
        break;
      case "account.updated": {
        const c = await prisma.contractorProfile.findFirst({ where: { stripeAccountId: event.data.object.id } });
        if (c) await syncPayoutAccount(c.id);
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object;
        const status = sub.status === "active" || sub.status === "trialing" ? "ACTIVE" : sub.status === "past_due" ? "PAST_DUE" : "CANCELED";
        await prisma.contractorProfile.updateMany({ where: { stripeSubscriptionId: sub.id }, data: { subscriptionStatus: status } });
        break;
      }
    }
  } catch (e) {
    console.error("[stripe webhook]", e instanceof Error ? e.message : e);
    return new Response("Handler error", { status: 500 }); // Stripe retries
  }
  return Response.json({ received: true });
}
