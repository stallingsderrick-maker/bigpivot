import { revalidatePath } from "next/cache";
import type Stripe from "stripe";
import { prisma } from "./prisma";
import { notify } from "./notify";
import { audit } from "./audit";
import { usd, PRICING } from "./fees";
import { cents, getStripe, webhookSecret } from "./stripe";
import { getSettings } from "./settings";

const refresh = (...paths: string[]) => { for (const p of paths) { try { revalidatePath(p); } catch { /* outside a request */ } } };

// ------------------------------------------------------------------ escrow funding
// Runs once a job's deposit is secured (instantly in demo mode, or when Stripe confirms payment).
export async function markEscrowFunded(escrowId: string, actor: string) {
  const esc = await prisma.escrowTransaction.findUnique({ where: { id: escrowId }, include: { job: true } });
  if (!esc) return;
  if (esc.status !== "AWAITING_PAYMENT" && esc.status !== "NEW") return; // already handled
  await prisma.escrowTransaction.update({ where: { id: escrowId }, data: { status: "FUNDED" } });
  if (esc.creditApplied) await prisma.user.update({ where: { id: esc.job.buyerId }, data: { escrowCredit: { decrement: esc.creditApplied } } }).catch(() => {});
  const bid = esc.contractorId ? await prisma.bidSubmission.findFirst({ where: { jobId: esc.jobId, contractorId: esc.contractorId } }) : null;
  if (bid) {
    await prisma.bidSubmission.update({ where: { id: bid.id }, data: { status: "AWARDED" } });
    await prisma.bidSubmission.updateMany({ where: { jobId: esc.jobId, id: { not: bid.id } }, data: { status: "DECLINED" } });
  }
  await prisma.jobPosting.update({ where: { id: esc.jobId }, data: { status: "IN_PROGRESS" } });
  await notify({ audience: "CONTRACTOR", contractorId: esc.contractorId ?? undefined, kind: "ESCROW_FUNDED", title: "You won the job — deposit funded", body: `${esc.job.title}: ${usd(esc.totalAmount)} is secured. Buyer contact details are now unlocked.`, link: `/escrow/${esc.id}`, channels: ["IN_APP", "EMAIL", "SMS"] });
  const splits = JSON.parse(esc.splitsJson || "[]") as { contractorId: string; percent: number; amount: number }[];
  for (const sp of splits) await notify({ audience: "CONTRACTOR", contractorId: sp.contractorId, kind: "ESCROW_FUNDED", title: "Team bid awarded", body: `Your ${sp.percent}% sub share (${usd(sp.amount)}) on ${esc.job.title} is secured.`, link: `/escrow/${esc.id}`, channels: ["IN_APP", "EMAIL"] });
  await audit(actor, "escrow.funded", "EscrowTransaction", esc.id, { amount: esc.totalAmount, charged: esc.amountCharged, stripe: !!esc.stripeSessionId });
  refresh("/buyer", "/contractor", "/admin", `/escrow/${esc.id}`);
}

export async function startEscrowCheckout(escrowId: string, origin: string): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  await webhookSecret(origin);
  const esc = await prisma.escrowTransaction.findUniqueOrThrow({ where: { id: escrowId }, include: { job: true } });
  const amount = Math.max(1, esc.depositAmount - esc.creditApplied);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: cents(amount), product_data: { name: `Protected payment — ${esc.job.title}`, description: "Held by Big Pivot until the work is inspected and approved." } } }],
    payment_intent_data: { transfer_group: `escrow_${esc.id}`, metadata: { escrowId: esc.id } },
    metadata: { kind: "escrow", escrowId: esc.id },
    success_url: `${origin}/api/stripe/return?session_id={CHECKOUT_SESSION_ID}&next=${encodeURIComponent(`/escrow/${esc.id}`)}`,
    cancel_url: `${origin}/escrow/${esc.id}?canceled=1`,
  });
  await prisma.escrowTransaction.update({ where: { id: esc.id }, data: { stripeSessionId: session.id, amountCharged: amount } });
  return session.url;
}

