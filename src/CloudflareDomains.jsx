import React, { useCallback, useEffect, useState } from "react";
import { Search, Globe2, RefreshCw, ShieldCheck, ShoppingCart, AlertCircle, CheckCircle2 } from "lucide-react";

export default function CloudflareDomains({ supabase, user }) {
  const [domain, setDomain] = useState("");
  const [results, setResults] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmBilling, setConfirmBilling] = useState(false);
  const [statusDomain, setStatusDomain] = useState("");
  const owner = String(user?.email || "").trim().toLowerCase() === "pqhrlysterss766@gmail.com";
  const request = useCallback(async (payload) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("Please sign in again to manage domains.");
    const response = await fetch("/api/adsterra?service=domains", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error((data.error || "Cloudflare Registrar request failed.") + (data.error_code ? " (Cloudflare code " + data.error_code + ")" : ""));
    return data;
  }, [supabase]);
  const load = useCallback(async () => {
    if (!owner) return;
    setBusy("list"); setError("");
    try { const data = await request({ action: "list" }); setRegistrations(data.registrations || []); }
    catch (e) { setError(e.message); } finally { setBusy(""); }
  }, [owner, request]);
  useEffect(() => { load(); }, [load]);
  const check = async (e) => {
    e?.preventDefault(); setBusy("check"); setError(""); setMessage(""); setResults([]);
    try { const data = await request({ action: "check", domain }); setResults(data.domains || []); }
    catch (e) { setError(e.message); } finally { setBusy(""); }
  };
  const showRegistrationStatus = (name, data) => {
    const state = String(data.state || "unknown").toLowerCase();
    const registration = data.registration || data.workflow?.context?.registration || {};
    const action = data.action || data.workflow?.context?.action;
    const confirmation = data.confirmation_sent_to || data.workflow?.context?.confirmation_sent_to;
    if (state === "succeeded") {
      const details = [registration.status ? "Status: " + registration.status : "Status: registered", registration.created_at ? "Created: " + new Date(registration.created_at).toLocaleString() : "", registration.expires_at ? "Expires: " + new Date(registration.expires_at).toLocaleDateString() : "", registration.auto_renew !== undefined ? "Auto-renew: " + (registration.auto_renew ? "On" : "Off") : ""].filter(Boolean).join(" · ");
      setMessage("Registration completed for " + name + ". " + details);
      setStatusDomain("");
    } else if (state === "action_required") {
      setMessage("Cloudflare requires an action before " + name + " can be registered." + (action ? " Required action: " + (typeof action === "string" ? action : JSON.stringify(action)) + "." : "") + (confirmation ? " Confirmation sent to: " + confirmation + "." : ""));
      setStatusDomain(name);
    } else if (state === "blocked") {
      setMessage("Registration for " + name + " is blocked while Cloudflare waits for an external registry or registrar. No completed registration is confirmed. Check status again later.");
      setStatusDomain(name);
    } else if (state === "in_progress") {
      setMessage("Registration for " + name + " is still processing. It is not yet confirmed as registered.");
      setStatusDomain(name);
    } else {
      setMessage("Cloudflare returned registration state: " + state + " for " + name + ". The domain is not marked as registered until Cloudflare reports succeeded.");
      setStatusDomain(name);
    }
  };
  const [registerTarget, setRegisterTarget] = useState(null);
  const register = async () => {
    if (!registerTarget?.registrable || !confirmBilling) return;
    const name = registerTarget.name;
    setBusy("register"); setError(""); setMessage(""); setStatusDomain("");
    try {
      const data = await request({ action: "register", domain: name, confirmCompanyBilling: true });
      showRegistrationStatus(name, data);
      setRegisterTarget(null); setDomain(""); setConfirmBilling(false);
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(""); }
  };
  const checkStatus = async () => {
    if (!statusDomain) return;
    setBusy("status"); setError("");
    try { const data = await request({ action: "status", domain: statusDomain }); showRegistrationStatus(statusDomain, data); await load(); }
    catch (e) { setError(e.message); } finally { setBusy(""); }
  };
  const renew = async (item, enabled) => {
    setBusy("renew:" + item.domain_name); setError(""); setMessage("");
    try { await request({ action: "auto-renew", domain: item.domain_name, enabled }); setMessage("Auto-renew " + (enabled ? "enabled" : "disabled") + " for " + item.domain_name + "."); await load(); }
    catch (e) { setError(e.message); } finally { setBusy(""); }
  };
  if (!owner) return <section className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">DOMAIN SERVICES</span><h1>Domains & Email</h1><p>Domain search and portfolio management are available to the QScans account owner while the company registrar billing and customer ownership workflow is being established.</p></div><Globe2 size={42}/></div></section>;
  return <section className="feature-workspace">
    <div className="feature-hero"><div><span className="eyebrow">CLOUDFLARE REGISTRAR · IN-APP MANAGEMENT</span><h1>Domains & Email</h1><p>Search domain availability, register domains into the company Cloudflare account, and manage automatic renewal without leaving Qr docx.</p></div><Globe2 size={42}/></div>
    <div className="feature-info-grid"><div><b>Direct registrar connection</b><p>Live availability and registration through Cloudflare Registrar API.</p></div><div><b>Company portfolio</b><p>Domains are registered to the connected company Cloudflare account.</p></div><div><b>Renewal controls</b><p>Enable or disable Cloudflare automatic renewal for each registered domain.</p></div></div>
    <div className="panel" style={{padding:24,marginTop:20}}>
      <div className="panel-heading"><div><h2>Find your domain</h2><p>Check the registry status and Cloudflare's current registration price.</p></div><span className="live-tag"><i/> LIVE REGISTRY CHECK</span></div>
      <form onSubmit={check} style={{display:"flex",gap:10,flexWrap:"wrap"}}><input aria-label="Domain name" value={domain} onChange={e=>setDomain(e.target.value)} placeholder="Enter a name or domain, e.g. qscans or qscans.com" style={{flex:"1 1 260px",minWidth:0}}/><button className="primary-btn" disabled={busy!==""||!domain.trim()}><Search size={16}/> {busy==="check"?"Checking…":"Check availability"}</button></form>
      {!!results.length&&<div style={{marginTop:18}}><div className="panel-heading"><div><h3>Domain extensions</h3><p>Cloudflare availability and pricing for each extension.</p></div><span>{results.length} options checked</span></div>{results.map(item=><div className="history-row" key={item.name} style={{alignItems:"center"}}><div className="history-row-main"><b>{item.name}</b><span>{item.registrable?"Available to register through Cloudflare":"Not available through Cloudflare"}</span><small>{item.pricing?("Registration: "+item.pricing.currency+" "+item.pricing.registration_cost+" · Renewal: "+item.pricing.currency+" "+item.pricing.renewal_cost):item.reason||"Price not returned"}</small></div><span className={"history-status "+(item.registrable?"active":"neutral")}>{item.registrable?"Available":"Unavailable"}</span>{item.registrable&&<button className="secondary-btn" disabled={busy!==""} onClick={()=>{setRegisterTarget(item);setConfirmBilling(false);}}>Select</button>}</div>)}</div>}
      {registerTarget&&<div style={{marginTop:18,padding:16,border:"1px solid #dbe3ef",borderRadius:12}}><b>Register {registerTarget.name}</b><p>{registerTarget.pricing?("Registration: "+registerTarget.pricing.currency+" "+registerTarget.pricing.registration_cost+" · Renewal: "+registerTarget.pricing.currency+" "+registerTarget.pricing.renewal_cost):"Cloudflare did not return pricing."}</p><label style={{display:"flex",gap:10,alignItems:"flex-start",fontSize:13}}><input type="checkbox" checked={confirmBilling} onChange={e=>setConfirmBilling(e.target.checked)}/><span>I understand this domain will be registered into the company Cloudflare account and Cloudflare will charge the account's default payment method. This is not a customer checkout.</span></label><button className="primary-btn" style={{marginTop:14}} disabled={!confirmBilling||busy!==""} onClick={register}><ShoppingCart size={16}/> {busy==="register"?"Submitting…":"Register domain"}</button></div>}
    </div>
    {error&&<div className="history-error" role="alert"><AlertCircle size={16}/> {error}</div>}
    {message&&<div className="history-status active" style={{display:"flex",padding:12,marginTop:14,alignItems:"flex-start",gap:10}}><CheckCircle2 size={16}/> <span>{message}{statusDomain&&<button className="secondary-btn" style={{display:"block",marginTop:10}} disabled={busy!==""} onClick={checkStatus}><RefreshCw size={14}/> {busy==="status"?"Checking…":"Check registration status"}</button>}</span></div>}
    <div className="panel" style={{padding:24,marginTop:20}}><div className="panel-heading"><div><h2>Company domain portfolio</h2><p>Domains currently registered in the connected Cloudflare account.</p></div><button className="secondary-btn" disabled={busy!==""} onClick={load}><RefreshCw size={15}/> Refresh</button></div>
      {busy==="list"&&<p>Loading registered domains…</p>}
      {!registrations.length&&busy!=="list"&&<div className="history-empty">No domains are currently registered in this Cloudflare account.</div>}
      {registrations.map(item=><div className="history-row" key={item.domain_name}><div className="history-row-main"><b>{item.domain_name}</b><span>Status: {item.status||"unknown"} · Expires: {item.expires_at?new Date(item.expires_at).toLocaleDateString():"Not supplied"}</span><small>Privacy: {item.privacy_mode||"redaction"} · Auto-renew: {item.auto_renew?"On":"Off"}</small></div><button className="secondary-btn" disabled={busy!==""} onClick={()=>renew(item,!item.auto_renew)}><RefreshCw size={14}/> {item.auto_renew?"Disable auto-renew":"Enable auto-renew"}</button></div>)}
    </div>
    <p className="history-footnote"><ShieldCheck size={14}/> Cloudflare Registrar's API supports automatic-renewal settings, not an immediate manual-renew command. When enabled, Cloudflare charges its default account payment method near expiry. Customer-paid resale, separate customer ownership, and DNS/email hosting are not included in this company-account registrar connection.</p>
  </section>;
}
