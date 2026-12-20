import { authenticate, send, bodyOf } from "./payments/_shared.js";

const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || "82500c7e3d9a70736ecdff8e9f794065";
const DOMAIN_RE = /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const OWNER_EMAIL = "pqhrlysterss766@gmail.com";

async function cf(path, method = "GET", body) {
  const token = String(process.env.CLOUDFLARE_REGISTRAR_API_TOKEN || "").trim();
  if (!token) throw Object.assign(new Error("Cloudflare Registrar is not configured on this deployment. Add the server-only Registrar API token in Vercel."), { status: 503 });
  const response = await fetch("https://api.cloudflare.com/client/v4" + path, {
    method,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    const message = (data.errors || []).map(x => x.message).filter(Boolean).join("; ") || "Cloudflare Registrar request failed.";
    throw Object.assign(new Error(message.slice(0, 300)), { status: response.status >= 500 ? 502 : response.status });
  }
  return data;
}
function validDomain(value) {
  const domain = String(value || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (!DOMAIN_RE.test(domain) || domain.includes("/") || domain.includes("@")) throw Object.assign(new Error("Enter a full domain name such as yourbrand.com."), { status: 400 });
  return domain;
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  try {
    const user = await authenticate(req);
    if (String(user.email || "").trim().toLowerCase() !== OWNER_EMAIL) return send(res, 403, { error: "Only the QScans account owner can manage the company Cloudflare domain portfolio." });
    const body = bodyOf(req);
    const action = String(body.action || "");
    const base = "/accounts/" + ACCOUNT_ID + "/registrar";
    if (action === "check") {
      const domains = Array.isArray(body.domains) ? body.domains.slice(0, 20).map(validDomain) : [validDomain(body.domain)];
      if (!domains.length) return send(res, 400, { error: "Enter at least one domain name." });
      const data = await cf(base + "/domain-check", "POST", { domains });
      return send(res, 200, { success: true, domains: data.result?.domains || [] });
    }
    if (action === "list") {
      const data = await cf(base + "/registrations?per_page=100");
      return send(res, 200, { success: true, registrations: data.result || [] });
    }
    if (action === "register") {
      const domain = validDomain(body.domain);
      if (body.confirmCompanyBilling !== true) return send(res, 400, { error: "Confirm that this registration will be charged to the Cloudflare account's default payment method." });
      const checked = await cf(base + "/domain-check", "POST", { domains: [domain] });
      const item = (checked.result?.domains || []).find(x => x.name === domain);
      if (!item?.registrable) return send(res, 409, { error: "This domain is not currently registrable through the Cloudflare Registrar API.", reason: item?.reason || "unavailable" });
      const data = await cf(base + "/registrations", "POST", { domain_name: domain, years: 1, privacy_mode: "redaction", auto_renew: false });
      return send(res, 200, { success: true, registration: data.result, pricing: item.pricing || null });
    }
    if (action === "auto-renew") {
      const domain = validDomain(body.domain);
      if (typeof body.enabled !== "boolean") return send(res, 400, { error: "Choose whether automatic renewal should be enabled." });
      const data = await cf(base + "/registrations/" + encodeURIComponent(domain), "PATCH", { auto_renew: body.enabled });
      return send(res, 200, { success: true, registration: data.result });
    }
    return send(res, 400, { error: "Unsupported domain action." });
  } catch (error) {
    return send(res, Number(error?.status) || 500, { error: String(error?.message || "Cloudflare Registrar request failed.").slice(0, 300) });
  }
}
