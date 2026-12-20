import React,{useState} from "react";
import {Globe,ArrowUpRight,ShieldCheck,Mail,Copy,Info} from "lucide-react";

export default function DomainStore(){
 const [domain,setDomain]=useState("");
 const [copied,setCopied]=useState("");
 const [dnsOpen,setDnsOpen]=useState(false);
 const registrar="https://dash.cloudflare.com/";
 const docs="https://developers.cloudflare.com/registrar/registrar-api/";
 const cleanDomain=domain.trim().toLowerCase();
 const validDomain=/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(cleanDomain);
 const copy=async(value,label)=>{try{await navigator.clipboard.writeText(value);setCopied(label);window.setTimeout(()=>setCopied(""),1800);}catch{setCopied("Copy unavailable — select and copy the text manually.");}};
 return <div className="feature-workspace">
  <div className="feature-hero"><div><span className="eyebrow">CLOUDFLARE REGISTRAR · DOMAIN SERVICES</span><h1>Domains & Business Email</h1><p>Manage domain services through Cloudflare. Squarespace is no longer used by this QScans domain page.</p></div><Globe size={42}/></div>
  <section className="feature-panel"><div className="feature-panel-head"><div><h2>Domain registration provider</h2><p>Cloudflare is the selected registrar integration. Open your Cloudflare account to manage eligible registrations and registrar settings.</p></div></div>
   <label className="feature-field"><span>Domain name to prepare</span><input value={domain} onChange={e=>setDomain(e.target.value)} placeholder="yourbusiness.com" autoComplete="off"/></label>
   {domain.trim()&&!validDomain&&<p className="feature-message" role="status">Enter a complete domain such as yourbusiness.com.</p>}
   <div className="feature-actions"><a className="primary-btn" href={registrar} target="_blank" rel="noreferrer"><Globe size={16}/> Open Cloudflare Registrar <ArrowUpRight size={15}/></a><button className="secondary-btn" type="button" disabled={!validDomain} onClick={()=>copy(cleanDomain,"Domain copied.")}><Copy size={15}/> {copied==="Domain copied."?"Copied":"Copy domain name"}</button></div>
   {copied&&<p className="feature-message" role="status">{copied}</p>}
  </section>
  <section className="feature-panel"><div className="feature-panel-head"><div><h2>QScans Registrar API connection</h2><p>The Cloudflare Registrar API is available on the connected Cloudflare account. QScans must use a server-side API token with the required Registrar permissions before this page can quote live availability, place customer orders or process renewals.</p></div><ShieldCheck size={22}/></div><div className="feature-actions"><a className="secondary-btn" href={docs} target="_blank" rel="noreferrer">Cloudflare Registrar API documentation <ArrowUpRight size={15}/></a></div><p className="feature-message">Live domain search, checkout, customer registration and automated renewals are not represented as active until the QScans backend credential and API workflows have been configured and tested.</p></section>
  <section className="feature-panel"><div className="feature-panel-head"><div><h2>Connect a domain to QScans</h2><p>Use Cloudflare DNS to connect a domain to the QScans website.</p></div><Info size={22}/></div><ol className="feature-steps"><li>Open the domain's DNS settings in Cloudflare.</li><li>In Vercel, open the qscans-migration project and view the exact DNS records under Project Settings → Domains.</li><li>Copy the exact A, CNAME or other records Vercel displays. Do not use guessed IP addresses or targets.</li><li>Save the records and return to Vercel to verify the domain.</li></ol><div className="feature-actions"><a className="secondary-btn" href="https://vercel.com/pqhrlysterss766-6438s-projects/qscans-migration/settings/domains" target="_blank" rel="noreferrer">Open QScans Vercel domain settings <ArrowUpRight size={15}/></a><button className="secondary-btn" type="button" onClick={()=>setDnsOpen(v=>!v)}>{dnsOpen?"Hide":"Show"} DNS checklist</button></div>{dnsOpen&&<div className="feature-info-grid"><div><b>Root domain</b><p>Use the A or ALIAS record and target shown in Vercel for your apex domain.</p></div><div><b>www subdomain</b><p>Use the CNAME target shown in Vercel for www.</p></div><div><b>Email records</b><p>Keep your mail provider's MX, SPF, DKIM and DMARC records. Do not replace them with website records.</p></div></div>}</section>
  <section className="feature-info-grid"><div><ShieldCheck/><b>Cloudflare provider</b><p>Squarespace links and Squarespace registrar instructions have been removed from this page.</p></div><div><Globe/><b>Registrar pricing</b><p>Availability, registration fees, premium-domain prices and renewal prices must come from Cloudflare's live Registrar API.</p></div><div><Mail/><b>Business email</b><p>Choose an email provider separately and configure its DNS records alongside your website records.</p></div></section>
 </div>;
}
