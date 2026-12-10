const PRICE_CATALOG = {
  starter_monthly: { price: "price_1UdrzqGrbR3TORVSTxJ2RwbU", product: "prod_VfB9dJb0NkxUV2", plan: "starter", mode: "subscription" },
  premium_monthly: { price: "price_1UdryWGrbR3TORVSYfKBvd0Y", product: "prod_VfB9dJb0NkxUV2", plan: "premium", mode: "subscription" },
  premium_yearly: { price: "price_1UdqnYGrbR3TORVSGOflYGNQ", product: "prod_VfB9dJb0NkxUV2", plan: "premium", mode: "subscription" },
  virtual_office_yearly: { price: "price_1UewHdGrbR3TORVS8mc6IPCF", product: "prod_VgItvwByAeKfJT", plan: "virtual_office", mode: "subscription" }
};

function send(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  const origin = req.headers.origin;
  if (origin && !["https://www.qscans.top", "https://qscans.top"].includes(origin)) {
    return send(res, 403, { error: "Origin not allowed." });
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!stripeKey || !supabaseUrl || !supabaseAnonKey) {
    return send(res, 503, { error: "Stripe checkout is not configured on the server. Add STRIPE_SECRET_KEY and confirm the Supabase URL and anon key in Vercel." });
  }
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return send(res, 401, { error: "Please sign in before checkout." });
  try {
    const authResponse = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", {
      headers: { apikey: supabaseAnonKey, Authorization: "Bearer " + token }
    });
    const user = await authResponse.json();
    if (!authResponse.ok || !user?.id) return send(res, 401, { error: "Your QScans session is invalid or expired. Please sign in again." });
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const item = PRICE_CATALOG[body.plan_code];
    if (!item) return send(res, 400, { error: "Select a valid QScans subscription plan." });
    const base = "https://www.qscans.top";
    const params = new URLSearchParams();
    params.set("mode", item.mode);
    params.set("line_items[0][price]", item.price);
    params.set("line_items[0][quantity]", "1");
    params.set("success_url", base + "/?billing=success&session_id={CHECKOUT_SESSION_ID}");
    params.set("cancel_url", base + "/?billing=cancelled");
    params.set("client_reference_id", user.id);
    params.set("customer_email", user.email || "");
    params.set("metadata[qscans_user_id]", user.id);
    params.set("metadata[plan_code]", item.plan);
    params.set("metadata[product_id]", item.product);
    params.set("subscription_data[metadata][qscans_user_id]", user.id);
    params.set("subscription_data[metadata][plan_code]", item.plan);
    params.set("subscription_data[metadata][product_id]", item.product);
    params.set("locale", "auto");
    params.set("adaptive_pricing[enabled]", "true");
    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: "Bearer " + stripeKey, "Content-Type": "application/x-www-form-urlencoded" },
      body: params
    });
    const session = await stripeResponse.json();
    if (!stripeResponse.ok) return send(res, 502, { error: session?.error?.message || "Stripe could not create the Checkout Session." });
    return send(res, 200, { url: session.url, session_id: session.id });
  } catch (error) {
    return send(res, 500, { error: error.message || "Checkout failed unexpectedly." });
  }
}
