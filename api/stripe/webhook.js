import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const config = { api: { bodyParser: false } };

function send(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

async function rawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

function verifySignature(raw, header, secret) {
  if (!header || !secret) return false;
  const parts = header.split(",").map(x => x.split("="));
  const timestamp = parts.find(x => x[0] === "t")?.[1];
  const signatures = parts.filter(x => x[0] === "v1").map(x => x[1]);
  if (!timestamp || !signatures.length || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(timestamp + "." + raw.toString("utf8")).digest("hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  return signatures.some(value => {
    try {
      const supplied = Buffer.from(value, "hex");
      return supplied.length === expectedBuffer.length && timingSafeEqual(supplied, expectedBuffer);
    } catch { return false; }
  });
}

async function stripeGet(path, secret) {
  const response = await fetch("https://api.stripe.com/v1/" + path, { headers: { Authorization: "Bearer " + secret } });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || "Stripe subscription lookup failed.");
  return data;
}

async function upsertSubscription(subscription, secret, supabaseUrl, serviceKey, overrideStatus) {
  const userId = subscription.metadata?.qscans_user_id;
  if (!userId) throw new Error("Subscription is missing its QScans user metadata.");
  const firstItem = subscription.items?.data?.[0];
  const row = {
    user_id: userId,
    provider: "stripe",
    provider_customer_id: typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id,
    provider_subscription_id: subscription.id,
    product_id: typeof firstItem?.price?.product === "string" ? firstItem.price.product : firstItem?.price?.product?.id,
    plan_code: subscription.metadata?.plan_code || "premium",
    status: overrideStatus || subscription.status || "inactive",
    current_period_start: subscription.current_period_start ? new Date(subscription.current_period_start * 1000).toISOString() : null,
    current_period_end: subscription.current_period_end ? new Date(subscription.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
    updated_at: new Date().toISOString()
  };
  const response = await fetch(supabaseUrl.replace(/\/$/, "") + "/rest/v1/qscans_subscriptions?on_conflict=provider_subscription_id", {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(row)
  });
  if (!response.ok) throw new Error("Supabase subscription update failed: " + await response.text());
}

async function recordEvent(event, userId, supabaseUrl, serviceKey) {
  const response = await fetch(supabaseUrl.replace(/\/$/, "") + "/rest/v1/qscans_payment_events?on_conflict=provider_event_id", {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify({
      provider: "stripe",
      provider_event_id: event.id,
      event_type: event.type,
      user_id: userId || null,
      payload: { object_id: event.data?.object?.id || null, livemode: event.livemode },
      processed_at: new Date().toISOString()
    })
  });
  if (!response.ok) throw new Error("Supabase payment event log failed: " + await response.text());
}

function stableUuid(value) {
  const bytes = createHash("sha256").update(String(value)).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
}

async function upsertCreditPack(session, supabaseUrl, serviceKey) {
  const metadata = session.metadata || {};
  const userId = metadata.qscans_user_id;
  const credits = Number.parseInt(String(metadata.credits || ""), 10);
  const creditType = String(metadata.credit_type || "").trim();
  if (!userId || !Number.isInteger(credits) || credits < 1 || credits > 10000 || !creditType) {
    throw new Error("Paid scan-pack Checkout Session is missing valid QScans credit metadata.");
  }
  const sessionId = String(session.id || "");
  if (!sessionId.startsWith("cs_")) throw new Error("Stripe Checkout Session reference is invalid.");
  const row = {
    id: stableUuid("qscans-stripe-credit-pack:"+sessionId),
    user_id: userId,
    entitlement_code: String(metadata.product_key || "scan_pack_"+credits).slice(0, 120),
    source_provider: "stripe",
    provider_reference: sessionId,
    status: "active",
    starts_at: new Date().toISOString(),
    ends_at: null,
    metadata: {
      credits,
      credit_type: creditType,
      product_key: metadata.product_key || null,
      stripe_payment_intent: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || null,
      amount_total: Number.isInteger(session.amount_total) ? session.amount_total : null,
      currency: String(session.currency || "").toUpperCase(),
      checkout_mode: "payment"
    },
    updated_at: new Date().toISOString()
  };
  const response = await fetch(supabaseUrl.replace(/\/$/, "") + "/rest/v1/qscans_commercial_entitlements?on_conflict=id", {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(row)
  });
  if (!response.ok) throw new Error("QScans scan credits could not be activated: " + await response.text());
}

async function upsertVirtualOffice(subscription, supabaseUrl, serviceKey) {
  const metadata = subscription.metadata || {};
  if (metadata.plan_code !== "virtual_office" || !metadata.office_country || !metadata.office_city) return;
  const seats = Number(metadata.office_seats || 1);
  if (!Number.isInteger(seats) || seats < 1 || seats > 500) throw new Error("Virtual office seat metadata is invalid.");
  const row = {
    user_id: metadata.qscans_user_id,
    company_name: metadata.office_company_name || null,
    country: metadata.office_country,
    city: metadata.office_city,
    seats,
    document_portal_enabled: metadata.office_document_portal === "true",
    status: ["active","trialing"].includes(subscription.status) ? "active" : subscription.status === "canceled" ? "cancelled" : "pending",
    stripe_subscription_id: subscription.id,
    updated_at: new Date().toISOString()
  };
  const response = await fetch(supabaseUrl.replace(/\/$/, "") + "/rest/v1/qscans_virtual_offices?on_conflict=stripe_subscription_id", {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(row)
  });
  if (!response.ok) throw new Error("Virtual office provisioning failed: " + await response.text());
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  const secret = process.env.STRIPE_SECRET_KEY;
  const signingSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !signingSecret || !supabaseUrl || !serviceKey) {
    return send(res, 503, { error: "Stripe webhook is missing server configuration." });
  }
  try {
    const raw = await rawBody(req);
    if (!verifySignature(raw, req.headers["stripe-signature"], signingSecret)) return send(res, 400, { error: "Invalid Stripe webhook signature." });
    const event = JSON.parse(raw.toString("utf8"));
    const object = event.data?.object || {};
    let subscription = null;
    let userId = object.metadata?.qscans_user_id || null;
    if (event.type === "checkout.session.completed" && object.mode === "subscription" && object.subscription) {
      subscription = await stripeGet("subscriptions/" + object.subscription, secret);
      userId = subscription.metadata?.qscans_user_id || userId;
    } else if ((event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") && object.mode === "payment" && object.payment_status === "paid") {
      userId = object.metadata?.qscans_user_id || userId;
      if (Number.parseInt(String(object.metadata?.credits || ""), 10) > 0) {
        await upsertCreditPack(object, supabaseUrl, serviceKey);
      }
    } else if (event.type.startsWith("customer.subscription.") && object.id) {
      subscription = object;
      userId = subscription.metadata?.qscans_user_id || userId;
    } else if ((event.type === "invoice.paid" || event.type === "invoice.payment_failed") && object.subscription) {
      subscription = await stripeGet("subscriptions/" + object.subscription, secret);
      userId = subscription.metadata?.qscans_user_id || userId;
    }
    if (subscription) {
      const statusOverride = event.type === "invoice.payment_failed" ? "past_due" : null;
      await upsertSubscription(subscription, secret, supabaseUrl, serviceKey, statusOverride);
      await upsertVirtualOffice(subscription, supabaseUrl, serviceKey);
    }
    await recordEvent(event, userId, supabaseUrl, serviceKey);
    return send(res, 200, { received: true });
  } catch (error) {
    return send(res, 500, { error: error.message || "Webhook processing failed." });
  }
}
