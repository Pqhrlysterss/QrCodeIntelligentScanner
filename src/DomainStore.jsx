import React,{useState} from "react";
import {Globe,ArrowUpRight,ShieldCheck,Mail,Copy,CheckCircle2,Info} from "lucide-react";

export default function DomainStore(){
 const [domain,setDomain]=useState("");
 const [copied,setCopied]=useState("");
 const [dnsOpen,setDnsOpen]=useState(false);
 const registrar="https://domains.squarespace.com/";
 const account="https://squarespace.com/login";
 const cleanDomain=domain.trim().toLowerCase();
 const validDomain=/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,}$/i.test(cleanDomain);
 const copy=async(value,label)=>{try{await navigator.clipboard.writeText(value);setCopied(label);window.setTimeout(()=>setCopied(""),1800);}catch{setCopied("Copy unavailable — select and copy the text manually.");}};
 const openRegistrar=()=>window.open(registrar,"_blank","noopener,noreferrer");
 return <div className="feature-workspace">
  <div className="feature-hero"><div><span className="eyebrow">DOMAIN REGISTRATION · NO API CONNECTION</span><h1>Domains & Business Email</h1><p>Search and register domains directly with Squarespace Domains, the current home of Google Domains. QScans does not need registrar API credentials for this workflow.</p></div><Globe size={42}/></div>
  <section className="feature-panel"><div className="feature-panel-head"><div><h2>Find a domain name</h2><p>Enter the name you want, then continue to the registrar to check live availability and its current registration price.</p></div></div>
   <label className="feature-field"><span>Preferred domain name</span><input value={domain} onChange={e=>setDomain(e.target.value)} placeholder="yourbusiness.com" autoComplete="off"/></label>
   {domain.trim()&&!validDomain&&<p className="feature-message" role="status">Enter a complete domain such as yourbusiness.com.</p>}
   <div className="feature-actions"><button className="primary-btn" type="button" onClick={openRegistrar}><Globe size={16}/> Search on Squarespace Domains <ArrowUpRight size={15}/></button><button className="secondary-btn" type="button" disabled={!validDomain} onClick={()=>copy(cleanDomain,"Domain copied.")}><Copy size={15}/> {copied==="Domain copied."?"Copied":"Copy domain name"}</button></div>
   {copied&&<p className="feature-message" role="status">{copied}</p>}
  </section>
  <section className="feature-panel"><div className="feature-panel-head"><div><h2>Manage an existing Google Domain</h2><p>Google Domains has been retired. Existing Google Domains registrations were migrated to Squarespace Domains. Sign in with the email address previously used for Google Domains.</p></div><ShieldCheck size={22}/></div><div className="feature-actions"><a className="primary-btn" href={account} target="_blank" rel="noreferrer">Open Squarespace account <ArrowUpRight size={15}/></a><a className="secondary-btn" href="https://support.squarespace.com/hc/en-us/articles/17131164996365-About-the-Google-Domains-migration-to-Squarespace" target="_blank" rel="noreferrer">Google Domains migration help <ArrowUpRight size={15}/></a></div></section>
  <section className="feature-panel"><div className="feature-panel-head"><div><h2>Connect your domain to QScans</h2><p>No registrar API is required. After registering or signing in to your domain provider, manage DNS records manually in its dashboard.</p></div><Info size={22}/></div><ol className="feature-steps"><li>Open your domain provider's DNS settings.</li><li>In Vercel, open the <b>qscans-migration</b> project and view the domain's required DNS records under Project Settings → Domains.</li><li>Copy the exact A, CNAME, or other records Vercel displays into your registrar's DNS settings. Use the values shown by Vercel rather than generic or guessed IP addresses.</li><li>Save the records, allow DNS propagation, then return to Vercel to verify the domain.</li></ol><div className="feature-actions"><a className="secondary-btn" href="https://vercel.com/pqhrlysterss766-6438s-projects/qscans-migration/settings/domains" target="_blank" rel="noreferrer">Open QScans Vercel domain settings <ArrowUpRight size={15}/></a><button className="secondary-btn" type="button" onClick={()=>setDnsOpen(v=>!v)}>{dnsOpen?"Hide":"Show"} DNS checklist</button></div>{dnsOpen&&<div className="feature-info-grid"><div><b>Root domain</b><p>Use the A or ALIAS record and target shown in Vercel for your apex domain.</p></div><div><b>www subdomain</b><p>Use the CNAME target shown in Vercel for www.</p></div><div><b>Email records</b><p>Keep your mail provider's MX, SPF, DKIM and DMARC records. Do not replace them with website records.</p></div></div>}</section>
  <section className="feature-info-grid"><div><ShieldCheck/><b>No API keys</b><p>QScans does not collect or store registrar credentials. Domain search, purchase, renewals and billing are handled directly by Squarespace Domains.</p></div><div><Globe/><b>Registrar-controlled pricing</b><p>Availability, registration fees, premium-domain pricing and renewal prices are shown by the registrar before purchase.</p></div><div><Mail/><b>Business email</b><p>Choose an email provider separately and configure its DNS records alongside your website records.</p></div></section>
  <p className="feature-message">QScans provides the connection guidance only. It does not claim live registrar availability, place domain orders, renew domains, or collect domain-registration payments.</p>
 </div>;
}
