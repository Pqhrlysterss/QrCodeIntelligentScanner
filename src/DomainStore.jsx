import React,{useState} from "react";
import {Globe,Search,ShieldCheck,RefreshCw,ArrowUpRight,Info} from "lucide-react";

export default function DomainStore({supabase,user}){
 const [domain,setDomain]=useState("");
 const [result,setResult]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [renewDomain,setRenewDomain]=useState("");
 const [renewQuote,setRenewQuote]=useState(null);
 const [renewBusy,setRenewBusy]=useState(false);
 const token=async()=>{const {data}=await supabase?.auth?.getSession?.()||{};return data?.session?.access_token||"";};
 const call=async(payload)=>{
  const accessToken=await token();
  if(!accessToken)throw new Error("Please sign in again to use domain services.");
  const response=await fetch("/api/domainnameapi",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",Authorization:"Bearer "+accessToken},body:JSON.stringify(payload)});
  const raw=await response.text();
  let data=null;
  try{data=raw?JSON.parse(raw):{};}catch{const snippet=raw.replace(/\\s+/g," ").slice(0,220);throw new Error(response.ok?"Domain service returned an unreadable response.":`Domain service returned HTTP ${response.status}: ${snippet||"empty response"}`);}
  if(!response.ok)throw new Error(data?.error||data?.message||`Domain request failed (HTTP ${response.status}).`);
  if(!data||typeof data!=="object")throw new Error("Domain service returned an unexpected response.");
  return data;
 };
 const search=async(e)=>{e?.preventDefault();setBusy(true);setError("");setResult(null);try{setResult(await call({action:"search",domainName:domain}));}catch(err){setError(err.message);}finally{setBusy(false);}};
 const checkRenewal=async(e)=>{e?.preventDefault();setRenewBusy(true);setError("");setRenewQuote(null);try{setRenewQuote(await call({action:"renew-check",domainName:renewDomain,period:1}));}catch(err){setError(err.message);}finally{setRenewBusy(false);}};
 const info=result?.info||{};
 const price=info.price??info.registrationPrice??info.premiumPrice;
 const currency=info.currency||info.priceCurrency||"";
 const available=String(info.status||"").toUpperCase()==="AVAILABLE";
 return <div className="feature-workspace">
  <div className="feature-hero"><div><span className="eyebrow">DOMAIN NAME API • DOMAIN SERVICES</span><h1>Domains & Business Email</h1><p>Find a professional domain for your business. Search live registrar availability and wholesale pricing through your QScans reseller account.</p></div><Globe size={42}/></div>
  <section className="feature-panel"><div className="feature-panel-head"><div><h2>Find your domain</h2><p>Search a complete domain name, including its extension. Availability and price are returned by Domain Name API.</p></div></div>
   <form onSubmit={search}><label className="feature-field"><span>Domain name</span><input value={domain} onChange={e=>setDomain(e.target.value)} placeholder="yourbusiness.com" autoComplete="off" required/></label><div className="feature-actions"><button className="primary-btn" type="submit" disabled={busy||!domain.trim()}>{busy?<RefreshCw size={16} className="spin"/>:<Search size={16}/>} {busy?"Checking availability…":"Search domain"}</button></div></form>
   {error&&<p className="feature-message" role="alert">{error}</p>}
   {result&&<div className="feature-preview" style={{width:"100%",maxWidth:620,alignItems:"stretch",textAlign:"left"}}><div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}><div><b style={{fontSize:20}}>{result.domainName}</b><p>{available?"This domain is available to register.":info.status||"Availability result returned"}</p></div><span className="eyebrow">{String(info.status||"").toUpperCase()}</span></div><div style={{display:"flex",justifyContent:"space-between",padding:"14px 0",borderTop:"1px solid var(--border,#ddd)"}}><span>Registrar price</span><b>{price!=null?Number(price).toFixed(2)+" "+currency:"See registrar result"}</b></div>{info.isPremium&&<p className="feature-message">Premium domain pricing applies. The final registry quote is rechecked at registration.</p>}{info.isDocumentRequired&&<p className="feature-message">The registry may require supporting documents before the domain becomes active.</p>}</div>}
  </section>
  <section className="feature-panel"><div className="feature-panel-head"><div><h2>Renewal eligibility</h2><p>Check whether a domain can be renewed for one year and review the registrar's renewal conditions. This check does not renew or charge the domain.</p></div></div><form onSubmit={checkRenewal}><label className="feature-field"><span>Existing domain name</span><input value={renewDomain} onChange={e=>setRenewDomain(e.target.value)} placeholder="yourbusiness.com" required/></label><div className="feature-actions"><button className="secondary-btn" type="submit" disabled={renewBusy||!renewDomain.trim()}>{renewBusy?"Checking…":"Check renewal"}</button></div></form>{renewQuote&&<p className="feature-message">{renewQuote.quote?.renewabilityStatus?"Registrar reports this domain is eligible for renewal.":"Registrar reports this domain is not currently eligible for renewal."} No renewal has been placed.</p>}</section>
  <div className="feature-info-grid"><div><ShieldCheck/><b>Secure reseller connection</b><p>Your API credentials stay on the QScans server and are never sent to the browser.</p></div><div><Globe/><b>Live registrar data</b><p>Availability and price checks are requested directly from Domain Name API.</p></div><div><Info/><b>Before purchase</b><p>Domain registration uses your reseller balance. QScans customer checkout and retail pricing must be configured before customer orders are accepted.</p></div></div>
  <p className="feature-message">This workspace currently supports live availability and renewal checks only. It does not register, renew, transfer, or charge for a domain. No order is placed by a search.</p>
 </div>;
}