// ------------------------------------------------------------------ payouts & refunds
// Pays the contractor (and any team subs) their share of what was actually collected.
export async function payoutEscrow(escrowId: string, fraction = 1) {
  const stripe = getStripe();
  const esc = await prisma.escrowTransaction.findUnique({ where: { id: escrowId } });
  if (!stripe || !esc?.stripeChargeId || !esc.contractorId || esc.payoutStatus === "TRANSFERRED") return;
  const collected = esc.amountCharged;
  const toPros = Math.round(collected * (1 - esc.platformFeePercent / 100) * fraction * 100); // cents
  const splits = JSON.parse(esc.splitsJson || "[]") as { contractorId: string; percent: number }[];
  const parties = [...splits.map((s) => ({ id: s.contractorId, share: s.percent / 100 })), { id: esc.contractorId, share: 1 - splits.reduce((a, s) => a + s.percent / 100, 0) }];
  const missing: string[] = [];
  for (const p of parties) {
    const c = await prisma.contractorProfile.findUnique({ where: { id: p.id } });
    if (!c?.stripeAccountId || !c.payoutsEnabled) { missing.push(c?.legalName ?? p.id); continue; }
    const amount = Math.floor(toPros * p.share);
    if (amount < 50) continue;
    try {
      await stripe.transfers.create({ amount, currency: "usd", destination: c.stripeAccountId, source_transaction: esc.stripeChargeId, transfer_group: `escrow_${esc.id}`, metadata: { escrowId: esc.id, contractorId: c.id } }, { idempotencyKey: `payout_${esc.id}_${c.id}` });
    } catch (e) {
      await prisma.escrowTransaction.update({ where: { id: esc.id }, data: { payoutStatus: "FAILED", payoutNote: e instanceof Error ? e.message.slice(0, 200) : "Transfer failed" } });
      await notify({ audience: "SUPER_ADMIN", kind: "PAYOUT_FAILED", title: "Stripe payout failed", body: `${c.legalName}: ${e instanceof Error ? e.message : "transfer failed"}`, link: "/admin" });
      return;
    }
  }
  if (missing.length) {
    await prisma.escrowTransaction.update({ where: { id: esc.id }, data: { payoutStatus: "WAITING_FOR_ACCOUNT", payoutNote: `Waiting for payout setup: ${missing.join(", ")}` } });
    await notify({ audience: "CONTRACTOR", contractorId: esc.contractorId, kind: "PAYOUT_SETUP_NEEDED", title: "Set up payouts to get paid", body: "Your payment is released — connect your bank account (2 minutes) and the money is sent right away.", link: "/contractor", channels: ["IN_APP", "EMAIL", "SMS"] });
  } else {
    await prisma.escrowTransaction.update({ where: { id: esc.id }, data: { payoutStatus: "TRANSFERRED", payoutNote: `Sent ${usd(toPros / 100)} via Stripe` } });
  }
  await audit("Stripe", "escrow.payout", "EscrowTransaction", esc.id, { cents: toPros, missing });
}

export async function refundEscrow(escrowId: string, fraction = 1) {
  const stripe = getStripe();
  const esc = await prisma.escrowTransaction.findUnique({ where: { id: escrowId } });
  if (!stripe || !esc?.stripePaymentIntentId) return;
  const amount = Math.round(esc.amountCharged * fraction * 100);
  try {
    await stripe.refunds.create({ payment_intent: esc.stripePaymentIntentId, amount }, { idempotencyKey: `refund_${esc.id}_${fraction}` });
    if (fraction >= 1) await prisma.escrowTransaction.update({ where: { id: esc.id }, data: { payoutStatus: "REFUNDED", payoutNote: `Refunded ${usd(amount / 100)}` } });
    await audit("Stripe", "escrow.refund", "EscrowTransaction", esc.id, { cents: amount });
  } catch (e) {
    await notify({ audience: "SUPER_ADMIN", kind: "REFUND_FAILED", title: "Stripe refund failed", body: e instanceof Error ? e.message : "refund failed", link: "/admin" });
  }
}

