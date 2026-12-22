import Stripe from "stripe";
import { ensureSecretEnv } from "./secrets";
import { getStatus, setStatus } from "./status";

// Stripe is optional: with no STRIPE_SECRET_KEY the app runs its built-in demo payments.
let client: Stripe | null = null;
export function getStripe(): Stripe | null {
  ensureSecretEnv();
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  if (!client) client = new Stripe(key, { appInfo: { name: "Big Pivot Marketplace" } });
  return client;
}
export const stripeMode = (): "off" | "test" | "live" => {
  ensureSecretEnv();
  const k = process.env.STRIPE_SECRET_KEY ?? "";
  return !k ? "off" : k.startsWith("sk_live_") || k.startsWith("rk_live_") ? "live" : "test";
};
export const cents = (dollars: number) => Math.round(dollars * 100);

const EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = ["checkout.session.completed", "account.updated", "customer.subscription.deleted", "customer.subscription.updated"];

// Self-healing webhook: if no STRIPE_WEBHOOK_SECRET is set, register our endpoint with Stripe once
// and remember its signing secret, so Derrick only ever has to paste one key.
export async function webhookSecret(origin?: string): Promise<string | null> {
  if (process.env.STRIPE_WEBHOOK_SECRET) return process.env.STRIPE_WEBHOOK_SECRET;
  const stripe = getStripe();
  if (!stripe) return null;
  const saved = (await getStatus<{ id: string; secret: string; url: string }>("stripe.webhook"))?.value;
  const base = process.env.RENDER_EXTERNAL_URL || origin;
  if (!base || !base.startsWith("https://")) return saved?.secret ?? null; // Stripe can't reach localhost
  const url = `${base.replace(/\/$/, "")}/api/stripe/webhook`;
  if (saved?.url === url) return saved.secret;
  try {
    const ep = await stripe.webhookEndpoints.create({ url, enabled_events: EVENTS, description: "Big Pivot (auto-created)" });
    if (ep.secret) await setStatus("stripe.webhook", { id: ep.id, secret: ep.secret, url });
    return ep.secret ?? null;
  } catch (e) {
    console.error("[stripe] webhook setup failed", e instanceof Error ? e.message : e);
    return saved?.secret ?? null;
  }
}
