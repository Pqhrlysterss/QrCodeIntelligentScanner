import {enforceSiteAvailability} from "../../lib/payments/shared.js";
function send(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  try{await enforceSiteAvailability(req);}catch(error){return send(res,error.status||503,{error:error.message||"QScans is temporarily unavailable."});}
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  const origin = req.headers.origin;
  if (origin && !["https://www.qscans.top", "https://qscans.top"].includes(origin)) {
    return send(res, 403, { error: "Origin not allowed." });
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!stripeKey || !supabaseUrl || !supabaseAnonKey) return send(res, 503, { error: "Stripe billing portal is not configured on the server." });
  const tokenHeader = req.headers.authorization || "";
  const token = tokenHeader.startsWith("Bearer ") ? tokenHeader.slice(7) : "";
  if (!token) return send(res, 401, { error: "Please sign in first." });
  try {
    const userResponse = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", {
      headers: { apikey: supabaseAnonKey, Authorization: "Bearer " + token }
    });
    const user = await userResponse.json();
    if (!userResponse.ok || !user?.id) return send(res, 401, { error: "Your session is invalid or expired." });
    const query = new URLSearchParams({ select: "provider_customer_id", user_id: "eq." + user.id, provider: "eq.stripe", order: "updated_at.desc", limit: "1" });
    const subscriptionResponse = await fetch(supabaseUrl.replace(/\/$/, "") + "/rest/v1/qscans_subscriptions?" + query, {
      headers: { apikey: supabaseAnonKey, Authorization: "Bearer " + token }
    });
    const rows = await subscriptionResponse.json();
    const customerId = rows?.[0]?.provider_customer_id;
    if (!subscriptionResponse.ok) return send(res, 502, { error: "Could not look up your QScans billing record." });
    if (!customerId) return send(res, 404, { error: "No Stripe customer is linked to this account yet. Complete a subscription checkout first." });
    const params = new URLSearchParams({ customer: customerId, return_url: "https://www.qscans.top/?billing=returned" });
    const stripeResponse = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: { Authorization: "Bearer " + stripeKey, "Content-Type": "application/x-www-form-urlencoded" },
      body: params
    });
    const portal = await stripeResponse.json();
    if (!stripeResponse.ok) return send(res, 502, { error: portal?.error?.message || "Stripe could not open the billing portal." });
    return send(res, 200, { url: portal.url });
  } catch (error) {
    return send(res, 500, { error: error.message || "Billing portal request failed." });
  }
}