// ------------------------------------------------------------------ Bid-Ready concierge
export async function completeBidReady(orderId: string) {
  const o = await prisma.revenueOrder.findUnique({ where: { id: orderId } });
  if (!o || !o.contractorId) return;
  if (o.status === "PAID") return; // already completed
  await prisma.revenueOrder.update({ where: { id: o.id }, data: { status: "PAID" } });
  const c = await prisma.contractorProfile.findUnique({ where: { id: o.contractorId } });
  if (!c) return;
  if (o.kind === "CONCIERGE_DISORGANIZED" && c.referredByToken) {
    const ref = await prisma.contractorReference.findUnique({ where: { verificationToken: c.referredByToken } });
    if (ref) {
      await prisma.referral.create({ data: { referrerContractorId: ref.contractorId, kind: "BID_READY", refereeName: c.legalName, status: "PAID", reward: "BOUNTY_150", rewardAmount: 150 } });
      await notify({ audience: "CONTRACTOR", contractorId: ref.contractorId, kind: "REFERRAL_BOUNTY", title: "$150 referral bounty earned", body: `${c.legalName} started Concierge Bid-Ready through your referral.`, link: "/contractor/referrals", channels: ["IN_APP", "EMAIL"] });
    }
  }
  await notify({ audience: "CONTRACTOR", contractorId: c.id, kind: "BID_READY_STARTED", title: "Bid-Ready intake started", body: "Our team will organize your W-9, insurance and license packet. Watch for an upload link.", channels: ["IN_APP", "EMAIL", "SMS"] });
  await notify({ audience: "OPS_DIRECTOR", kind: "BID_READY_STARTED", title: `Bid-Ready purchase: ${c.legalName}`, body: `${usd(o.amount)} · ${o.kind.replace("CONCIERGE_", "").toLowerCase()} package`, link: "/admin" });
  await audit(c.legalName, "bid_ready.purchased", "RevenueOrder", o.id, { amount: o.amount, stripe: !!o.stripeSessionId });
  refresh("/admin");
}

export async function startOrderCheckout(orderId: string, origin: string, next: string): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  await webhookSecret(origin);
  const o = await prisma.revenueOrder.findUniqueOrThrow({ where: { id: orderId } });
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: cents(o.amount), product_data: { name: o.description || o.kind } } }],
    metadata: { kind: "order", orderId: o.id },
    success_url: `${origin}/api/stripe/return?session_id={CHECKOUT_SESSION_ID}&next=${encodeURIComponent(next)}`,
    cancel_url: `${origin}${next}${next.includes("?") ? "&" : "?"}canceled=1`,
  });
  await prisma.revenueOrder.update({ where: { id: o.id }, data: { stripeSessionId: session.id } });
  return session.url;
}

// ------------------------------------------------------------------ membership ($49/mo)
export async function startMembershipCheckout(contractorId: string, origin: string): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  await webhookSecret(origin);
  const c = await prisma.contractorProfile.findUniqueOrThrow({ where: { id: contractorId } });
  const price = (await getSettings()).subscriptionMonthly ?? PRICING.subscriptionMonthly;
  const trialDays = c.trialEndsAt ? Math.ceil((c.trialEndsAt.getTime() - Date.now()) / 86_400_000) : 0;
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: cents(price), recurring: { interval: "month" }, product_data: { name: "Big Pivot Pro membership" } } }],
    subscription_data: { metadata: { contractorId: c.id }, ...(trialDays > 0 ? { trial_period_days: Math.min(trialDays, 730) } : {}) },
    metadata: { kind: "membership", contractorId: c.id },
    success_url: `${origin}/api/stripe/return?session_id={CHECKOUT_SESSION_ID}&next=${encodeURIComponent("/contractor?member=1")}`,
    cancel_url: `${origin}/contractor`,
  });
  return session.url;
}

