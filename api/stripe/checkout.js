import {enforceSiteAvailability} from "../../lib/payments/shared.js";
function send(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}
function slug(value) {
  return String(value || "subscription").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 48) || "subscription";
}
const KNOWN_PLANS = {
  price_1UdrzqGrbR3TORVSTxJ2RwbU: "starter",
  price_1UdqoAGrbR3TORVSEigsSrSm: "starter",
  price_1Udqn7GrbR3TORVSIHD8uKEp: "premium",
  price_1UdryWGrbR3TORVSYfKBvd0Y: "premium",
  price_1UewHdGrbR3TORVS8mc6IPCF: "virtual_office",
  price_1UewDJGrbR3TORVSFkLN0hK4: "virtual_office",
  price_1UfKlcGrbR3TORVSBUbKo5zd: "scanner",
  price_1UlSu2GrbR3TORVSwdssAU1l: "all_tools_premium",
  price_1UlSu6GrbR3TORVSIkABkX3N: "all_tools_premium"
};
export default async function handler(req, res) {
  try{await enforceSiteAvailability(req);}catch(error){return send(res,error.status||503,{error:error.message||"QScans is temporarily unavailable."});}
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  const origin = req.headers.origin;
  if (origin && !["https://www.qscans.top", "https://qscans.top"].includes(origin)) return send(res, 403, { error: "Origin not allowed." });
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!stripeKey || !supabaseUrl || !supabaseAnonKey) return send(res, 503, { error: "Stripe checkout is not configured on the server." });
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return send(res, 401, { error: "Please sign in before checkout." });
  try {
    const authResponse = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", {headers: {apikey: supabaseAnonKey, Authorization: "Bearer " + token}});
    const user = await authResponse.json();
    if (!authResponse.ok || !user?.id) return send(res, 401, { error: "Your QScans session is invalid or expired. Please sign in again." });
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const priceId = String(body.price_id || "");
    if (!/^price_[A-Za-z0-9]+$/.test(priceId)) return send(res, 400, { error: "Choose a valid active Stripe subscription price." });
    const priceResponse = await fetch("https://api.stripe.com/v1/prices/" + encodeURIComponent(priceId) + "?expand[]=product", {headers: {Authorization: "Bearer " + stripeKey}});
    const price = await priceResponse.json();
    if (!priceResponse.ok || !price.active || !price.product?.active) return send(res, 400, { error: price?.error?.message || "This Stripe price is not active or available for checkout." });
    const product = price.product;
    const service = String(product.metadata?.service || "").toLowerCase();
    if (service === "mediaflow white-label manager" || String(product.name || "").toLowerCase().includes("mediaflow")) return send(res, 403, { error: "This product belongs to a different service and cannot be purchased through QScans." });
    if (!Number.isInteger(price.unit_amount) || !price.currency) return send(res, 400, { error: "This Stripe price does not have a supported fixed amount." });
    // The QScans 20-credit pack is a single fixed, tax-inclusive EUR payment.
    // Reject any Stripe catalogue drift rather than silently changing its total.
    if (price.id === "price_1UfLBaGrbR3TORVSaidIOI9H") {
      const validPack = product.id === "prod_VgicrDzSFTVgUR" &&
        price.type === "one_time" && !price.recurring &&
        price.currency === "eur" && price.unit_amount === 120 &&
        price.tax_behavior === "inclusive" &&
        Number.parseInt(String(product.metadata?.credits || ""), 10) === 20;
      if (!validPack) return send(res, 409, { error: "The 20-credit pack must remain a fixed €1.20 one-time price with tax included. Checkout is paused until the Stripe price matches." });
    }
    const planCode = KNOWN_PLANS[price.id] || product.metadata?.plan || slug(product.name);
    if(price.recurring){
      const rawAdminUrl=String(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||""); const adminUrl=rawAdminUrl.endsWith("/")?rawAdminUrl.slice(0,-1):rawAdminUrl;
      const serviceKey=String(process.env.SUPABASE_SERVICE_ROLE_KEY||"").trim();
      if(!adminUrl||!serviceKey)return send(res,503,{error:"The managed QScans plan catalogue is unavailable; checkout is paused."});
      const planResponse=await fetch(adminUrl+"/rest/v1/qscans_plan_catalog?select=plan_code,active,provider_price_ids&plan_code=eq."+encodeURIComponent(planCode)+"&limit=1",{headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,Accept:"application/json"}});
      const planRows=await planResponse.json().catch(()=>[]);
      if(!planResponse.ok||!Array.isArray(planRows)||!planRows[0])return send(res,403,{error:"This subscription plan is not configured in the QScans owner catalogue."});
      const managedPlan=planRows[0],allowedPrices=Array.isArray(managedPlan.provider_price_ids?.stripe)?managedPlan.provider_price_ids.stripe:[];
      if(managedPlan.active!==true)return send(res,403,{error:"This QScans subscription plan is currently unavailable."});
      if(allowedPrices.length&&!allowedPrices.includes(price.id))return send(res,403,{error:"This Stripe price is not approved for the selected QScans plan."});
    }
    const base = "https://www.qscans.top",params = new URLSearchParams();
    const checkoutMode = price.recurring ? "subscription" : "payment";
    params.set("mode", checkoutMode);
    params.set("line_items[0][price]", price.id);
    params.set("line_items[0][quantity]", "1");
    const office = body.office_config && typeof body.office_config === "object" ? body.office_config : null;
    if (office) {
      if (planCode !== "virtual_office" || price.recurring?.interval !== "month" || price.currency !== "usd") return send(res, 400, { error: "Virtual office setup currently requires the USD monthly office price." });
      const country = String(office.country || "").trim().slice(0, 80);
      const city = String(office.city || "").trim().slice(0, 80);
      const company = String(office.company_name || "").trim().slice(0, 120);
      const seats = Number(office.seats);
      if (!country || !city || !Number.isInteger(seats) || seats < 1 || seats > 500) return send(res, 400, { error: "Choose a valid office country, city and team size." });
      const seatPacks = Math.max(0, Math.ceil((seats - 1) / 10));
      let line = 1;
      if (seatPacks > 0) {
        params.set(`line_items[${line}][price_data][currency]`, "usd");
        params.set(`line_items[${line}][price_data][unit_amount]`, "1000");
        params.set(`line_items[${line}][price_data][product_data][name]`, "Virtual Office — additional 10-seat package");
        params.set(`line_items[${line}][price_data][product_data][description]`, "Each package adds up to 10 additional team seats.");
        params.set(`line_items[${line}][price_data][recurring][interval]`, "month");
        params.set(`line_items[${line}][quantity]`, String(seatPacks));
        line++;
      }
      if (office.document_portal === true) {
        params.set(`line_items[${line}][price_data][currency]`, "usd");
        params.set(`line_items[${line}][price_data][unit_amount]`, "1000");
        params.set(`line_items[${line}][price_data][product_data][name]`, "QScans Office Document Portal");
        params.set(`line_items[${line}][price_data][product_data][description]`, "Private office document submission portal and admin review inbox.");
        params.set(`line_items[${line}][price_data][recurring][interval]`, "month");
        params.set(`line_items[${line}][quantity]`, "1");
      }
      params.set("metadata[office_country]", country);
      params.set("metadata[office_city]", city);
      params.set("metadata[office_seats]", String(seats));
      params.set("metadata[office_document_portal]", String(office.document_portal === true));
      params.set("metadata[office_company_name]", company);
    }
    params.set("success_url", base + "/?billing=success&session_id={CHECKOUT_SESSION_ID}");
    params.set("cancel_url", base + "/?billing=cancelled");
    params.set("client_reference_id", user.id);
    params.set("customer_email", user.email || "");
    params.set("metadata[qscans_user_id]", user.id);
    params.set("metadata[plan_code]", planCode);
    params.set("metadata[product_id]", product.id);
    params.set("metadata[price_id]", price.id);
    const creditCount = Number.parseInt(String(product.metadata?.credits || ""), 10);
    const creditType = String(product.metadata?.credit_type || "").trim().slice(0, 80);
    const productKey = String(product.metadata?.product_key || "").trim().slice(0, 100);
    if (Number.isInteger(creditCount) && creditCount > 0 && creditCount <= 10000 && creditType) {
      params.set("metadata[credits]", String(creditCount));
      params.set("metadata[credit_type]", creditType);
      params.set("metadata[product_key]", productKey || slug(product.name));
      params.set("payment_intent_data[metadata][qscans_user_id]", user.id);
      params.set("payment_intent_data[metadata][credits]", String(creditCount));
      params.set("payment_intent_data[metadata][credit_type]", creditType);
      params.set("payment_intent_data[metadata][product_key]", productKey || slug(product.name));
    }
    if (checkoutMode === "subscription") {
      params.set("subscription_data[metadata][qscans_user_id]", user.id);
      params.set("subscription_data[metadata][plan_code]", planCode);
      params.set("subscription_data[metadata][product_id]", product.id);
      params.set("subscription_data[metadata][price_id]", price.id);
      if (office) {
        params.set("subscription_data[metadata][office_country]", String(office.country).trim().slice(0,80));
        params.set("subscription_data[metadata][office_city]", String(office.city).trim().slice(0,80));
        params.set("subscription_data[metadata][office_seats]", String(Number(office.seats)));
        params.set("subscription_data[metadata][office_document_portal]", String(office.document_portal === true));
        params.set("subscription_data[metadata][office_company_name]", String(office.company_name || "").trim().slice(0,120));
      }
    }
    params.set("locale", "auto");
    params.set("automatic_tax[enabled]", "true");
    params.set("billing_address_collection", "auto");
    if (checkoutMode === "subscription") params.set("adaptive_pricing[enabled]", "true");
    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {method: "POST", headers: {Authorization: "Bearer " + stripeKey, "Content-Type": "application/x-www-form-urlencoded"}, body: params});
    const session = await stripeResponse.json();
    if (!stripeResponse.ok) return send(res, 502, { error: session?.error?.message || "Stripe could not create the Checkout Session." });
    return send(res, 200, { url: session.url, session_id: session.id });
  } catch (error) { return send(res, 500, { error: error.message || "Checkout failed unexpectedly." }); }
}