// ------------------------------------------------------------------ one place that finishes any paid checkout (webhook or return page)
export async function finalizeCheckoutSession(sessionId: string) {
  const stripe = getStripe();
  if (!stripe) return;
  const s = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent.latest_charge"] });
  const paid = s.payment_status === "paid" || s.payment_status === "no_payment_required";
  const kind = s.metadata?.kind;
  if (kind === "escrow" && s.metadata?.escrowId && paid) {
    const pi = s.payment_intent as Stripe.PaymentIntent | null;
    const charge = pi?.latest_charge as Stripe.Charge | string | null | undefined;
    await prisma.escrowTransaction.update({ where: { id: s.metadata.escrowId }, data: { stripePaymentIntentId: pi?.id ?? null, stripeChargeId: typeof charge === "string" ? charge : charge?.id ?? null } });
    await markEscrowFunded(s.metadata.escrowId, "Buyer (Stripe)");
  } else if (kind === "order" && s.metadata?.orderId && paid) {
    await completeBidReady(s.metadata.orderId);
  } else if (kind === "membership" && s.metadata?.contractorId && s.status === "complete") {
    await prisma.contractorProfile.update({ where: { id: s.metadata.contractorId }, data: { subscriptionStatus: "ACTIVE", stripeCustomerId: typeof s.customer === "string" ? s.customer : s.customer?.id ?? null, stripeSubscriptionId: typeof s.subscription === "string" ? s.subscription : s.subscription?.id ?? null } });
    await audit("Stripe", "membership.started", "ContractorProfile", s.metadata.contractorId);
    refresh("/contractor", "/admin");
  }
}
// ------------------------------------------------------------------ contractor payouts (Stripe Connect Express)
export async function startPayoutSetup(contractorId: string, origin: string): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  const c = await prisma.contractorProfile.findUniqueOrThrow({ where: { id: contractorId } });
  let accountId = c.stripeAccountId;
  if (!accountId) {
    const acct = await stripe.accounts.create({ type: "express", country: "US", business_type: "company", company: { name: c.legalName }, capabilities: { transfers: { requested: true } }, metadata: { contractorId: c.id } });
    accountId = acct.id;
    await prisma.contractorProfile.update({ where: { id: c.id }, data: { stripeAccountId: accountId } });
  }
  const link = await stripe.accountLinks.create({ account: accountId, type: "account_onboarding", return_url: `${origin}/api/stripe/connect-return?c=${c.id}`, refresh_url: `${origin}/api/stripe/connect-return?c=${c.id}&retry=1` });
  return link.url;
}

export async function syncPayoutAccount(contractorId: string) {
  const stripe = getStripe();
  const c = await prisma.contractorProfile.findUnique({ where: { id: contractorId } });
  if (!stripe || !c?.stripeAccountId) return false;
  const acct = await stripe.accounts.retrieve(c.stripeAccountId);
  const enabled = !!acct.payouts_enabled || acct.capabilities?.transfers === "active";
  await prisma.contractorProfile.update({ where: { id: c.id }, data: { payoutsEnabled: enabled } });
  if (enabled) {
    // Self-healing: send any payouts that were waiting for this contractor's account
    const waiting = await prisma.escrowTransaction.findMany({ where: { payoutStatus: "WAITING_FOR_ACCOUNT", OR: [{ contractorId: c.id }, { splitsJson: { contains: c.id } }] } });
    for (const w of waiting) {
      await prisma.escrowTransaction.update({ where: { id: w.id }, data: { payoutStatus: "" } });
      await payoutEscrow(w.id, w.releaseReason === "DISPUTE_SPLIT" ? 0.5 : 1);
    }
  }
  return enabled;
}
