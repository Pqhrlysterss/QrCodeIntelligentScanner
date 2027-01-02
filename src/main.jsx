import React, { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { createRoot } from "react-dom/client";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import { LayoutDashboard, QrCode, ScanLine, FileText, Sparkles, ShieldCheck, Settings, Download, Link2, Type, Image as ImageIcon, Barcode, Menu, Search, Crown, ArrowUpRight, LogIn, LogOut, Mail, LockKeyhole, Building2, CreditCard, PhoneCall, Share2, PenTool, Film, Volume2, Users } from "lucide-react";
import "./style.css";
import "./HomeImageFix.css";
import "./professional-upgrade.css";
import "./qdocx-all-pages-polish.css";
import SmartScanner from "./SmartScanner.jsx";
import DocumentManager from "./DocumentManager.jsx";
import FeatureWorkspace from "./FeatureWorkspace.jsx";
import CloudflareDomains from "./CloudflareDomains.jsx";
import Qheystv from "./Qheystv.jsx";
import QizFinancialBanks from "./QizFinancialBanks.jsx";
import CommercialHome from "./CommercialHome.jsx";
const OfficeSuite = React.lazy(() => import("./OfficeSuite.jsx"));
import TeamWorkspace, { templates as templateIndex } from "./TeamWorkspace.jsx";
import CommercialCompliance from "./CommercialCompliance.jsx";
import AdSlot from "./AdSlot.jsx";
import ExternalVisitorAds from "./ExternalVisitorAds.jsx";
import { consumeFreeAction, freeLimitMessage } from "./freeUsage.js";
import AdminSecurityDashboard from "./AdminSecurityDashboard.jsx";
import ContentManagement from "./ContentManagement.jsx";
import NativeVisualEditor from "./NativeVisualEditor.jsx";
const DesignStudio = React.lazy(() => import("./DesignStudio.jsx"));
const DocumentTools = React.lazy(() => import("./DocumentTools.jsx"));

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" } }) : null;
// Keep OAuth failures from leaving long technical error strings in the public URL.
// The failure remains a provider-side authentication issue; this only restores the clean homepage address.
if (typeof window !== "undefined") {
  const callbackUrl = new URL(window.location.href);
  if (callbackUrl.searchParams.has("error") && (callbackUrl.searchParams.has("error_description") || callbackUrl.searchParams.has("error_code"))) {
    window.history.replaceState(window.history.state, document.title, "/home");
  }
}

const getAuthRedirectUrl = () => {
  const configured = import.meta.env.VITE_AUTH_REDIRECT_URL;
  try {
    const url = new URL(configured || "/", window.location.origin);
    if (url.protocol !== "https:" && url.hostname !== "localhost") {
      throw new Error("The authentication redirect must use HTTPS.");
    }
    return url.toString();
  } catch (error) {
    console.error("QScans auth redirect configuration is invalid:", error);
    return new URL("/", window.location.origin).toString();
  }
};
const friendlyGoogleAuthError = (error) => {
  const message = String(error?.message || error || "Google sign-in could not start.");
  if (/redirect.*(not allowed|allow.?list)|not a valid redirect url/i.test(message)) {
    return "Google sign-in was blocked because this QScans address is not on the Supabase Auth redirect allow-list. Add https://www.qscans.top/** and the preview host pattern in Supabase Authentication → URL Configuration.";
  }
  if (/provider.*(disabled|not enabled|unsupported)/i.test(message)) {
    return "Google authentication is not enabled for this Supabase project. Enable the Google provider and configure its OAuth client ID and secret.";
  }
  if (/invalid client|unauthorized client|invalid_client/i.test(message)) {
    return "Google rejected the OAuth client configuration. Check that the Google Client ID and secret in Supabase match the Google Cloud OAuth client.";
  }
  if (/access_denied|user denied/i.test(message)) {
    return "Google sign-in was cancelled. You can try again or use your email and password.";
  }
  return message;
};
const publicInfoPages = new Set(["About Us", "FAQ", "Terms of Service", "Refund Policy", "Privacy Policy", "Copyright & Trademark", "Data Subject Rights", "Data Deletions", "Contact Us", "Compliance", "Public Compliance Centre", "YouTube & Global Compliance", "Qizmoney"]);
const routePageNames = ["Overview","Qheystv","Business Workspaces","Template Library","Account History","QR & Barcode Studio","Scan a link","Document Scanner","Scan History","Documents","QR Docs Suite","Office Suite","Word Studio","PDF Studio","Document Studio","Spreadsheet Studio","Excel Studio","Slide Studio","PowerPoint Studio","Creative Studio","Vecta Studio","Passport Photo Creator","Document Converter","Document Resizer","File Extractor","Electronic Signature","Document Combiner","Document Sharing","Document Unlocker","Document Reader","Sound","Video Downloader","Social Media Downloader","Business Services","Service Requests","Domains & Email","Communications","Virtual Numbers","Global Virtual Office","Virtual Office Plan","Virtual Office Marketplace","Submit Office Documents","Plans & Billing","Public Compliance Centre","Compliance","YouTube & Global Compliance","About Us","FAQ","Terms of Service","Refund Policy","Privacy Policy","Copyright & Trademark","Data Subject Rights","Data Deletions","Contact Us","TikTok Ads","Install App","Qizmoney","Qiz Financial Banks","Admin & Security","Admin Dashboard","Content Management","Settings"];
const pageSlug = (page) => page === "Overview" ? "home" : String(page).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const resolvePageFromLocation = () => {
  const params = new URLSearchParams(window.location.search);
  const info = params.get("info");
  if (info && routePageNames.includes(info)) return info;
  const slug = window.location.pathname.replace(/\/+$/, "").split("/").pop() || "";
  if (!slug || slug === "home") return "Overview";
  if (slug === "sound-media" || slug === "sound-detector") return "Sound";
  if (slug === "smart-scanner") return "Scan a link";
  return routePageNames.find(page => pageSlug(page) === slug) || slug;
};
const allToolsRestrictedPages = new Set(["Office Suite", "Spreadsheet Studio", "Excel Studio", "PowerPoint Studio", "Document Studio"]);
const premiumRestrictedPages = new Set(["PDF Studio"]);
const freeAccessPages = new Set([
  "Overview", "Qheystv", "Document Scanner", "QR Docs Suite",
  "Scan History", "Documents", "Word Studio", "Document Reader", "Account History",
  "Document Converter", "Electronic Signature", "Document Combiner", "Document Resizer",
  "Video Downloader", "Sound", "Social Media Downloader",
  "Plans & Billing", "Settings", "Install App", "Qizmoney", "About Us", "FAQ",
  "Terms of Service", "Refund Policy", "Privacy Policy", "Copyright & Trademark", "TikTok Ads",
  "Data Subject Rights", "Data Deletions", "Contact Us", "Compliance", "Public Compliance Centre", "YouTube & Global Compliance"
]);
const visitorFreePages = new Set([
  "Overview", "Qheystv", "Document Scanner", "QR Docs Suite",
  "Document Reader", "Document Converter", "Electronic Signature",
  "Document Combiner", "Document Resizer", "Video Downloader", "Sound",
  "Social Media Downloader", "Qizmoney", "Plans & Billing", "TikTok Ads", "YouTube & Global Compliance"
]);
function PremiumAccessGate({onUpgrade, page}) {
  return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">ALL-TOOLS PREMIUM REQUIRED</span><h1>{page} is part of the Premium Office Suite</h1><p>Upgrade to All-Tools Premium to unlock the complete advanced workspace, Office tools, spreadsheets, presentations and all premium services.</p><button className="primary-btn" onClick={onUpgrade}><Crown size={16}/> View All-Tools Premium plans</button></div><Crown size={42}/></div><div className="feature-info-grid"><div><b>Full office suite</b><p>Unlock Word, spreadsheet and presentation workspaces.</p></div><div><b>One subscription</b><p>$20 per month or $200 per year, plus applicable tax where Stripe Tax is configured for collection.</p></div><div><b>Secure access</b><p>Premium access is enabled after a verified successful subscription payment.</p></div></div></div>;
}
function PremiumFeatureGate({onUpgrade, page}) {
  return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">PREMIUM FEATURE REQUIRED</span><h1>{page} requires Premium access</h1><p>Upgrade to Premium or All-Tools Premium to unlock advanced PDF editing. Your Free plan remains available at $0 forever.</p><button className="primary-btn" onClick={onUpgrade}><Crown size={16}/> View Premium plans</button></div><Crown size={42}/></div><div className="feature-info-grid"><div><b>Premium PDF tools</b><p>Unlock advanced PDF editing and document workflows.</p></div><div><b>Choose your plan</b><p>Compare Starter, Premium and All-Tools Premium using current Stripe prices.</p></div><div><b>Verified access</b><p>Premium features unlock after a verified successful subscription payment.</p></div></div></div>;
}
function FreeAccessGate({onUpgrade, page}) {
  return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">PAID PLAN REQUIRED</span><h1>{page} is not included in Free access</h1><p>Free accounts can use the included free pages and services. Upgrade to unlock the full advanced workspace, Office tools, creative studios and all other paid services.</p><button className="primary-btn" onClick={onUpgrade}><Crown size={16}/> View plans and billing</button></div><Crown size={42}/></div><div className="feature-info-grid"><div><b>Free services</b><p>QR and barcode creation, scanning and the listed free document tools remain available.</p></div><div><b>Paid workspaces</b><p>Business, advanced document, creative and specialist services require an active paid plan.</p></div><div><b>Verified access</b><p>Paid access is enabled only after a verified payment and an active subscription.</p></div></div></div>;
}


function ShareMenu({title="Qr docx Intelligent Technology",text="Official workspaces Intelligent Technology.",url=window.location.href,compact=false}) {
  const [open,setOpen]=useState(false);
  const shareUrl=encodeURIComponent(url);
  const shareText=encodeURIComponent(text);
  const apps=[
    {name:"WhatsApp",slug:"whatsapp",href:"https://wa.me/?text="+shareText+"%20"+shareUrl},
    {name:"Facebook",slug:"facebook",href:"https://www.facebook.com/sharer/sharer.php?u="+shareUrl},
    {name:"Messenger",slug:"messenger",href:"https://www.facebook.com/dialog/send?link="+shareUrl},
    {name:"Instagram",slug:"instagram"},
    {name:"X",slug:"x",href:"https://twitter.com/intent/tweet?text="+shareText+"&url="+shareUrl},
    {name:"Telegram",slug:"telegram",href:"https://t.me/share/url?url="+shareUrl+"&text="+shareText},
    {name:"LinkedIn",slug:"linkedin",logo:"https://cdn.jsdelivr.net/npm/simple-icons@v15/icons/linkedin.svg",href:"https://www.linkedin.com/sharing/share-offsite/?url="+shareUrl},
    {name:"TikTok",slug:"tiktok"},
    {name:"Snapchat",slug:"snapchat"},
    {name:"YouTube",slug:"youtube"},
    {name:"Threads",slug:"threads"},
    {name:"Reddit",slug:"reddit",href:"https://www.reddit.com/submit?url="+shareUrl+"&title="+shareText},
    {name:"Pinterest",slug:"pinterest",href:"https://pinterest.com/pin/create/button/?url="+shareUrl+"&description="+shareText},
    {name:"Email",slug:"gmail",href:"mailto:?subject="+encodeURIComponent(title)+"&body="+shareText+"%20"+shareUrl}
  ];
  const copy=async()=>{try{await navigator.clipboard.writeText(url);window.alert("Link copied. Paste it into any app.");}catch{window.prompt("Copy this link:",url);}};
  const shareToApp=async()=>{try{if(navigator.share)await navigator.share({title,text,url});else await copy();}catch(e){if(e?.name!=="AbortError")await copy();}};
  return <div className={"qscans-share-menu"+(compact?" compact":"")}><button type="button" className={compact?"logout-btn":"content-share-btn"} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Share2 size={15}/> Share</button>{open&&<div className="qscans-share-panel"><strong>Share to an app</strong><p className="qscans-share-hint">Choose an app below. Apps without a direct web-share link use your device's share menu.</p><div className="qscans-share-grid">{apps.map(app=>{const logo=app.logo||("https://cdn.simpleicons.org/"+app.slug);const image=<img src={logo} alt={app.name+" logo"} loading="lazy" onError={e=>{if(app.name==="LinkedIn"&&!e.currentTarget.dataset.fallback){e.currentTarget.dataset.fallback="1";e.currentTarget.src="https://cdn.simpleicons.org/linkedin/0A66C2";}}}/>;return app.href?<a key={app.name} href={app.href} target={app.name==="Email"?"_self":"_blank"} rel="noopener noreferrer">{image}<span>{app.name}</span></a>:<button key={app.name} type="button" onClick={shareToApp}>{image}<span>{app.name}</span></button>;})}</div><div className="qscans-share-actions"><button type="button" onClick={copy}>Copy link</button><button type="button" onClick={shareToApp}>More apps…</button></div></div>}</div>;
}

const cmsSafeHref=value=>{const url=String(value||"").trim();if(!url)return "#";if(url.startsWith("/")||url.startsWith("#")||url.startsWith("mailto:")||url.startsWith("tel:"))return url;try{const parsed=new URL(url);return ["https:","http:"].includes(parsed.protocol)?url:"#";}catch{return "#";}};
function CmsSection({section,index=0}){
 if(Array.isArray(section))return <article key={index}><b>{section[0]}</b><p>{section[1]}</p></article>;
 const block=section||{},style={background:block.background||"#fff",color:block.color||"#24334b",textAlign:block.align||"left",padding:(Number(block.padding)||28)+"px"};
 if(block.type==="divider")return <div className="qv-divider" style={{margin:"10px 0"}}/>;
 return <section className={"qv-block qv-"+(block.type||"text")} style={style}>
  {block.eyebrow&&<small className="qv-eyebrow">{block.eyebrow}</small>}
  {block.title&&<h2>{block.title}</h2>}
  {block.body&&<p>{block.body}</p>}
  {["image","hero"].includes(block.type)&&block.imageUrl&&<img className="qv-image" src={block.imageUrl} alt={block.imageAlt||block.title||"Page image"} loading="lazy"/>}
  {block.type==="cards"&&<div className="qv-cards">{(block.items||[]).map((item,i)=><article key={i}><b>{item.title}</b><p>{item.body}</p></article>)}</div>}
  {["button","hero"].includes(block.type)&&block.buttonLabel&&<a className="qv-button" href={cmsSafeHref(block.buttonUrl)}>{block.buttonLabel}</a>}
  {block.type==="file"&&block.fileUrl&&<a className="qv-button" href={cmsSafeHref(block.fileUrl)} download>{block.buttonLabel||"Download file"} · {block.fileName||"Open file"}</a>}
  {block.type==="embed"&&cmsSafeHref(block.embedUrl)!=="#"&&<iframe className="qv-embed-frame" title={block.title||"Embedded content"} src={cmsSafeHref(block.embedUrl)} sandbox="allow-scripts allow-forms allow-popups" loading="lazy"/>}
 </section>;
}

function TikTokAdsPage({logoUrl}){
 const referralUrl="https://getstartedtiktok.partnerlinks.io/gz3wcrrhatct";
 const steps=[{n:"01",title:"Create your campaign",body:"Set up your TikTok for Business account and choose the goal that matches your business."},{n:"02",title:"Build your creative",body:"Use vertical video, a clear message and a strong opening to introduce your product or service."},{n:"03",title:"Reach the right audience",body:"Choose your audience, set a budget and monitor campaign performance as your ads run."}];
 const benefits=[{icon:"◎",title:"Reach new audiences",body:"Put your brand in front of people discovering products, services and ideas on TikTok."},{icon:"▶",title:"Video-first promotion",body:"Show what makes your business different with engaging short-form creative."},{icon:"↗",title:"Campaign insights",body:"Use campaign reporting to understand delivery and improve your next campaign."}];
 return <main className="tiktok-landing"><div className="ttk-top"><a className="ttk-brand" href="/home"><img className="ttk-brand-mark" src={logoUrl} alt="Qr docx Intelligent Technology logo"/><span>Qr docx <b>Intelligent Technology</b></span></a><a className="ttk-top-link" href={referralUrl} target="_blank" rel="noopener noreferrer">Visit TikTok Ads <ArrowUpRight size={15}/></a></div>
 <section className="ttk-hero"><div className="ttk-hero-copy"><span className="ttk-eyebrow"><i/> ADVERTISING FOR WHAT’S NEXT</span><h1>Make your brand <em>impossible to scroll past.</em></h1><p>Discover TikTok advertising and explore tools to introduce your business, products and services to new audiences through creative video campaigns.</p><div className="ttk-actions"><a className="ttk-cta" href={referralUrl} target="_blank" rel="noopener noreferrer">Get started with TikTok Ads <ArrowUpRight size={18}/></a><a className="ttk-secondary" href="#how-it-works">See how it works</a></div><small className="ttk-disclosure">You’ll continue to TikTok’s partner registration page to learn more and get started.</small></div><div className="ttk-art" aria-label="Abstract TikTok-inspired video advertising artwork"><div className="ttk-orbit ttk-orbit-one"/><div className="ttk-orbit ttk-orbit-two"/><div className="ttk-phone"><div className="ttk-phone-top"><span/><span/><span/></div><div className="ttk-video-scene"><div className="ttk-scene-sun"/><div className="ttk-scene-hill ttk-hill-a"/><div className="ttk-scene-hill ttk-hill-b"/><div className="ttk-play">▶</div></div><div className="ttk-phone-caption"><b>Your next big idea.</b><span>Make it move.</span></div><div className="ttk-phone-stats"><span>♡ 12.8K</span><span>↗ 3.4K</span><span>▣ 8.2K</span></div></div><div className="ttk-float ttk-float-top"><b>✦</b> Creative that connects</div><div className="ttk-float ttk-float-bottom"><span className="ttk-dot"/> Campaign ready</div></div></section>
 <section className="ttk-proof"><span>BUILT FOR BUSINESS GROWTH</span><b>Awareness</b><i/><b>Engagement</b><i/><b>Action</b><i/><b>Insights</b></section>
 <section className="ttk-benefits"><div className="ttk-section-head"><span>WHY EXPLORE TIKTOK ADS</span><h2>Turn attention into opportunity.</h2><p>Bring your story to life with a platform built around discovery and creative video.</p></div><div className="ttk-benefit-grid">{benefits.map((item,i)=><article className="ttk-benefit" key={item.title}><span className="ttk-benefit-icon">{item.icon}</span><small>0{i+1}</small><h3>{item.title}</h3><p>{item.body}</p></article>)}</div></section>
 <section className="ttk-how" id="how-it-works"><div className="ttk-section-head"><span>GET STARTED IN THREE STEPS</span><h2>From idea to campaign.</h2><p>Start with a clear goal, create a compelling video and learn from your results.</p></div><div className="ttk-steps">{steps.map(step=><article key={step.n}><span>{step.n}</span><div><h3>{step.title}</h3><p>{step.body}</p></div></article>)}</div><a className="ttk-cta" href={referralUrl} target="_blank" rel="noopener noreferrer">Explore TikTok Ads <ArrowUpRight size={18}/></a></section>
 <section className="ttk-final"><div><span>YOUR NEXT CUSTOMER IS DISCOVERING SOMETHING NEW</span><h2>Let your business be part of that discovery.</h2><p>Visit TikTok’s partner page to explore getting started with advertising.</p></div><a className="ttk-cta" href={referralUrl} target="_blank" rel="noopener noreferrer">Get started today <ArrowUpRight size={18}/></a></section>
 <footer className="ttk-footer"><a className="ttk-brand" href="/home"><img className="ttk-brand-mark" src={logoUrl} alt="Qr docx Intelligent Technology logo"/><span>Qr docx <b>Intelligent Technology</b></span></a><span>© 2026 Qr docx Intelligent Technology</span><small>Promotional referral link. TikTok advertising services are provided by TikTok and its partners; availability, eligibility and terms are determined by TikTok.</small></footer></main>;
}

class ContentManagementErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("QScans Content Management render failed:", error, info); }
  render() {
    if (this.state.error) return <div className="feature-workspace qscans-admin-studio"><div className="feature-panel" role="alert"><h2>Content Management could not load</h2><p>The page encountered a rendering error instead of opening the management workspace.</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",padding:14,background:"#fff1f1",borderRadius:8,color:"#8b2635"}}>{String(this.state.error?.message || this.state.error)}</pre><button className="primary-btn" onClick={()=>window.location.reload()}>Reload management workspace</button></div></div>;
    return this.props.children;
  }
}

class AppErrorBoundary extends React.Component {
  state = { error: null, componentStack: "" };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("QScans workspace failed to render:", error, info); this.setState({ componentStack: info?.componentStack || "" }); }
  render() {
    if (this.state.error) {
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      const message = String(this.state.error?.message || this.state.error || "Unknown rendering error");
      const diagnostic = "Page: " + window.location.pathname + "\\nError: " + message + (this.state.componentStack ? "\\nComponent stack: " + this.state.componentStack : "");
      return <main role="alert" style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#f4f7fb",color:"#17243b",fontFamily:"system-ui,sans-serif"}}><section style={{width:"min(100%,620px)",background:"#fff",border:"1px solid #dce4ef",borderRadius:18,padding:28,boxShadow:"0 18px 55px rgba(16,35,63,.10)"}}><div style={{fontSize:13,fontWeight:800,letterSpacing:".12em",color:"#315b91"}}>QSCANS WORKSPACE</div><h1 style={{fontSize:26,margin:"12px 0"}}>{offline ? "Connect your network" : "This workspace could not load"}</h1><p style={{lineHeight:1.65,color:"#53627a"}}>{offline ? "Your device is offline. Reconnect to the internet, then retry. QScans will reopen this page when the connection is available." : "A page component failed while rendering. Retry the page. If it happens again, copy the diagnostic details below so the exact cause can be corrected."}</p><div style={{padding:12,borderRadius:10,background:"#f5f7fb",color:"#36465f",fontSize:13,overflowWrap:"anywhere"}}><b>Technical detail:</b><pre style={{whiteSpace:"pre-wrap",font:"12px/1.5 ui-monospace,monospace",margin:"8px 0 0"}}>{message}</pre></div><div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}><button type="button" onClick={()=>window.location.reload()} style={{border:0,borderRadius:10,padding:"12px 18px",background:"#173b67",color:"#fff",fontWeight:700,cursor:"pointer"}}>Reconnect / reload workspace</button><button type="button" onClick={()=>{try{navigator.clipboard?.writeText(diagnostic);}catch{}}} style={{border:"1px solid #cbd5e1",borderRadius:10,padding:"12px 18px",background:"#fff",color:"#173b67",fontWeight:700,cursor:"pointer"}}>Copy error details</button></div></section></main>;
    }
    return this.props.children;
  }
}
function NetworkStatusNotice() {
  const [online,setOnline]=useState(()=>typeof navigator==="undefined" ? true : navigator.onLine);
  useEffect(()=>{const on=()=>setOnline(true),off=()=>setOnline(false);window.addEventListener("online",on);window.addEventListener("offline",off);return()=>{window.removeEventListener("online",on);window.removeEventListener("offline",off);};},[]);
  if(online)return null;
  return <div role="status" aria-live="polite" style={{position:"fixed",zIndex:99999,left:12,right:12,bottom:12,maxWidth:680,margin:"0 auto",padding:"13px 16px",borderRadius:12,background:"#182b49",color:"#fff",boxShadow:"0 8px 30px rgba(0,0,0,.22)",font:"600 14px/1.5 system-ui,sans-serif"}}><strong>Connect your network</strong><div style={{fontWeight:400}}>You are offline. Some online tools and cloud saves are paused. Reconnect to continue; your local drafts remain available.</div></div>;
}
function InstallAppPrompt() {
  const [installEvent,setInstallEvent]=useState(null);
  const [installed,setInstalled]=useState(()=>window.matchMedia?.("(display-mode: standalone)").matches===true||navigator.standalone===true);
  const [helpOpen,setHelpOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [platform,setPlatform]=useState("other");
  useEffect(()=>{
    const ua=navigator.userAgent||"";
    setPlatform(/iPad|iPhone|iPod/.test(ua)?"ios":/Android/i.test(ua)?"android":/Windows/i.test(ua)?"windows":/Macintosh|Mac OS X/i.test(ua)?"mac":"other");
    const onBeforeInstall=e=>{e.preventDefault();setInstallEvent(e);};
    const onInstalled=()=>{setInstalled(true);setInstallEvent(null);setHelpOpen(false);};
    const media=window.matchMedia?.("(display-mode: standalone)");
    const onDisplayChange=e=>setInstalled(e.matches||navigator.standalone===true);
    window.addEventListener("beforeinstallprompt",onBeforeInstall);
    window.addEventListener("appinstalled",onInstalled);
    media?.addEventListener?.("change",onDisplayChange);
    return()=>{window.removeEventListener("beforeinstallprompt",onBeforeInstall);window.removeEventListener("appinstalled",onInstalled);media?.removeEventListener?.("change",onDisplayChange);};
  },[]);
  if(installed)return null;
  const install=async()=>{
    if(installEvent){
      setBusy(true);
      try{await installEvent.prompt();const choice=await installEvent.userChoice;if(choice?.outcome==="accepted"){setInstalled(true);setHelpOpen(false);}setInstallEvent(null);}
      catch(error){console.warn("QScans installation prompt was unavailable:",error);setHelpOpen(true);}
      finally{setBusy(false);}
      return;
    }
    setHelpOpen(true);
  };
  return <>
    <button type="button" onClick={install} aria-label="Install Qr Docxit app" style={{position:"fixed",zIndex:100000,right:18,bottom:76,border:0,borderRadius:999,padding:"12px 18px",background:"linear-gradient(110deg,#173b67,#245b96)",color:"#fff",font:"700 14px/1.2 system-ui,sans-serif",boxShadow:"0 8px 26px rgba(16,35,63,.28)",cursor:"pointer",display:"flex",alignItems:"center",gap:8}}><Download size={17}/>{busy?"Opening installer…":"Install Qr Docxit"}</button>
    {helpOpen&&<div role="dialog" aria-modal="true" aria-labelledby="qscans-install-title" className="qscans-install-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setHelpOpen(false);}}>
      <section className="qscans-install-dialog">
        <button type="button" className="qscans-install-close" aria-label="Close install instructions" onClick={()=>setHelpOpen(false)}>×</button>
        <div className="qscans-install-brand"><img src="/app-icon.svg" alt=""/> <span><b>Qr docx</b><small>Intelligent Technology</small></span></div>
        <span className="qscans-install-kicker">YOUR WORKSPACE, AS AN APP</span>
        <h2 id="qscans-install-title">Install Qr Docxit on this device</h2>
        <p className="qscans-install-intro">Add Qr Docxit to your device for a dedicated app window, its own home-screen or desktop icon, and a faster way to return to your workspace.</p>
        {platform==="android"?<div className="qscans-install-steps"><b>Android · Chrome or Edge</b><ol><li>Open the browser menu (⋮).</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li><li>Confirm <b>Install</b>. Open Qr Docxit from the new app icon.</li></ol></div>:platform==="ios"?<div className="qscans-install-steps"><b>iPhone and iPad · Safari</b><ol><li>Open this Qr Docxit page in Safari.</li><li>Tap the Share button.</li><li>Choose <b>Add to Home Screen</b>, then tap <b>Add</b>.</li></ol></div>:platform==="windows"?<div className="qscans-install-steps"><b>Windows · Chrome or Edge</b><ol><li>Open the browser menu.</li><li>Choose <b>Install Qr docx Intelligent Technology</b> or <b>Apps → Install this site as an app</b>.</li><li>Confirm. Launch Qr Docxit from Start or your desktop shortcut.</li></ol></div>:platform==="mac"?<div className="qscans-install-steps"><b>Mac · Chrome or Edge</b><ol><li>Open the browser menu or address-bar install icon.</li><li>Choose <b>Install Qr docx Intelligent Technology</b>.</li><li>Open Qr Docxit from Applications or Launchpad.</li></ol><p>On Safari, use Share → Add to Dock where available.</p></div>:<div className="qscans-install-steps"><b>Supported phones, tablets and computers</b><p>Open this page in a supported browser and choose <b>Install app</b> or <b>Add to Home Screen</b> from its menu. On Apple devices, use Safari's Share → Add to Home Screen option.</p></div>}
        <div className="qscans-install-note"><b>Opens like an app</b><span>After installation, launch Qr Docxit from its device icon. It opens in its own standalone app window, not a normal browser tab.</span></div>
        <div className="qscans-install-actions"><button type="button" onClick={()=>setHelpOpen(false)}>Continue using this page</button><a href="https://www.qscans.top/" onClick={()=>setHelpOpen(false)}>Qr Docxit home</a></div>
      </section>
    </div>}
  </>;
}
function App() {
  useEffect(() => { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(error => console.warn("QScans offline installation is unavailable:", error)); }, []);
  const [session, setSession] = useState(null);
  // QScans has one unrestricted owner. Never trust user-editable metadata or generic admin claims.
  const isOwner = String(session?.user?.email || "").trim().toLowerCase() === "pqhrlysterss766@gmail.com";
  const [maintenanceStatus,setMaintenanceStatus] = useState({loading:true,enabled:false});
  const [accountSuspended,setAccountSuspended] = useState(false);
  useEffect(()=>{
    let alive=true;
    const check=async()=>{
      try{
        const response=await fetch("/api/admin-control?action=maintenance-status",{cache:"no-store"});
        const data=await response.json().catch(()=>({}));
        if(alive)setMaintenanceStatus({loading:false,enabled:!response.ok||data.check_available===false||data.maintenance_mode===true});
      }catch{if(alive)setMaintenanceStatus({loading:false,enabled:false});}
    };
    check();
    const timer=window.setInterval(check,30000);
    return()=>{alive=false;window.clearInterval(timer);};
  },[]);

  const [publicHomeContent,setPublicHomeContent] = useState(null);
  const [publicBranding,setPublicBranding] = useState(null);
  const [cmsPages,setCmsPages] = useState([]);
  const [featureFlags,setFeatureFlags] = useState([]);
  useEffect(()=>{let alive=true;if(!supabase)return()=>{alive=false;};supabase.from("qscans_feature_flags").select("feature_key,enabled").then(({data,error})=>{if(alive&&!error)setFeatureFlags(data||[]);});return()=>{alive=false;};},[session?.user?.id]);

  useEffect(()=>{let alive=true;if(!supabase)return()=>{alive=false;};supabase.from("qscans_public_branding").select("site_name,tagline,logo_url,home_image_url,seo_title,seo_description,seo_keywords").eq("id",1).maybeSingle().then(({data,error})=>{if(alive&&!error&&data)setPublicBranding(data);});return()=>{alive=false;};},[]);
  useEffect(()=>{if(!publicBranding)return;document.title=publicBranding.seo_title||publicBranding.site_name||"Qr docx Intelligent Technology";const setMeta=(name,content)=>{if(!content)return;let node=document.querySelector(`meta[name="${name}"]`);if(!node){node=document.createElement("meta");node.setAttribute("name",name);document.head.appendChild(node);}node.setAttribute("content",content);};setMeta("description",publicBranding.seo_description);setMeta("keywords",publicBranding.seo_keywords);},[publicBranding]);
  useEffect(()=>{let alive=true;if(!supabase)return()=>{alive=false;};supabase.from("qscans_site_content").select("title,eyebrow,intro,sections,seo_title,seo_description,seo_keywords,og_image_url").eq("page_slug","home").eq("published",true).maybeSingle().then(({data,error})=>{if(alive)setPublicHomeContent(error?null:(data||null));});return()=>{alive=false;};},[session]);
  useEffect(()=>{let alive=true;if(!supabase){setCmsPages([]);return()=>{alive=false;};}supabase.from("qscans_site_content").select("page_slug,title,eyebrow,intro,sections,published,audience,seo_title,seo_description,seo_keywords,og_image_url").order("title").then(({data,error})=>{if(alive&&!error)setCmsPages(data||[]);});return()=>{alive=false;};},[session]);
  const [legacyRole, setLegacyRole] = useState("Free");
  const [accountPlanResolved, setAccountPlanResolved] = useState(false);
  const [accountHasPaidPlan, setAccountHasPaidPlan] = useState(false);
  const [legacyHistory, setLegacyHistory] = useState({ scans: [], exports: [], payments: [], requests: [] });
  const [legacyUsers, setLegacyUsers] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState("home");
  const [authEmail, setAuthEmail] = useState("");
  const [authFullName, setAuthFullName] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  useEffect(() => {
    if (!supabase) {
      setAuthError("Supabase is not configured. Please contact QScans support.");
      setAuthReady(true);
      return undefined;
    }

    let active = true;
    let authEventVersion = 0;

    // Subscribe first so sign-in/sign-out events cannot be overwritten by the
    // initial storage read. The explicit getSession() also makes session
    // restoration reliable if INITIAL_SESSION is delayed or missed.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      authEventVersion += 1;
      setSession(nextSession ?? null);

      if (event === "INITIAL_SESSION") {
        setAuthReady(true);
        setAuthError("");
        return;
      }
      if (event === "SIGNED_IN") {
        setAuthMode("home");
        setAuthError("");
      }
      if (event === "SIGNED_OUT") {
        setAuthMode("home");
        setAuthPassword("");
        setAuthCode("");
        setAuthError("");
      }
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error("QScans could not restore the Supabase session:", error);
        setAuthError("We could not restore your sign-in session. Please sign in again.");
      } else if (authEventVersion === 0) {
        setSession(data?.session ?? null);
      }
      setAuthReady(true);
    }).catch(error => {
      if (!active) return;
      console.error("QScans session initialization failed:", error);
      setAuthError("We could not initialise your sign-in session. Please try again.");
      setAuthReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!session?.user || !supabase) { setLegacyRole("Free"); setAccountPlanResolved(false); setAccountHasPaidPlan(false); return; }
    let cancelled = false;
    setAccountPlanResolved(false);
    const syncAccount = async () => {
      const email = session.user.email || "";
      const { data: legacy, error: legacyError } = await supabase
        .from("qscans_legacy_users")
        .select("display_name, legacy_role")
        .eq("email", email)
        .maybeSingle();
      if (legacyError) console.warn("Legacy QScans account lookup failed", legacyError);
      const { data: paidRows, error: paidError } = await supabase
        .from("qscans_subscriptions")
        .select("plan_code,status,current_period_end,provider")
        .eq("user_id", session.user.id)
        .in("status", ["active", "trialing"])
        .or("current_period_end.is.null,current_period_end.gt."+new Date().toISOString())
        .order("current_period_end", { ascending: false })
        .limit(20);
      if (paidError) console.warn("QScans billing entitlement lookup failed", paidError);
      const activePlans = paidRows || [];
      const paidPlan = activePlans.find(row => row.plan_code === "all_tools_premium")?.plan_code || activePlans.find(row => row.provider === "admin")?.plan_code || activePlans[0]?.plan_code || "";
      const legacyPlan = isOwner ? "Admin" : (String(legacy?.legacy_role || "Free").toLowerCase() === "admin" ? "Free" : legacy?.legacy_role || "Free");
      const role = isOwner
        ? "Admin"
        : paidPlan === "all_tools_premium" ? "All-Tools Premium"
        : paidPlan === "premium" ? "Premium"
        : paidPlan === "starter" ? "Starter"
        : legacyPlan;
      const displayName = legacy?.display_name || session.user.user_metadata?.full_name || email.split("@")[0] || "QScans user";
      if (!cancelled) { setLegacyRole(role); setAccountHasPaidPlan(activePlans.length > 0); setAccountPlanResolved(!paidError); }
      const { error } = await supabase.from("qscans_profiles").upsert(
        { user_id: session.user.id, display_name: displayName },
        { onConflict: "user_id" }
      );
      if (error) console.error("QScans profile sync failed", error);
    };
    syncAccount();
    return () => { cancelled = true; };
  }, [session]);
  useEffect(() => {
    if (!session?.user || !supabase) return;
    let cancelled = false;
    const loadLegacyHistory = async () => {
      setHistoryLoading(true);
      setHistoryError("");
      const [scans, exports, payments, requests, users] = await Promise.all([
        supabase.from("qscans_legacy_scans").select("id,scan_code,content,scan_type,verdict,domain,risk_notes,source,favorite,notes,scanned_at").order("scanned_at", { ascending: false }).limit(100),
        supabase.from("qscans_legacy_exports").select("id,format,exported_at").order("exported_at", { ascending: false }).limit(100),
        supabase.from("qscans_legacy_payments").select("id,reference,provider,plan,status,amount,currency,payment_created_at").order("payment_created_at", { ascending: false }).limit(100),
        supabase.from("qscans_legacy_service_requests").select("id,request_reference,customer_name,service_category,status,request_notes,requested_at").order("requested_at", { ascending: false }).limit(100),
        supabase.from("qscans_legacy_users").select("softr_user_id,email,display_name,legacy_role,softr_status,softr_created_at,last_seen_at").order("email", { ascending: true })
      ]);
      if (cancelled) return;
      setLegacyHistory({ scans: scans.data || [], exports: exports.data || [], payments: payments.data || [], requests: requests.data || [] });
      setLegacyUsers(users.data || []);
      const errors = [scans, exports, payments, requests, users].filter(x => x.error).map(x => x.error.message);
      if (errors.length) setHistoryError("Some history could not be loaded: " + errors.join(" · "));
      setHistoryLoading(false);
    };
    loadLegacyHistory();
    return () => { cancelled = true; };
  }, [session]);
  const handleAuth = async (event) => {
    event.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    const mode = authMode === "home" ? "signup" : authMode;
    const email = authEmail.trim().toLowerCase();
    setAuthEmail(email);
    try {
      if (!supabase) throw new Error("Account services are temporarily unavailable. Please contact QScans support.");
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
      if (mode === "signup" && authPassword.length < 8) {
        throw new Error("Your password must contain at least 8 characters.");
      }
      const result = mode === "signup"
        ? await supabase.auth.signUp({
            email,
            password: authPassword,
            options: {
              data: { full_name: authFullName.trim() || email.split("@")[0] },
              emailRedirectTo: getAuthRedirectUrl(),
            }
          })
        : mode === "emailCode"
          ? await supabase.auth.verifyOtp({ email, token: authCode.trim(), type: "email" })
          : await supabase.auth.signInWithPassword({ email, password: authPassword });
      if (result.error) throw result.error;
      if (mode === "signup") {
        if (result.data?.user && Array.isArray(result.data.user.identities) && result.data.user.identities.length === 0) {
          throw new Error("An account with this email already exists. Sign in instead or use Forgot password to recover access.");
        }
        if (!result.data?.session) {
          setAuthMode("login");
          setAuthPassword("");
          setAuthError("Your account registration was received. Check your inbox for the confirmation email, then sign in.");
        }
      } else if (mode === "emailCode") {
        setAuthError("Your email sign-in code has been verified.");
      }

      if (result.data?.session) {
        setSession(result.data.session);
        setAuthMode("home");
        setAuthError("");
      }
    } catch (error) {
      const message = String(error?.message || "Authentication failed. Please try again.");
      const normalized = message.toLowerCase();
      setAuthError(
        /invalid login credentials/.test(normalized)
          ? "Email or password is incorrect. Check your details or use Forgot password."
          : /user already registered|already been registered|already exists/.test(normalized)
            ? "An account with this email already exists. Please sign in or reset your password."
            : /email rate limit|rate limit exceeded|too many requests/.test(normalized)
              ? "Too many registration attempts were made. Wait a few minutes before trying again."
              : /signup is disabled|signups not allowed|registration is disabled/.test(normalized)
                ? "New registrations are currently disabled for this account service. Contact QScans support."
                : /password.*(weak|short|characters)/.test(normalized)
                  ? "Choose a stronger password with at least 8 characters."
                  : /redirect.*(not allowed|allow.?list)|not a valid redirect url/.test(normalized)
                    ? "The confirmation link destination is not approved. QScans support must add the QScans website to Supabase Auth redirect settings."
                    : message
      );
    } finally {
      setAuthBusy(false);
    }
  };
  const signInWithGoogle = async () => {
    setAuthError("");
    if (!supabase) { setAuthError("Supabase authentication is not configured."); return; }
    setAuthBusy(true);
    try {
      // Keep the callback on the exact origin where sign-in started so the
      // browser returns to the same origin-scoped persisted session storage.
      const redirectTo = getAuthRedirectUrl();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, queryParams: { prompt: "select_account" } }
      });
      if (error) throw error;
      // A successful OAuth call navigates away; if the browser blocks that
      // navigation, re-enable the button rather than leaving the form locked.
      window.setTimeout(() => setAuthBusy(false), 10000);
    } catch (error) {
      setAuthError(friendlyGoogleAuthError(error));
      setAuthBusy(false);
    }
  };
  const signInWithGitHub = async () => {
    setAuthError("");
    if (!supabase) { setAuthError("Supabase authentication is not configured."); return; }
    setAuthBusy(true);
    try {
      const redirectTo = getAuthRedirectUrl();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: { redirectTo, scopes: "read:user user:email" }
      });
      if (error) throw error;
      window.setTimeout(() => setAuthBusy(false), 10000);
    } catch (error) {
      const message = String(error?.message || error || "GitHub sign-in could not start.");
      setAuthError(/provider.*(disabled|not enabled|unsupported)/i.test(message)
        ? "GitHub sign-in is not enabled in Supabase yet. Enable the GitHub provider and enter its OAuth Client ID and Client Secret in Supabase Authentication → Sign In / Providers."
        : /redirect.*(not allowed|allow.?list)|not a valid redirect url/i.test(message)
          ? "GitHub sign-in was blocked because this QScans address is not on the Supabase Auth redirect allow-list."
          : message);
      setAuthBusy(false);
    }
  };
  const signInWithFacebook = async () => {
    setAuthError("");
    if (!supabase) { setAuthError("Supabase authentication is not configured."); return; }
    setAuthBusy(true);
    try {
      const redirectTo = getAuthRedirectUrl();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "facebook",
        options: {
          redirectTo,
          scopes: "public_profile,email",
          // Ask Facebook to show the permission prompt again when email access
          // was previously declined, so Supabase can receive the email claim.
          queryParams: { auth_type: "rerequest" }
        }
      });
      if (error) throw error;
      window.setTimeout(() => setAuthBusy(false), 10000);
    } catch (error) {
      const message = String(error?.message || error || "Facebook sign-in could not start.");
      setAuthError(/provider.*(disabled|not enabled|unsupported)/i.test(message)
        ? "Facebook sign-in is not enabled in Supabase yet. Enable the Facebook provider and enter the Meta App ID and App Secret in Supabase Authentication → Sign In / Providers."
        : message);
      setAuthBusy(false);
    }
  };
  const signInWithLinkedIn = async () => {
    setAuthError("");
    if (!supabase) { setAuthError("Supabase authentication is not configured."); return; }
    setAuthBusy(true);
    try {
      const redirectTo = getAuthRedirectUrl();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "linkedin_oidc",
        options: { redirectTo, scopes: "openid profile email" }
      });
      if (error) throw error;
      window.setTimeout(() => setAuthBusy(false), 10000);
    } catch (error) {
      const message = String(error?.message || error || "LinkedIn sign-in could not start.");
      setAuthError(/provider.*(disabled|not enabled|unsupported)/i.test(message)
        ? "LinkedIn sign-in is not enabled in Supabase yet. Enable LinkedIn (OIDC) and add your LinkedIn Client ID and Client Secret under Authentication → Sign In / Providers."
        : /redirect.*(not allowed|allow.?list)|not a valid redirect url/i.test(message)
          ? "LinkedIn sign-in was blocked because this QScans address is not on the Supabase Auth redirect allow-list."
          : message);
      setAuthBusy(false);
    }
  };
  const sendPasswordReset = async () => {
    setAuthError("");
    const email = authEmail.trim().toLowerCase();
    if (!email) { setAuthError("Enter your account email address first."); return; }
    if (!supabase) { setAuthError("Supabase authentication is not configured."); return; }
    setAuthBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: getAuthRedirectUrl() });
      if (error) throw error;
      setAuthError("If this email has a QScans account, a password reset link has been sent.");
    } catch (error) {
      setAuthError(error?.message || "We could not send the reset link. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };
  const sendEmailCode = async () => {
    setAuthError("");
    const email = authEmail.trim().toLowerCase();
    if (!email) { setAuthError("Enter your account email address first."); return; }
    if (!supabase) { setAuthError("Supabase authentication is not configured."); return; }
    setAuthBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: getAuthRedirectUrl() }
      });
      if (error) throw error;
      setAuthMode("emailCode");
      setAuthError("A sign-in code has been requested. Check your email.");
    } catch (error) {
      setAuthError(error?.message || "We could not send a sign-in code. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };
  const signOut = async () => {
    if (!supabase) return;
    try {
      // Sign out this browser session only; do not unexpectedly revoke the
      // user's sessions on their other devices.
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      setSession(null);
      setAuthMode("home");
      setAuthPassword("");
      setAuthCode("");
      setAuthError("");
    } catch (error) {
      console.error("QScans sign-out failed:", error);
      setAuthError(error?.message || "Unable to sign out. Please try again.");
    }
  };
  useEffect(()=>{
    if(!session?.access_token){setAccountSuspended(false);return;}
    let alive=true;
    const check=async()=>{
      try{
        const response=await fetch("/api/admin-control?action=account-status",{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});
        if(response.ok){const data=await response.json();if(alive)setAccountSuspended(data.suspended===true);}
      }catch(error){console.warn("QScans account status check unavailable:",error);}
    };
    check();
    const timer=window.setInterval(check,30000);
    return()=>{alive=false;window.clearInterval(timer);};
  },[session?.access_token]);
  const [active, setActiveState] = useState(() => resolvePageFromLocation());
  const featureFlagKey = ({"QR & Barcode Studio":"qr-scanner","Scan a link":"qr-scanner","Barcode Scanner":"barcode-scanner","QR Docs Suite":"qr-docs-suite","Office Suite":"office-suite","Word Studio":"word-studio","PDF Studio":"pdf-studio","Document Studio":"office-suite","Spreadsheet Studio":"spreadsheet-studio","Excel Studio":"spreadsheet-studio","Slide Studio":"slide-studio","PowerPoint Studio":"slide-studio","Creative Studio":"creative-studio","Vecta Studio":"vecta-studio","Document Scanner":"document-scanner","Document Converter":"document-converter","Document Resizer":"document-resizer","Document Reader":"document-reader","Electronic Signature":"electronic-signature","Document Combiner":"document-combiner","Video Downloader":"video-downloader","Social Media Downloader":"social-media-downloader","Passport Photo Creator":"passport-photo","Template Library":"template-library","Sound":"sound-detector","Qheystv":"qheystv","Business Workspaces":"business-workspaces","Business Services":"business-services","Domains & Email":"domain-management","Global Virtual Office":"virtual-office","Virtual Office Marketplace":"virtual-office","Virtual Office Plan":"virtual-office","Communications":"communications","Qiz Financial Banks":"qiz-financial-banks"})[active] || null;
  const isFeatureDisabled = Boolean(featureFlagKey && featureFlags.some(flag=>flag.feature_key===featureFlagKey && flag.enabled===false));

  const [activeCmsContent,setActiveCmsContent] = useState(null);
  useEffect(()=>{const page=activeCmsContent||(active==="Overview"?publicHomeContent:null);const siteName=publicBranding?.site_name||"Qr docx Intelligent Technology";document.title=page?.seo_title||((page?.title||active)==="Overview"?publicBranding?.seo_title||siteName:(page?.title||active)+" | "+siteName);const setMeta=(attr,key,value)=>{if(!value)return;let node=document.querySelector('meta['+attr+'="'+key+'"]');if(!node){node=document.createElement("meta");node.setAttribute(attr,key);document.head.appendChild(node);}node.setAttribute("content",value);};setMeta("name","description",page?.seo_description||publicBranding?.seo_description||page?.intro||"");setMeta("name","keywords",page?.seo_keywords||publicBranding?.seo_keywords||"");setMeta("property","og:title",page?.seo_title||page?.title||siteName);setMeta("property","og:description",page?.seo_description||publicBranding?.seo_description||page?.intro||"");const brandImage=publicBranding?.logo_url||"https://mtwdvuxymeogrpoqcbye.supabase.co/storage/v1/object/public/qscans-site-media/brand/logo-1798386502330-vvdu9m.jpg";setMeta("property","og:image",brandImage);setMeta("name","twitter:image",brandImage);setMeta("property","og:image:alt","Qr docx Intelligent Technology logo");},[activeCmsContent,publicHomeContent,active,publicBranding]);
  const [pageAccessRules,setPageAccessRules] = useState({});
  const [publicCodeBlocks,setPublicCodeBlocks] = useState([]);
  useEffect(()=>{if(!supabase){setPublicCodeBlocks([]);return;}let alive=true;supabase.from("qscans_custom_code").select("id,name,language,source_code,placement,page_slug").eq("enabled",true).in("page_slug",["*",pageSlug(active)]).then(({data,error})=>{if(alive)setPublicCodeBlocks(error?[]:(data||[]));});return()=>{alive=false;};},[active]);
  useEffect(()=>{if(!supabase)return;let alive=true;supabase.from("qscans_page_access_rules").select("page_slug,audience").then(({data,error})=>{if(alive&&!error){const rules={};(data||[]).forEach(row=>rules[row.page_slug]=row.audience);setPageAccessRules(rules);}});return()=>{alive=false;};},[session]);
  useEffect(()=>{let alive=true;setActiveCmsContent(null);if(!supabase)return()=>{alive=false;};const slug=pageSlug(active);supabase.from("qscans_site_content").select("title,eyebrow,intro,sections,seo_title,seo_description,seo_keywords,og_image_url").eq("page_slug",slug).maybeSingle().then(({data,error})=>{if(alive)setActiveCmsContent(error?null:(data||null));});return()=>{alive=false;};},[active,session]);
  const ownerOnlyPages = new Set(["Admin & Security", "Admin Dashboard", "Content Management", "Settings", "Qiz Financial Banks"]);
  useEffect(() => {
    if (authReady && !isOwner && ownerOnlyPages.has(active)) {
      setActiveState("Overview");
      const params = new URLSearchParams(window.location.search);
      params.delete("info");
      params.delete("billing");
      window.history.replaceState({ qscansPage: "Overview" }, "", "/home" + (params.toString() ? "?" + params.toString() : ""));
    }
  }, [active, isOwner, authReady]);
  const setActive = (nextPage) => {
    const customPage = cmsPages.find(row => row.page_slug === pageSlug(nextPage));
    const requestedPage = routePageNames.includes(nextPage) ? nextPage : (customPage?.title || null);
    if (!requestedPage) return;
    const page = ownerOnlyPages.has(requestedPage) && !isOwner ? "Overview" : requestedPage;
    setActiveState(page);
    const nextPath = "/" + pageSlug(page);
    const params = new URLSearchParams(window.location.search);
    params.delete("info");
    if (page !== "Plans & Billing") params.delete("billing");
    const query = params.toString();
    const nextUrl = nextPath + (query ? "?" + query : "") + window.location.hash;
    if (window.location.pathname !== nextPath || window.location.search !== (query ? "?" + query : "")) {
      window.history.pushState({ qscansPage: page }, "", nextUrl);
    }
  };
  useEffect(() => {
    const syncFromAddress = () => setActiveState(resolvePageFromLocation());
    window.addEventListener("popstate", syncFromAddress);
    const billing = new URLSearchParams(window.location.search).get("billing");
    if (["success", "cancelled", "returned"].includes(billing)) {
      setActiveState("Plans & Billing");
      window.history.replaceState({ qscansPage: "Plans & Billing" }, "", "/plans-and-billing" + window.location.search);
    } else if (window.location.pathname === "/") {
      window.history.replaceState({ qscansPage: "Overview" }, "", "/home" + window.location.search);
    }
    return () => window.removeEventListener("popstate", syncFromAddress);
  }, []);
  useEffect(() => { if (!session?.user || !supabase || active !== "Plans & Billing") return; let alive = true; let timer = null; let stop = null; const refreshPlan = async () => { const { data, error } = await supabase.from("qscans_subscriptions").select("plan_code,status,provider,current_period_end").eq("user_id", session.user.id).in("status", ["active", "trialing"]).or("current_period_end.is.null,current_period_end.gt."+new Date().toISOString()).order("current_period_end", { ascending: false }).limit(20); if (!alive || error || !data?.[0]) return; const plan = data.find(row => row.plan_code === "all_tools_premium")?.plan_code || data.find(row => row.provider === "admin")?.plan_code || data[0].plan_code; setLegacyRole(current => current.toLowerCase() === "admin" ? current : plan === "all_tools_premium" ? "All-Tools Premium" : plan === "premium" ? "Premium" : plan === "starter" ? "Starter" : plan === "virtual_office" ? "Virtual Office" : current); }; refreshPlan(); if (new URLSearchParams(window.location.search).get("billing") === "success") { timer = window.setInterval(refreshPlan, 2500); stop = window.setTimeout(() => window.clearInterval(timer), 30000); } return () => { alive = false; if (timer) window.clearInterval(timer); if (stop) window.clearTimeout(stop); }; }, [session, active]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [mode, setMode] = useState("qr");
  const [value, setValue] = useState("https://www.qscans.top");
  const [label, setLabel] = useState("QScans — Intelligent Scanner");
  const [qr, setQr] = useState("");
  const [barcode, setBarcode] = useState("");
  const [notice, setNotice] = useState("Create a QR code or barcode from a link, text or identifier.");
  const [fileName, setFileName] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [templateSearchQuery, setTemplateSearchQuery] = useState("");
  const [editorText, setEditorText] = useState("");
  const downloadEditorText = () => {
    const blob = new Blob([editorText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const quota = consumeFreeAction(!hasPaidAccess,session?.user?.id||"visitor");
    if (!quota.allowed) { setNotice(freeLimitMessage()); return; }
    const a = document.createElement("a");
    a.href = url;
    a.download = "qscans-document.txt";
    a.click();
    URL.revokeObjectURL(url);
  };
  const saveCode = async (symbology) => {
    if (!session?.user || !supabase) return;
    const { error } = await supabase.from("qscans_qr_codes").insert({ user_id: session.user.id, name: label, content_type: "text", content: value, symbology });
    if (error) setNotice("Code created, but could not save to your QScans account: " + error.message);
    else setNotice("Code created and saved securely to your QScans account.");
  };
  const sections = [
    {name:"Workspace",items:[["Overview",LayoutDashboard],["Qheystv",Film],["Business Workspaces",Building2],["Template Library",Sparkles],["Account History",FileText],["QR & Barcode Studio",QrCode],["Scan a link",ScanLine],["Document Scanner",ScanLine],["Scan History",FileText],["Documents",FileText],["QR Docs Suite",FileText],["Office Suite",FileText],["Word Studio",FileText],["PDF Studio",FileText],["Document Studio",FileText],["Spreadsheet Studio",FileText],["Excel Studio",FileText],["Slide Studio",FileText],["PowerPoint Studio",FileText],["Creative Studio",Sparkles],["Vecta Studio",Sparkles],["Passport Photo Creator",ImageIcon],["Document Converter",FileText],["Document Resizer",FileText],["File Extractor",FileText],["Electronic Signature",FileText],["Document Combiner",FileText],["Document Sharing",FileText],["Document Unlocker",FileText],["Document Reader",FileText],["Sound",ScanLine],["Video Downloader",Download],["Social Media Downloader",ImageIcon],["Sound",Volume2]]},
    {name:"Business",items:[["Business Services",LayoutDashboard],["Service Requests",FileText],["Domains & Email",Link2],["Communications",PhoneCall],["Virtual Numbers",Mail],["Global Virtual Office",LayoutDashboard],["Virtual Office Plan",Crown],["Virtual Office Marketplace",LayoutDashboard],["Submit Office Documents",FileText],["Plans & Billing",Crown],["TikTok Ads",ArrowUpRight],["Public Compliance Centre",ShieldCheck]]},
    {name:"Information",items:[["Compliance",ShieldCheck],["About Us",FileText],["FAQ",FileText],["Terms of Service",FileText],["Refund Policy",FileText],["Privacy Policy",ShieldCheck],["Copyright & Trademark",ShieldCheck],["YouTube & Global Compliance",ShieldCheck],["Data Subject Rights",ShieldCheck],["Data Deletions",ShieldCheck],["Contact Us",Mail],["QR Docs Suite",FileText],["Install App",Download],["Qizmoney",Crown]]},
    {name:"Management",items:[["Qiz Financial Banks",Building2],["Admin Dashboard",ShieldCheck],["Content Management",FileText],["Settings",Settings]]}
  ];
  const visibleCmsPages = cmsPages.filter(row=>row.page_slug!=="home"&&(isOwner||row.published));
  if(visibleCmsPages.length) sections.push({name:"Website Pages",items:visibleCmsPages.map(row=>[row.title,FileText])});
  const hasPaidAccess = isOwner || accountHasPaidPlan || legacyRole.toLowerCase() === "admin";
  // Ads stay enabled for visitors and accounts without a verified paid subscription.
  // A billing lookup error must not silently turn off Free-plan advertisements.
  const showFreeAds = !isOwner && !accountHasPaidPlan && legacyRole.toLowerCase() !== "admin";
  const currentPageAudience=pageAccessRules[pageSlug(active)]||"everyone";
  const pageAccessDenied=!isOwner && (currentPageAudience==="owner" || (currentPageAudience==="visitors" && !!session) || (currentPageAudience==="logged_in" && !session) || (currentPageAudience==="free" && (!session || hasPaidAccess)) || (currentPageAudience==="premium" && (!session || !hasPaidAccess)));
  const canSeePage=name=>{const audience=pageAccessRules[pageSlug(name)]||"everyone";return isOwner || audience==="everyone" || (audience==="visitors"&&!session) || (audience==="logged_in"&&!!session) || (audience==="free"&&!!session&&!hasPaidAccess) || (audience==="premium"&&!!session&&hasPaidAccess);};
  const searchMatches = searchTerm.trim() ? (() => {
    const q=searchTerm.trim().toLowerCase();
    const pages=sections.flatMap(group=>group.items.map(([name,Icon])=>({name,Icon,group:group.name}))).filter(item=>item.name.toLowerCase().includes(q) && (item.name !== "Admin & Security" && item.name !== "Content Management" || isOwner));
    const matches=templateIndex.filter(item=>[item.name,item.category,item.description].join(" ").toLowerCase().includes(q)).slice(0,6).map(item=>({name:item.name,Icon:Sparkles,group:"Template · "+item.category,template:item,templateQuery:q}));
    return [...matches,...pages].slice(0,8);
  })() : [];
  const makeQr = async () => {
    try { setQr(await QRCode.toDataURL(value || " ", {width:420, margin:2, errorCorrectionLevel:"H", color:{dark:"#101a35",light:"#ffffff"}})); setBarcode(""); setNotice("QR code created. Download it as a PNG."); await saveCode("QR_CODE"); }
    catch { setNotice("Could not create the QR code. Check the input."); }
  };
  const makeBarcode = async () => {
    try {
      const encodedContent = value || "QSCANS";
      const barcodeCanvas = document.createElement("canvas");
      JsBarcode(barcodeCanvas, encodedContent, {
        format: "CODE128",
        displayValue: false,
        lineColor: "#101a35",
        background: "#ffffff",
        width: 2,
        height: 100,
        margin: 16
      });
      // Encode the complete input in the bars, but print only a generated
      // numeric reference beneath the barcode.
      const referenceNumber = String(Date.now()).slice(-10) + String(Math.floor(Math.random() * 1000)).padStart(3, "0");
      const outputCanvas = document.createElement("canvas");
      outputCanvas.width = barcodeCanvas.width;
      outputCanvas.height = barcodeCanvas.height + 34;
      const context = outputCanvas.getContext("2d");
      if (!context) throw new Error("Could not prepare barcode image.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, outputCanvas.width, outputCanvas.height);
      context.drawImage(barcodeCanvas, 0, 0);
      context.fillStyle = "#26364b";
      context.font = "14px Arial, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(referenceNumber, outputCanvas.width / 2, barcodeCanvas.height + 18);
      setBarcode(outputCanvas.toDataURL("image/png"));
      setQr("");
      setNotice("Barcode created. It encodes your full content; only a numeric reference appears underneath. Scan it to read the original content.");
      await saveCode("CODE128");
    } catch (error) {
      console.error("QScans barcode generation failed:", error);
      setNotice("Barcode input is not valid for CODE128. Check the content and try again.");
    }
  };
  const download = () => { const src=mode==="qr"?qr:barcode; if(!src){setNotice("Create your code first.");return;} const quota=consumeFreeAction(!hasPaidAccess);if(!quota.allowed){setNotice(freeLimitMessage());return;}const a=document.createElement("a");a.href=src;a.download=mode==="qr"?"qscans-qr.png":"qscans-barcode.png";a.click(); };
  const onFile = (e) => { const f=e.target.files?.[0]; if(f){setFileName(f.name);setNotice("Selected "+f.name+". File-to-code conversion and document uploads require the connected backend.");} };
  if (((!session && authMode === "home") || (isOwner && new URLSearchParams(window.location.search).get("edit-homepage") === "1")) && active === "Overview") return <div className="qscans-site">
    <div className="qs-top"><div className="qs-brand"><img className="qs-header-brand-logo" src={publicBranding?.logo_url||"https://mtwdvuxymeogrpoqcbye.supabase.co/storage/v1/object/public/qscans-site-media/brand/logo-1798386502330-vvdu9m.jpg"} alt="Qr docx Intelligent Technology logo"/><span className="qs-brand-copy"><b>{publicBranding?.site_name||"Qr docx Intelligent Technology"}</b><small>{publicBranding?.tagline||"official workspaces Intelligent Technology."}</small></span></div><nav>{["About Us","Qheystv","YouTube & Global Compliance","Compliance","Copyright & Trademarks","Contact Us","Data Subject Rights","Data Deletions","Download App","Qiz Money","FAQ","Refund policy"].map(x=>{const page=x==="Copyright & Trademarks"?"Copyright & Trademark":x==="Refund policy"?"Refund Policy":x;return <a href={"/?info="+encodeURIComponent(page)} key={x} onClick={event=>{event.preventDefault();setActive(page);window.scrollTo({top:0,behavior:"smooth"});}}>{x}</a>;})}<ShareMenu title="Qr docx Intelligent Technology" text="Explore our official intelligent workspaces." compact/><button onClick={()=>setAuthMode("login")}>Log in</button><button className="qs-sign" onClick={()=>setAuthMode("signup")}>Sign up »</button></nav></div>
    <div className="public-ad-strip" aria-label="Sponsored advertisements"><AdSlot format="banner" className="public-ad-tile public-ad-tile-one"/><AdSlot format="banner" className="public-ad-tile public-ad-tile-two"/><AdSlot format="banner" className="public-ad-tile public-ad-tile-three"/></div>
    <section className="qs-hero"><div className="qs-hero-inner"><div className="qs-kicker">✦ One intelligent digital workspace</div><h1>{publicHomeContent?.title || <>Scan smarter.<br/>Create faster. <em>Work<br/>professionally.</em></>}</h1><p>{publicHomeContent?.intro || "Qr docx Intelligent Technology brings QR and barcode creation, scanning and document services into one official workspace. Visitors and Free accounts can use free pages and services; paid workspaces unlock after subscription verification."}</p><div className="qs-actions"><button onClick={()=>setAuthMode("signup")}>Create free account →</button><a href="#services">Explore services</a></div><div className="qs-points"><span>◉ Free tools available</span><span>◉ QR safety checks</span><span>◉ Connected services</span></div></div><div className="qs-hero-photo"><img src={publicBranding?.home_image_url||"https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1000"}/><div className="qs-photo-note"><b>Your digital tools, together</b><span>Explore services, manage your work and find the right tools from one home.</span></div></div></section>
    {publicHomeContent?.sections?.length>0&&<section className="qscans-published-sections">{publicHomeContent.sections.map((section,index)=><CmsSection key={section?.id||index} section={section} index={index}/>) }</section>}
    <section className="qs-feature qs-feature-reverse" id="qheystv-home-promo"><div><div className="qs-section-kicker">NOW ON QSCANS · QHEYSTV</div><h2>Your entertainment destination.<br/><em>Watch what moves you.</em></h2><p>Discover Nollywood and Bollywood films, series, TV shows, documentaries, action movies, live events, sports, WWE, boxing and other available entertainment in the dedicated Qheystv space. Browse the catalogue and watch supported streams directly in the Qheystv player.</p><ul><li>Entertainment categories organised in one place.</li><li>A dedicated, large-screen viewing experience.</li><li>Playback subject to content-provider permissions and licensed source availability.</li></ul><button onClick={()=>{if(!session){setAuthMode("signup");return;}setActive("Qheystv");window.scrollTo({top:0,behavior:"smooth"});}}>Explore Qheystv →</button></div><img src="https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1000" alt="Cinema screen representing the Qheystv entertainment experience" loading="lazy"/></section>
    <section className="qs-feature qheystv-home-promo" style={{background:"linear-gradient(120deg,#11152b,#24124a)",color:"#fff",borderRadius:22,margin:"28px auto",padding:"clamp(22px,4vw,42px)",display:"flex",gap:28,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"}}><div style={{maxWidth:680}}><div className="qs-section-kicker">NOW ON QSCANS · QHEYSTV</div><h2 style={{color:"#fff"}}>Your entertainment destination is here.</h2><p style={{color:"#e5e7eb"}}>Discover Nollywood and Bollywood films, series, TV shows, documentaries, action movies, music, live sports, WWE and boxing in the Qheystv entertainment space. Browse the catalogue and watch supported, authorised videos in the on-page player.</p><button className="qs-sign" onClick={()=>{setActive("Qheystv");window.scrollTo({top:0,behavior:"smooth"});}}>Explore Qheystv →</button></div><div style={{fontSize:64,lineHeight:1}} aria-hidden="true">▶</div></section>
    <section className="qs-services" id="services"><div className="qs-section-kicker">EXPLORE THE PLATFORM</div><div className="qs-section-head"><div><h2>Everything you need, organised in one app</h2><p>Discover the tools and services available inside QR Code Intelligent Scanner. Select a service to open its dedicated area and explore its features.</p></div><a href="#plans">Explore Premium ↗</a></div><div className="qs-card-grid">
    {[["QR Code Scanner & Safety","Scan QR codes and barcodes, check links, identify image or check a link before opening. Review clear safety signals and keep a personal scan history.","https://images.unsplash.com/photo-1595079676339-1534801ad6cf?w=700","Scan a link"],["Qheystv Entertainment","Explore Nollywood, Bollywood, movies, series, TV shows, documentaries, action, WWE, boxing, music and live sports in one entertainment destination. Playback availability depends on authorised source and supported embedding.","https://images.unsplash.com/photo-1489599849927-2ee91cada8f4?w=700","Qheystv"],["QR Designs & Creation","Create professional QR experiences for websites, marketing, events and everyday sharing. Explore design options and manage your creations in one place.","https://images.unsplash.com/photo-1558655146-d09347e92766?w=700","QR & Barcode Studio"],["Documents & PDF Tools","A strong document workspace: organise files, work with PDFs, prepare documents and keep important work accessible in your account.","https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=700","Documents"],["Office Suite","A connected workspace for office documents, spreadsheets and presentations. Keep everyday productivity tools together instead of switching between locations.","https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=700","Office Suite"],["Passport Photo Creator","Prepare professional passport-style photos with editable photo dimensions, backgrounds and export options. Review available requirements before exporting.","https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=700","Passport Photo Creator"],["Electronic Signature","Prepare documents for electronic signing and organise the way you receive signatures for your business paperwork.","https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=700","Electronic Signature"],["Sound","Identify songs playing nearby or in supported audio and video files using QheysTV song identification.","https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=700","Sound"],["Global Virtual Office","Explore virtual office services, provider options and business support services through the integrated marketplace.","https://images.unsplash.com/photo-1497366216548-37526070297c?w=700","Global Virtual Office"],["Domains & Business Email","Explore domain and business email services to help establish a more professional digital presence.","https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=700","Domains & Business Email"],["Video Downloader","Download supported direct media files when the source permits access and you have the rights to save them.","https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?w=700","Video Downloader"],["Document Converter","Convert supported document formats using the free document workspace.","https://images.unsplash.com/photo-1455390582262-044cdead277a?w=700","Document Converter"],["Document Reader","Open and read supported documents in your browser.","https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=700","Document Reader"],["Document Combiner","Combine supported document files into one organised output.","https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=700","Document Combiner"],["Document Resizer","Resize supported documents and adjust page dimensions.","https://images.unsplash.com/photo-1455390582262-044cdead277a?w=700","Document Resizer"],["Word Studio","Create and edit Word-compatible documents in your workspace.","https://images.unsplash.com/photo-1455390582262-044cdead277a?w=700","Word Studio"],["Sound","Identify songs, music and recognisable audio playing nearby or in video soundtracks, Shazam-style.","https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=700","Sound"],["Social Media Downloader","Save direct public media files when the source permits access and you have permission.","https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=700","Social Media Downloader"]].map(([title,desc,img,tool],i)=><article className="qs-service-card" key={title}><div className="qs-card-image"><img src={img}/>{i===0&&<small>FREE TOOLS</small>}{i===1&&<small>DESIGN STUDIO</small>}{i===2&&<small>DOCUMENT WORKSPACE</small>}</div><div className="qs-card-body"><b>◈ &nbsp;{title}</b><p>{desc}</p><button onClick={()=>{if(!session && freeAccessPages.has(tool) && !visitorFreePages.has(tool)){setAuthMode("signup");return;}setActive(tool);}}>Explore service ↗</button></div></article>)}</div></section>
    <AdSlot format="rectangle" className="public-ad-inline"/>
    <AdSlot format="zone" className="public-ad-zone"/>
    <AdSlot format="mobile" className="public-ad-mobile-secondary"/>
    
    <ExternalVisitorAds className="public-center-external-ad"/>
    <section className="qs-feature" id="safety"><div><div className="qs-section-kicker">SCAN WITH CONFIDENCE</div><h2>Know what is behind a QR<br/>code before you open it</h2><p>A QR code can take you to a website, payment page or online form. Check the destination first, review warning signs and make an informed decision before continuing.</p><button onClick={()=>setAuthMode("signup")}>Start scanning →</button></div><img src="https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=900"/></section>
    <section className="qs-feature qs-feature-reverse" id="about"><div><div className="qs-section-kicker">MORE THAN A SCANNER</div><h2>A practical workspace for<br/>everyday digital tasks</h2><p>Move from planning to creating, from documents to productivity, and from personal tools to business services. The platform brings its services together within a consistent experience, so you can find the right tool without leaving the app.</p><ul><li>Document productivity: documents, PDF and office related tools for your day-to-day work.</li><li>Creative tools: image, QR design and business services for practical personal and business needs.</li><li>Business solutions: discover virtual office, domain, email and related services.</li></ul></div><img src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=900"/></section>
    <section className="qs-plans" id="plans"><div><div className="qs-section-kicker">CHOOSE HOW YOU WORK</div><h2>Start free. Upgrade when you<br/>need more.</h2><p>Use the free tools available in the app and explore the platform at your own pace. When you need a Premium service, review the available subscription or one-time pricing and upgrade to unlock the relevant features.</p></div><article className="qs-free-plan"><small>INDIVIDUALS & EVALUATION · FREE</small><h3>Free</h3><div className="qs-free-price">$0 <span>forever</span></div><ul><li>Core QR and barcode tools</li><li>5 scans or downloads per day</li><li>Ad-supported access</li><li>Basic document tools</li><li>Personal workspace</li><li>Video Downloader</li><li>Document Converter</li><li>Electronic Signature</li><li>Document Reader</li><li>Sound</li><li>Social Media Downloader</li><li>Combine Documents</li><li>Document Resizer</li><li>Word Studio</li></ul><p>Daily limits apply; advertisements may appear on eligible free pages.</p><button onClick={()=>setAuthMode("signup")}>Start free →</button><button className="secondary-btn" onClick={()=>setActive("Plans & Billing")}>View all plans & live prices</button></article><article><small>PREMIUM · FULL ACCESS</small><h3>Do more</h3><p>Unlock eligible premium document, photo and productivity services with subscription options and tools.</p><button className="light" onClick={()=>setActive("Plans & Billing")}>View all plans & live prices →</button></article></section>
    <section className="qs-warning" id="compliance"><div><div className="qs-section-kicker">QR SAFETY AWARENESS</div><h2>Five warning signs, checked<br/>every time</h2><p>A code can hide harmful links and tell-tale red flags. Review the link before it is opened and watch for common warning signs before you continue.</p></div><ul><li><b>Lookalike domains</b><span>Addresses that imitate a familiar site with swapped or extra letters.</span></li><li><b>URL shorteners</b><span>Short links that hide where they really lead.</span></li><li><b>Raw IP addresses</b><span>Numbers instead of a trustworthy name or website.</span></li><li><b>Plain HTTP</b><span>Pages that do not encrypt anything you see.</span></li><li><b>Risky redirects</b><span>Chains of redirects that can conceal an unfamiliar destination.</span></li></ul></section>
    <section className="qs-benefits"><article><b>♧ &nbsp;Work, your way, organised</b><p>Move to your scan history and the service areas you use most in one connected account.</p></article><article><b>◎ &nbsp;Make informed choices</b><p>Explore QR destinations and service information before taking action.</p></article><article><b>✧ &nbsp;A growing toolkit</b><p>Explore tools for scanning, documents, creativity, productivity and business needs.</p></article></section>
    <section className="qs-platform-suite" id="platform-suite"><div className="qs-section-kicker">THE QSCANS SAAS PLATFORM</div><div className="qs-section-head"><div><h2>One workspace. A complete set of digital services.</h2><p>From individual tasks to business operations, QScans brings creation, document productivity, security and collaboration into a single account.</p></div><span className="qs-suite-label">BUILT TO SCALE</span></div><div className="qs-suite-grid">
      <article><span>01</span><b>QR intelligence & campaigns</b><p>Generate QR codes and barcodes, organise campaigns, prepare branded destinations and review scan activity.</p></article>
      <article><span>02</span><b>Document operations</b><p>Manage private files, prepare documents, work with office formats and organise signing workflows.</p></article>
      <article><span>03</span><b>Creative production</b><p>Build visual assets, prepare vector-style artwork, create passport-photo exports and maintain brand consistency.</p></article>
      <article><span>04</span><b>Security & trust</b><p>Review suspicious destinations, understand URL warning signals and keep a traceable record of scan activity.</p></article>
      <article><span>05</span><b>Sound & media tools</b><p>Use audio-level tools and supported native music recognition workflows alongside media utilities.</p></article>
      <article><span>06</span><b>Business workspaces</b><p>Organise teams, projects, service enquiries and business resources under a structured workspace.</p></article>
      <article><span>07</span><b>Plans, billing & payments</b><p>Review available plans and manage eligible paid features through supported checkout and billing services.</p></article>
      <article><span>08</span><b>Developer & API ecosystem</b><p>Plan integrations around documented APIs, secure credentials, usage controls and operational reporting.</p></article>
    </div><div className="qs-suite-foot"><div><b>Designed for individuals, teams and growing organisations</b><p>Role-aware workspaces, account-level file areas and clear service boundaries help keep work organised as usage grows.</p></div><button onClick={()=>setAuthMode("signup")}>Explore the workspace →</button></div></section>
    <AdSlot format="medium" className="public-ad-medium"/>
    <AdSlot format="skyscraper" className="public-ad-skyscraper"/>
    <section className="qs-enterprise"><div><div className="qs-section-kicker">FOR PROFESSIONAL TEAMS</div><h2>More than a collection of tools.</h2><p>QScans is structured as a software workspace: a central place to access tools, manage work, review account activity and discover services. Build a repeatable workflow instead of treating each feature as a separate one-off utility.</p><ul><li>Central workspace navigation and service discovery</li><li>Team and project organisation for business work</li><li>Account history and document management areas</li><li>Clear plan information and customer support routes</li></ul></div><div className="qs-enterprise-panel"><b>QScans workspace</b><div><span>Workspace</span><strong>Personal & business</strong></div><div><span>Productivity</span><strong>Documents · Office · Creative</strong></div><div><span>Intelligence</span><strong>QR · Barcode · Sound · Safety</strong></div><div><span>Operations</span><strong>Teams · Projects · Billing</strong></div><small>Feature availability depends on the connected service, plan and supported device.</small></div></section>
    <AdSlot format="mobile" className="public-ad-mobile"/>
    <section className="qs-cta" id="faq"><h2>Bring your digital work together</h2><p>Create your free account to explore the platform, start using available tools and discover the services designed to support your personal and business productivity.</p><button onClick={()=>setAuthMode("signup")}>Create free account →</button><div className="qs-social">Enjoyed that? Follow us <span>f &nbsp; Follow on Facebook</span><span>◎ &nbsp; Follow on X</span><span>◎ &nbsp; Follow on Instagram</span></div></section>
    <section className="qs-api-ecosystem" aria-label="Technology integrations" style={{margin:"36px auto",maxWidth:1180,padding:"30px 22px",border:"1px solid #dbe3ef",borderRadius:20,background:"#f8fafc",color:"#17243b",textAlign:"center"}}>
      <div className="qs-section-kicker">YOUTUBE API INTEGRATION · TECHNOLOGY ECOSYSTEM</div>
      <h2 style={{fontSize:"clamp(22px,3vw,30px)",margin:"8px 0"}}>Technology powering QScans & QHeystv</h2>
      <p style={{maxWidth:760,margin:"0 auto 22px",lineHeight:1.7,color:"#526176"}}>We use YouTube API Services for video discovery and public video metadata, alongside the connected platforms and service providers shown below. These are technology integrations, not claims of sponsorship, endorsement or an official commercial partnership.</p>
      <div style={{display:"flex",flexWrap:"wrap",justifyContent:"center",alignItems:"center",gap:12}}>
        {[{name:"YouTube",logo:"https://cdn.simpleicons.org/youtube/FF0033"},{name:"ChatGPT",logo:"https://cdn.simpleicons.org/openai/000000"},{name:"TikTok",logo:"https://cdn.simpleicons.org/tiktok/000000"},{name:"Vercel",logo:"https://cdn.simpleicons.org/vercel/000000"},{name:"GitHub",logo:"https://cdn.simpleicons.org/github/181717"},{name:"Meta",logo:"https://cdn.simpleicons.org/meta/0866FF"},{name:"LinkedIn",logo:"https://cdn.simpleicons.org/linkedin/0A66C2"},{name:"Google",logo:"https://cdn.simpleicons.org/google/4285F4"},{name:"Cloudflare",logo:"https://cdn.simpleicons.org/cloudflare/F38020"},{name:"Supabase",logo:"https://cdn.simpleicons.org/supabase/3FCF8E"},{name:"Stripe",logo:"https://cdn.simpleicons.org/stripe/635BFF"},{name:"AudD",logo:"https://www.google.com/s2/favicons?domain=audd.io&sz=64"},{name:"Lenco",logo:"https://www.google.com/s2/favicons?domain=lenco.co&sz=64"},{name:"PawaPay",logo:"https://www.google.com/s2/favicons?domain=pawapay.io&sz=64"}].map(brand=><div key={brand.name} style={{display:"flex",alignItems:"center",gap:11,minWidth:148,padding:"13px 16px",border:"1px solid #cbd5e1",borderRadius:13,background:"#fff",boxShadow:"0 2px 8px rgba(15,23,42,.06)"}}><span style={{width:44,height:44,flex:"0 0 44px",display:"grid",placeItems:"center",background:"#fff",border:"1px solid #e2e8f0",borderRadius:10}}><img src={brand.logo} alt={brand.name+" official brand logo"} loading="lazy" style={{width:36,height:36,objectFit:"contain"}} onError={e=>{e.currentTarget.style.display="none";const f=e.currentTarget.nextElementSibling;if(f)f.style.display="grid";}}/><span aria-hidden="true" style={{display:"none",width:34,height:34,placeItems:"center",borderRadius:7,background:brand.name==="LinkedIn"?"#0A66C2":"#334155",color:"#fff",fontWeight:800,fontSize:brand.name==="LinkedIn"?20:14}}>{brand.name==="LinkedIn"?"in":brand.name.slice(0,1)}</span></span><b style={{fontSize:14,color:"#17243b"}}>{brand.name}</b></div>)}
      </div>
      <button type="button" onClick={()=>{setActive("YouTube & Global Compliance");window.scrollTo({top:0,behavior:"smooth"});}} style={{marginTop:22,border:0,borderRadius:10,padding:"12px 18px",background:"#173b67",color:"#fff",fontWeight:700,cursor:"pointer"}}>YouTube API integration & global compliance <ArrowUpRight size={15}/></button>
      <small style={{display:"block",marginTop:14,color:"#64748b",fontSize:11}}>All brand names and logos belong to their respective owners. Their appearance identifies integrations and does not imply endorsement.</small>
    </section>
    <footer className="qs-footer" id="footer"><div className="qs-payments"><strong className="qs-payments-title">PAYMENT METHODS SUPPORTED</strong><div className="qs-payment-logos" aria-label="Supported payment providers"><span className="qs-payment-item"><img src="https://cdn.simpleicons.org/stripe/635BFF" alt="Stripe"/><b>Stripe</b></span><span className="qs-payment-item"><img src="https://cdn.simpleicons.org/visa/1A1F71" alt="Visa"/><b>Visa</b></span><span className="qs-payment-item"><img src="https://cdn.simpleicons.org/mastercard/EB001B" alt="Mastercard"/><b>Mastercard</b></span><span className="qs-payment-item qs-payment-wordmark qs-lenco" aria-label="Lenco Mobile Money"><b className="qs-lenco-mark"><i>l</i>enco</b><small>Mobile Money</small></span><span className="qs-payment-item qs-payment-wordmark qs-pawapay" aria-label="PawaPay Mobile Money"><b>pawa<span>pay</span></b><small>Mobile Money</small></span></div></div><div className="qs-footer-links"><nav className="qs-public-footer-nav" aria-label="QScans information pages">{["About Us","Qheystv","Terms of Service","Privacy Policy","Data Subject Rights","Data Deletions","FAQ","YouTube & Global Compliance","Compliance","Copyright & Trademark","Refund Policy","Contact Us"].map((page)=><a className="qs-footer-link" href={"/?info="+encodeURIComponent(page)} key={page} onClick={event=>{event.preventDefault();setActive(page);window.scrollTo({top:0,behavior:"smooth"});}}>{page}<span aria-hidden="true">↗</span></a>)}</nav><span>© 2026 Qr docx Intelligent Technology</span></div></footer>
    {isOwner && session?.user && <NativeVisualEditor supabase={supabase} user={session.user} page="home" isOwner={isOwner} onManagePages={()=>setActive("Content Management")}/>}
  </div>;
  if (!isOwner && maintenanceStatus.loading) return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#f4f7fb",color:"#17243b",fontFamily:"system-ui,sans-serif"}}><section style={{maxWidth:480,padding:28,borderRadius:18,background:"#fff",border:"1px solid #dce4ef"}}><b>QSCANS WORKSPACE</b><h1>Checking service availability…</h1><p>One moment while QScans checks its current service status.</p></section></main>;
  if (!isOwner && maintenanceStatus.enabled) return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"linear-gradient(145deg,#101a35,#1d3760)",color:"#fff",fontFamily:"system-ui,sans-serif"}}><section style={{width:"min(100%,620px)",padding:32,borderRadius:20,background:"#fff",color:"#17243b",boxShadow:"0 24px 80px rgba(0,0,0,.28)"}}><div style={{fontSize:13,fontWeight:800,letterSpacing:".14em",color:"#315b91"}}>QR DOCX INTELLIGENT TECHNOLOGY</div><h1 style={{fontSize:30,margin:"14px 0 8px"}}>We’ll be back shortly</h1><p style={{lineHeight:1.7,color:"#53627a"}}>QScans is temporarily undergoing scheduled maintenance. Your account and documents remain safe. Please return in a little while.</p><button type="button" onClick={()=>window.location.reload()} style={{border:0,borderRadius:10,padding:"12px 18px",background:"#173b67",color:"#fff",fontWeight:700,cursor:"pointer"}}>Check again</button></section></main>;
  if (accountSuspended && !isOwner) return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#f4f7fb",color:"#17243b",fontFamily:"system-ui,sans-serif"}}><section style={{maxWidth:520,padding:28,borderRadius:18,background:"#fff",border:"1px solid #dce4ef"}}><h1>Account access suspended</h1><p>Your QScans account has been suspended by the platform owner. Contact support if you believe this is a mistake.</p><button type="button" onClick={signOut} style={{border:0,borderRadius:10,padding:"12px 18px",background:"#173b67",color:"#fff",fontWeight:700,cursor:"pointer"}}>Sign out</button></section></main>;
  if (!session && authMode === "home" && publicInfoPages.has(active)) return <div className="public-info-shell"><div className="public-info-toolbar"><button type="button" onClick={()=>setActive("Overview")}>← Back to QScans homepage</button><button type="button" onClick={()=>setAuthMode("login")}>Log in</button></div><ExternalVisitorAds className="public-info-header-external-ad"/><AdSlot format="banner" className="public-ad-info"/><CommercialCompliance supabase={supabase} active={active} onNavigate={setActive} isSignedIn={!!session} onStartFree={()=>setAuthMode("signup")}/><ExternalVisitorAds className="public-info-center-external-ad"/></div>;
  const isPublicCmsPage=cmsPages.some(row=>row.page_slug===pageSlug(active)&&row.published&&["everyone","visitors"].includes(row.audience||"everyone"));
  if (!session && (authMode !== "home" || (!visitorFreePages.has(active)&&!isPublicCmsPage))) return <div className="auth-screen"><form className="auth-card" onSubmit={handleAuth}><div className="auth-brand"><span><img src={publicBranding?.logo_url||"https://mtwdvuxymeogrpoqcbye.supabase.co/storage/v1/object/public/qscans-site-media/brand/logo-1798386502330-vvdu9m.jpg"} alt="Qr docx Intelligent Technology logo" style={{width:44,height:44,objectFit:"contain"}}/></span><b>Qr docx Intelligent Technology</b></div><div className="auth-kicker">SECURE DIGITAL WORKSPACE</div><h1>{authMode === "login" || authMode === "emailCode" ? "Welcome back" : "Create your account"}</h1><p>Sign in to continue to your Qr docx Intelligent Technology workspace, or create a new account to get started. Use an email address you can access.</p>{authMode==="signup"&&<><label>Full name</label><div className="auth-input"><Users size={17}/><input type="text" value={authFullName} onChange={e=>setAuthFullName(e.target.value)} placeholder="Your full name" autoComplete="name" maxLength={120}/></div></>}<label>Email address</label><div className="auth-input"><Mail size={17}/><input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email"/></div>{authMode === "emailCode" ? <><label>Email sign-in code</label><div className="auth-input"><Mail size={17}/><input inputMode="numeric" autoComplete="one-time-code" value={authCode} onChange={e=>setAuthCode(e.target.value)} placeholder="Enter the code from your email" required/></div></> : <><label>Password</label><div className="auth-input"><LockKeyhole size={17}/><input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder={authMode === "login" ? "Your password" : "At least 8 characters"} minLength={authMode === "signup" ? 8 : undefined} required autoComplete={authMode === "login" ? "current-password" : "new-password"}/></div></>}{authError&&<div className="auth-message">{authError}</div>}<button className="auth-submit" disabled={authBusy||!supabase}><LogIn size={17}/>{authBusy?"Please wait…":authMode==="emailCode"?"Verify code":authMode==="login"?"Sign in":"Create account"}</button><div className="auth-divider"><span>OR CONTINUE WITH</span></div><div className="auth-social-buttons"><button type="button" className="google-submit" disabled={authBusy||!supabase} onClick={signInWithGoogle}><svg className="google-brand-mark" viewBox="0 0 48 48" role="img" aria-label="Google"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"/><path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z"/></svg>Continue with Google</button><button type="button" className="facebook-submit" disabled={authBusy||!supabase} onClick={signInWithFacebook}><img src="https://cdn.simpleicons.org/facebook/1877F2" alt="" aria-hidden="true"/>Continue with Facebook</button><button type="button" className="linkedin-submit" disabled={authBusy||!supabase} onClick={signInWithLinkedIn}><img src="https://cdn.simpleicons.org/linkedin/0A66C2" alt="" aria-hidden="true"/>Continue with LinkedIn</button><button type="button" className="github-submit" disabled={authBusy||!supabase} onClick={signInWithGitHub}><svg viewBox="0 0 24 24" role="img" aria-label="GitHub" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.54v-2.08c-3.1.67-3.75-1.32-3.75-1.32-.5-1.28-1.24-1.62-1.24-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15 1 .1.26 2.04 3.23 1.45.1-.72.39-1.21.7-1.49-2.47-.28-5.07-1.24-5.07-5.5 0-1.22.44-2.21 1.15-2.99-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.56 0c2.12-1.44 3.05-1.14 3.05-1.14.61 1.54.23 2.68.11 2.96.72.78 1.15 1.77 1.15 2.99 0 4.27-2.6 5.22-5.08 5.5.4.35.75 1.02.75 2.06v3.05c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z"/></svg>Continue with GitHub</button></div>{authMode==="login"&&<button type="button" className="auth-switch" onClick={sendEmailCode}>Email me a sign-in code instead</button>}{authMode==="emailCode"&&<button type="button" className="auth-switch" onClick={()=>{setAuthMode("login");setAuthCode("");setAuthError("");}}>Use password instead</button>}{authMode==="login"&&<button type="button" className="auth-switch" onClick={sendPasswordReset}>Forgot password? Send reset link</button>}<button type="button" className="auth-switch" onClick={()=>{setAuthMode(authMode==="login"?"signup":"login");setAuthError("");}}>{authMode==="login"?"New to QScans? Create an account":"Already registered? Sign in"}</button><button type="button" className="auth-switch back-home" onClick={()=>{setAuthMode("home");setAuthError("");}}>← Back to public homepage</button>{!supabase&&<div className="auth-message">Supabase connection is not configured in this deployment.</div>}<small className="auth-foot">Your account is secured by Supabase authentication.</small></form></div>;
  const currentIcon = sections.flatMap(s=>s.items).find(x=>x[0]===active)?.[1] || LayoutDashboard;
  const ActiveIcon = currentIcon;
  return <div className="app-shell">
    <aside className={"sidebar "+(mobileNav?"show":"")}>
      <div className="brand"><img className="workspace-sidebar-logo" src={publicBranding?.logo_url||"https://mtwdvuxymeogrpoqcbye.supabase.co/storage/v1/object/public/qscans-site-media/brand/logo-1798386502330-vvdu9m.jpg"} alt="Qr docx Intelligent Technology logo"/><div className="workspace-sidebar-copy"><b>Qr docx Intelligent Technology</b><small>official workspaces Intelligent Technology.</small></div><button className="close-nav" onClick={()=>setMobileNav(false)}>×</button></div>
      <div className="workspace"><div className="avatar">Q</div><div><b>Personal workspace</b><small>{legacyRole} workspace</small></div><span>⌄</span></div>
      {sections.filter(section=>section.name!=="Management"||isOwner).map(section=><div className="nav-section" key={section.name}><small className="nav-label">{section.name}</small>{section.items.filter(([name])=>!ownerOnlyPages.has(name)||isOwner).filter(([name])=>canSeePage(name)).map(([name,Icon])=><button key={name} className={"nav-item "+(active===name?"selected":"")} onClick={()=>{setActive(name);setMobileNav(false)}}><Icon size={17}/><span>{name}</span>{session&&!hasPaidAccess&&!freeAccessPages.has(name)&&<Crown size={12} className="nav-crown" aria-label="Upgrade required"/>}{name==="Plans & Billing"&&<Crown size={14} className="nav-crown"/>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="upgrade"><div className="upgrade-icon"><Sparkles size={17}/></div><b>Unlock the full workspace</b><p>Go Premium for an ad-free experience and advanced tools.</p><button onClick={()=>setActive("Plans & Billing")}>Explore plans <ArrowUpRight size={14}/></button></div><div className="profile"><div className="avatar">QP</div><div><b>{session?.user?.email || "Guest visitor"}</b><small>{session ? legacyRole + " plan" : "Free visitor access"}</small></div><Settings size={16}/></div></div>
    </aside>
    {mobileNav&&<button className="scrim" onClick={()=>setMobileNav(false)} aria-label="Close navigation"/>}
    <aside className="pages-rail" aria-label="All QScans pages">
      <div className="pages-rail-heading"><b>All pages</b><small>{sections.reduce((n,group)=>n+group.items.length,0)} workspace pages</small></div>
      <div className="pages-rail-scroll">
        {sections.filter(section=>section.name!=="Management"||isOwner).map(section=><div className="pages-rail-group" key={section.name}><small>{section.name}</small>{section.items.filter(([name])=>((name!=="Admin & Security"&&name!=="Content Management"&&name!=="Settings")||isOwner)&&canSeePage(name)).map(([name,Icon])=><button key={name} className={active===name?"active":""} onClick={()=>setActive(name)}><Icon size={14}/><span>{name}</span>{!freeAccessPages.has(name)&&name!=="Admin & Security"&&<Crown size={11} aria-label="Paid access"/>}</button>)}</div>)}
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div className="crumb">Workspace <span>/</span> <b>{active}</b></div><div className="top-actions"><div className="search search-live"><Search size={15}/><input aria-label="Search QScans tools" value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} onKeyDown={e=>{if(e.key==="Escape")setSearchTerm("");if(e.key==="Enter"&&searchMatches[0]){setActive(searchMatches[0].name);setSearchTerm("");}}} placeholder="Search tools and pages..."/><kbd>↵</kbd>{searchTerm.trim()&&<div className="search-results">{searchMatches.length?searchMatches.map(item=><button key={item.name} onClick={()=>{if(item.template){setTemplateSearchQuery(item.templateQuery);setSelectedTemplate(item.template);setActive("Template Library");}else{setActive(item.name);}setSearchTerm("");}}><item.Icon size={15}/><span>{item.name}</span><small>{item.group}</small></button>):<p>No matching QScans pages. Try another term.</p>}</div>}</div><span className="status-dot"/> <span className="plan-pill">{legacyRole.toUpperCase()} PLAN</span><ShareMenu title={"QScans — "+active} text={"Explore "+active+" on QScans"} compact/>{session ? <><button className="logout-btn" onClick={signOut}><LogOut size={14}/> Sign out</button><div className="avatar small-avatar">{(session.user.email||"Q").slice(0,1).toUpperCase()}</div></> : <><button className="logout-btn" onClick={()=>setAuthMode("login")}>Log in</button><button className="logout-btn" onClick={()=>setAuthMode("signup")}>Start free</button></>}</div></header>
      {showFreeAds && <AdSlot format="leaderboard" className="workspace-ad-header"/>}
      <section className="content">
        {publicCodeBlocks.filter(block=>block.placement!=="footer"&&block.placement!=="head").map(block=><section className="feature-panel qscans-owner-embed" key={block.id}><div className="feature-panel-head"><div><h2>{block.name}</h2><p>Owner-published custom content</p></div></div>{["html","css","javascript"].includes(block.language)?<iframe title={block.name} className="app-studio-preview" sandbox="allow-scripts allow-forms allow-popups" srcDoc={block.language==="html"?block.source_code:block.language==="css"?"<!doctype html><style>"+block.source_code+"</style><main><h2>Custom content</h2><p>Preview this stylesheet with sample content.</p></main>":"<!doctype html><main id=\"qscans-code-output\">Custom script output</main><script>try{"+block.source_code+"}catch(e){document.getElementById(\"qscans-code-output\").textContent=String(e)}</script>"}/>:<pre className="content-cms-json">{block.source_code}</pre>}</section>)}
        {active!=="Qheystv"&&<div className="welcome-row"><div><div className="eyebrow">YOUR DIGITAL WORKSPACE</div><h1>{active==="QR & Barcode Studio"?"Create. Scan. Organise.":active}</h1><p className="subtitle">Official workspaces Intelligent Technology.</p></div><div className="welcome-art">{publicBranding?.home_image_url&&<img className="workspace-brand-image" src={publicBranding.home_image_url} alt="Qr docx Intelligent Technology"/>}<div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><Sparkles className="art-spark" size={22}/></div></div>}
        {routePageNames.includes(active) && activeCmsContent && !["Overview","Content Management","Settings","Service Requests","About Us","FAQ","Copyright & Trademark","Contact Us","Install App","Qizmoney"].includes(active) && <div className="cms-route-copy"><div><small>{activeCmsContent.eyebrow||"QSCANS WORKSPACE"}</small><h2>{activeCmsContent.title||active}</h2><p>{activeCmsContent.intro}</p></div>{Array.isArray(activeCmsContent.sections)&&activeCmsContent.sections.length>0&&<div className="cms-route-sections">{activeCmsContent.sections.map((section,index)=><CmsSection key={section?.id||index} section={section} index={index}/>) }</div>}</div>}
        {showFreeAds && active!=="Qheystv" && <AdSlot format="leaderboard" className="workspace-ad-mid"/>}
        {active === "Content Management" && isOwner ? <ContentManagementErrorBoundary><ContentManagement supabase={supabase} user={session?.user} pages={routePageNames} initialTab="overview" onOpenPage={pageName=>setActive(pageName)} onPageSaved={row=>setCmsPages(old=>[...old.filter(x=>x.page_slug!==row.page_slug),row])}/></ContentManagementErrorBoundary> : pageAccessDenied ? <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">ACCESS RESTRICTED</span><h1>This page is not available to your account</h1><p>The owner has limited access to this page. Sign in with an eligible account or contact the site owner.</p><button className="primary-btn" onClick={()=>setActive("Overview")}>Return to workspace</button></div><ShieldCheck size={42}/></div></div> : allToolsRestrictedPages.has(active) && legacyRole !== "All-Tools Premium" && legacyRole.toLowerCase() !== "admin" ? <PremiumAccessGate page={active} onUpgrade={()=>setActive("Plans & Billing")}/> : premiumRestrictedPages.has(active) && !["Premium","All-Tools Premium"].includes(legacyRole) && legacyRole.toLowerCase() !== "admin" ? <PremiumFeatureGate page={active} onUpgrade={()=>setActive("Plans & Billing")}/> : !hasPaidAccess && !freeAccessPages.has(active) ? <FreeAccessGate page={active} onUpgrade={()=>setActive("Plans & Billing")}/> : active==="TikTok Ads" ? <TikTokAdsPage logoUrl={publicBranding?.logo_url||"https://mtwdvuxymeogrpoqcbye.supabase.co/storage/v1/object/public/qscans-site-media/brand/logo-1798386502330-vvdu9m.jpg"} /> : active==="Qiz Financial Banks" ? <QizFinancialBanks supabase={supabase} user={session?.user} isOwner={isOwner}/> : active==="Qheystv" ? <Qheystv/> : active==="Install App" ? <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">FREE APP • NO APP STORE PAYMENT</span><h1>Take QR Code Intelligent Scanner with you</h1><p>Install QScans on your phone, tablet or computer. After installation, launch it from its home-screen or desktop icon in a dedicated standalone app window.</p><p><b>Official QR Code Intelligent Scanner app</b></p><button className="primary-btn" onClick={()=>setActive("Overview")}>Open the official app <ArrowUpRight size={16}/></button></div><Download size={42}/></div><div className="cms-route-sections"><section className="feature-card"><h2>Install on your device</h2><p>Use the instructions for the device and browser you are using.</p><h3>Android phones</h3><p>Chrome or another supported browser</p><ol><li>Open the official QScans website in your browser.</li><li>Open the browser menu (⋮).</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>, then confirm. The wording depends on your browser.</li></ol><h3>iPhone &amp; iPad</h3><p>Safari is required for Apple home-screen installation.</p><ol><li>Open the official QScans website in Safari.</li><li>Tap the Share icon.</li><li>Select <b>Add to Home Screen</b>, then tap Add.</li></ol><h3>Windows &amp; Mac</h3><p>Chrome, Edge and other supported desktop browsers</p><ol><li>Open the official QScans website.</li><li>Look for the install icon in the address bar, or open the browser menu.</li><li>Choose <b>Install QR Code Intelligent Scanner</b> or <b>Install this site as an app</b>.</li></ol><h3>Other tablets &amp; browsers</h3><p>Availability depends on your browser. Open the official QScans website and check its menu for <b>Install</b> or <b>Add to Home Screen</b>. If no install option appears, save the link as a bookmark and open it directly from your browser.</p></section><section className="feature-card"><h2>Free updates</h2><p>There is no separate monthly app purchase or download fee. When the online QR Code Intelligent Scanner is improved and republished, installed users continue using the same app address and receive the latest available version through their browser. Keep an internet connection for the newest features and fixes.</p><p><b>QScans installs as a standalone app experience. It opens from your device icon without sending you to a regular browser tab. A separately packaged APK or store app is a different build and is not created by this installation button.</b></p></section></div></div> : active==="QR & Barcode Studio" ? <><div className="stats"><div className="stat-card"><span className="stat-icon purple"><QrCode/></span><div><small>QR & BARCODE STUDIO</small><b>Ready to create</b><em>Fast code generation</em></div></div><div className="stat-card"><span className="stat-icon blue"><ScanLine/></span><div><small>DAILY SCAN ALLOWANCE</small><b>5 free scans</b><em>Resets every day</em></div></div><div className="stat-card"><span className="stat-icon green"><ShieldCheck/></span><div><small>WORKSPACE SECURITY</small><b>Protected session</b><em>Secure app interface</em></div></div></div>
        <div className="studio-grid"><div className="panel create-panel"><div className="panel-heading"><div><h2>Code generator</h2><p>Turn any text or web address into a scannable code.</p></div><span className="live-tag"><i/> READY</span></div><div className="mode-tabs"><button className={mode==="qr"?"active":""} onClick={()=>{setMode("qr");setNotice("Create a QR code from a link or text.")}}><QrCode size={16}/> QR code</button><button className={mode==="barcode"?"active":""} onClick={()=>{setMode("barcode");setNotice("Create a Code 128 barcode from text or an identifier.")}}><Barcode size={16}/> Barcode</button></div><label className="field-label">CONTENT</label><div className="input-wrap"><Type size={17}/><input value={value} onChange={e=>setValue(e.target.value)} placeholder="Enter a link, text or code"/></div><div className="field-hint">Paste a website URL, plain text, contact detail or product code.</div><div className="field-row"><div><label className="field-label">CODE FORMAT</label><div className="select-like">{mode==="qr"?"QR Code · High correction":"Code 128 · Standard"} <span>⌄</span></div></div><div><label className="field-label">DISPLAY NAME</label><input className="plain-input" value={label} onChange={e=>setLabel(e.target.value)} /></div></div><div className="action-row"><button className="primary-btn" onClick={mode==="qr"?makeQr:makeBarcode}><Sparkles size={16}/> Generate {mode==="qr"?"QR code":"barcode"}</button><button className="secondary-btn" onClick={download}><Download size={16}/> Download</button></div><div className="notice"><i/> {notice}</div></div>
        <div className="panel preview-panel"><div className="panel-heading"><div><h2>Live preview</h2><p>Your generated code appears here.</p></div><span className="preview-label">PREVIEW</span></div><div className="preview-stage">{qr?<img src={qr} alt="Generated QR code"/>:barcode?<img src={barcode} alt="Generated barcode"/>:<div className="empty-code"><div><QrCode size={52}/></div><b>Your code will appear here</b><span>Enter your content and generate a code</span></div>}</div><div className="preview-footer"><span><ShieldCheck size={15}/> High quality output</span><span>PNG · Ready to save</span></div></div></div>
        <div className="panel import-panel"><div className="import-copy"><span className="import-icon"><ImageIcon/></span><div><h3>Start with a file</h3><p>Choose an image or document. File upload and document conversion will be enabled when storage services are connected.</p>{fileName&&<small className="file-name">{fileName}</small>}</div></div><label className="upload-btn"><input type="file" accept="image/*,.pdf,.doc,.docx,.txt" onChange={onFile}/><span><ImageIcon size={16}/> Choose file</span></label></div>
        </> : ["Office Suite","Word Studio","PDF Studio","Spreadsheet Studio","Excel Studio","Slide Studio","PowerPoint Studio","Document Studio","Document Scanner","Document Converter","Document Resizer","File Extractor","Electronic Signature","Document Combiner","Document Sharing","Document Unlocker","Document Reader","Passport Photo Creator","Creative Studio","Vecta Studio"].includes(active) ? <React.Suspense fallback={<div className="panel module-panel">Loading QScans Suite…</div>}><OfficeSuite supabase={supabase} user={session?.user} isFreePlan={!hasPaidAccess} onNavigate={setActive} initialTab={active==="Office Suite"?"Suite Home":active==="Document Studio"?"Word Studio":active==="Excel Studio"?"Spreadsheet Studio":active==="PowerPoint Studio"?"Slide Studio":active==="Vecta Studio"?"Creative Studio":active} initialTemplate={selectedTemplate}/></React.Suspense> : active === "Business Workspaces" || active === "Template Library" ? <TeamWorkspace supabase={supabase} user={session.user} setActive={setActive} setSelectedTemplate={setSelectedTemplate} initialQuery={templateSearchQuery}/> : ["Plans & Billing","Compliance","Privacy Policy","Terms of Service","Refund Policy","Public Compliance Centre","Data Subject Rights","Data Deletions","YouTube & Global Compliance"].includes(active) ? <CommercialCompliance supabase={supabase} active={active} onNavigate={setActive}/> : active === "Scan a link" ? <SmartScanner supabase={supabase} user={session?.user} isFreePlan={!hasPaidAccess}/> : active === "Documents" ? <DocumentManager supabase={supabase} user={session.user}/> : (active === "Vecta Studio" || active === "Creative Studio") ? <React.Suspense fallback={<div className="panel module-panel" role="status">Loading Creative Studio…</div>}><DesignStudio initialTemplate={selectedTemplate} supabase={supabase} user={session?.user}/></React.Suspense> : active === "Document Studio" ? <div className="panel module-panel"><div className="panel-heading"><div><h2>Text document editor</h2><p>Create and edit plain-text notes and download them as .txt files.</p></div><span className="preview-label">BASIC EDITOR</span></div><textarea className="document-editor" value={editorText} onChange={e=>setEditorText(e.target.value)} placeholder="Start writing your document here…"/><div className="action-row"><button className="primary-btn" onClick={downloadEditorText}><Download size={16}/> Download .txt</button><button className="secondary-btn" onClick={()=>setEditorText("")}>Clear editor</button></div><p className="history-footnote">This is a basic text editor. Full DOCX/PDF layout editing and conversion are still to be implemented.</p></div> : active === "Overview" ? <CommercialHome setActive={setActive} user={session?.user} hasPaidAccess={hasPaidAccess} templateCount={templateIndex.length}/>  : active === "Account History" ? <div className="history-dashboard">
          <div className="history-toolbar"><div><h2>{active === "Overview" ? "Your QScans activity" : "Imported account history"}</h2><p>Legacy records transferred from Softr and now read from your Supabase account.</p></div><button className="secondary-btn" onClick={async()=>{setHistoryLoading(true);const [s,e,p,r,u]=await Promise.all([supabase.from("qscans_legacy_scans").select("id,scan_code,content,scan_type,verdict,domain,risk_notes,source,favorite,notes,scanned_at").order("scanned_at",{ascending:false}).limit(100),supabase.from("qscans_legacy_exports").select("id,format,exported_at").order("exported_at",{ascending:false}).limit(100),supabase.from("qscans_legacy_payments").select("id,reference,provider,plan,status,amount,currency,payment_created_at").order("payment_created_at",{ascending:false}).limit(100),supabase.from("qscans_legacy_service_requests").select("id,request_reference,customer_name,service_category,status,request_notes,requested_at").order("requested_at",{ascending:false}).limit(100),supabase.from("qscans_legacy_users").select("softr_user_id,email,display_name,legacy_role,softr_status,softr_created_at,last_seen_at").order("email",{ascending:true})]);setLegacyHistory({scans:s.data||[],exports:e.data||[],payments:p.data||[],requests:r.data||[]});setLegacyUsers(u.data||[]);const errs=[s,e,p,r,u].filter(x=>x.error).map(x=>x.error.message);setHistoryError(errs.join(" · "));setHistoryLoading(false);}}>↻ Refresh history</button></div>
          {historyError && <div className="history-error">{historyError}</div>}
          {historyLoading && <div className="history-loading">Loading your migrated records…</div>}
          <div className="history-stats">
            <div className="history-stat"><span>SCAN HISTORY</span><b>{legacyHistory.scans.length}</b><small>Imported scans</small></div>
            <div className="history-stat"><span>EXPORT HISTORY</span><b>{legacyHistory.exports.length}</b><small>Saved export records</small></div>
            <div className="history-stat"><span>PAYMENT HISTORY</span><b>{legacyHistory.payments.length}</b><small>All recorded attempts</small></div>
            <div className="history-stat"><span>SERVICE REQUESTS</span><b>{legacyHistory.requests.length}</b><small>Submitted requests</small></div>
          </div>
          <div className="panel history-panel users-history-panel"><div className="panel-heading"><div><h2>Imported users & access roles</h2><p>Verified legacy account emails and their previous QScans roles.</p></div><span className="preview-label">{legacyUsers.length} ACCOUNTS</span></div>
            {legacyUsers.length ? <div className="history-list">{legacyUsers.map(user=><div className="history-row" key={user.softr_user_id}><div className="history-row-main"><b>{user.display_name || user.email}</b><span>{user.email}</span><small>{user.softr_status || "Legacy account"} · Created {user.softr_created_at ? new Date(user.softr_created_at).toLocaleDateString() : "date unavailable"}</small></div><span className={"history-status "+(String(user.legacy_role||"Free").toLowerCase()==="admin"?"admin-role":"neutral")}>{user.legacy_role || "Free"}</span></div>)}</div> : <div className="history-empty">No legacy account is linked to this sign-in email.</div>}
          </div>
          <div className="history-columns">
            <div className="panel history-panel"><div className="panel-heading"><div><h2>Recent scans</h2><p>Saved scan results from your Softr account.</p></div><span className="preview-label">{legacyHistory.scans.length} RECORDS</span></div>
              {legacyHistory.scans.length ? <div className="history-list">{legacyHistory.scans.slice(0, active === "Overview" ? 5 : 100).map(item=><div className="history-row" key={item.id}><div className="history-row-main"><b>{item.scan_code || "Imported scan"}</b><span>{(item.content || "No content recorded").replace(/\s+/g," ").slice(0,120)}</span><small>{item.scan_type || "Unknown type"} · {item.source || "Source not recorded"} · {item.scanned_at ? new Date(item.scanned_at).toLocaleString() : "Date unavailable"}</small></div><span className={"history-status "+String(item.verdict||"Unrated").toLowerCase()}>{item.verdict || "Unrated"}</span></div>)}</div> : <div className="history-empty">No scan records are linked to this account.</div>}
            </div>
            <div className="panel history-panel"><div className="panel-heading"><div><h2>Exports</h2><p>Previously generated file formats.</p></div><span className="preview-label">{legacyHistory.exports.length} RECORDS</span></div>
              {legacyHistory.exports.length ? <div className="history-list">{legacyHistory.exports.slice(0, active === "Overview" ? 5 : 100).map(item=><div className="history-row" key={item.id}><div className="history-row-main"><b>{item.format || "File export"}</b><small>{item.exported_at ? new Date(item.exported_at).toLocaleString() : "Date unavailable"}</small></div><span className="history-status neutral">Imported</span></div>)}</div> : <div className="history-empty">No exports are linked to this account.</div>}
            </div>
            <div className="panel history-panel"><div className="panel-heading"><div><h2>Payments</h2><p>Historical payment attempts. Status is shown exactly as recorded.</p></div><span className="preview-label">{legacyHistory.payments.length} RECORDS</span></div>
              {legacyHistory.payments.length ? <div className="history-list">{legacyHistory.payments.slice(0, active === "Overview" ? 5 : 100).map(item=><div className="history-row" key={item.id}><div className="history-row-main"><b>{item.provider || "Payment"} · {item.plan || "Plan not recorded"}</b><span>{item.amount != null ? Number(item.amount).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}) + " " + (item.currency || "") : "Amount unavailable"} · Ref …{item.reference ? String(item.reference).slice(-7) : "none"}</span><small>{item.payment_created_at ? new Date(item.payment_created_at).toLocaleString() : "Date unavailable"}</small></div><span className={"history-status "+String(item.status||"unknown").toLowerCase()}>{item.status || "Unknown"}</span></div>)}</div> : <div className="history-empty">No payment records are linked to this account.</div>}
            </div>
            <div className="panel history-panel"><div className="panel-heading"><div><h2>Business service requests</h2><p>Requests submitted through the previous app.</p></div><span className="preview-label">{legacyHistory.requests.length} RECORDS</span></div>
              {legacyHistory.requests.length ? <div className="history-list">{legacyHistory.requests.map(item=><div className="history-row" key={item.id}><div className="history-row-main"><b>{item.request_reference || item.service_category || "Service request"}</b><span>{item.service_category || "Service"} · {item.customer_name || "Customer"}</span><small>{item.request_notes || "No additional notes"} · {item.requested_at ? new Date(item.requested_at).toLocaleString() : "Date unavailable"}</small></div><span className="history-status neutral">{item.status || "Received"}</span></div>)}</div> : <div className="history-empty">No service requests are linked to this account.</div>}
            </div>
          </div>
          <p className="history-footnote">Imported history is read-only. Payment records do not activate subscriptions; only verified payment-provider events can do that.</p>
        </div> : !routePageNames.includes(active) && activeCmsContent ? <div className="cms-custom-page"><div className="cms-route-copy"><div><small>{activeCmsContent.eyebrow||"WEBSITE PAGE"}</small><h2>{activeCmsContent.title||active}</h2><p>{activeCmsContent.intro}</p></div></div><div className="qscans-published-sections">{(activeCmsContent.sections||[]).map((section,index)=><CmsSection key={section?.id||index} section={section} index={index}/>)}</div></div> : isFeatureDisabled && !isOwner ? <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">FEATURE TEMPORARILY UNAVAILABLE</span><h1>{active} is currently disabled</h1><p>This workspace has been temporarily disabled by the QScans owner. Please check again later.</p></div></div></div> : active === "Domains & Email" ? <CloudflareDomains supabase={supabase} user={session?.user}/> : (active === "Admin & Security" || active === "Admin Dashboard") && isOwner ? <AdminSecurityDashboard supabase={supabase} user={session?.user}/> : <FeatureWorkspace active={active} supabase={supabase} user={session?.user} setActive={setActive} legacyRole={legacyRole} isFreePlan={!hasPaidAccess}/>}
  <section className="qscans-integrations-footer" aria-label="Platform partners and API integrations" style={{padding:"28px 20px",margin:"24px auto",maxWidth:1180,borderTop:"1px solid #26344b",borderBottom:"1px solid #26344b",textAlign:"center"}}>
  <div style={{fontSize:11,fontWeight:800,letterSpacing:"2px",color:"#94a3b8",marginBottom:8}}>PLATFORM PARTNERS & API INTEGRATIONS</div>
  <h2 style={{fontSize:20,margin:"0 0 8px",color:"inherit"}}>Technology powering QScans</h2>
  <p style={{fontSize:13,opacity:.75,margin:"0 auto 20px",maxWidth:680}}>Connected services and developer platforms used across QScans and QHeystv.</p>
  <div style={{display:"flex",flexWrap:"wrap",justifyContent:"center",alignItems:"center",gap:12}}>
    {[{name:"YouTube",logo:"https://cdn.simpleicons.org/youtube/FF0033"},{name:"Cloudflare",logo:"https://cdn.simpleicons.org/cloudflare/F38020"},{name:"Supabase",logo:"https://cdn.simpleicons.org/supabase/3FCF8E"},{name:"Stripe",logo:"https://cdn.simpleicons.org/stripe/635BFF"},{name:"AudD",logo:"https://www.google.com/s2/favicons?domain=audd.io&sz=64"},{name:"Lenco",logo:"https://www.google.com/s2/favicons?domain=lenco.co&sz=64"},{name:"PawaPay",logo:"https://www.google.com/s2/favicons?domain=pawapay.io&sz=64"}].map(brand=><div key={brand.name} style={{display:"flex",alignItems:"center",gap:9,minWidth:132,padding:"11px 14px",border:"1px solid #334155",borderRadius:12,background:"rgba(148,163,184,.07)"}}><img src={brand.logo} alt="" loading="lazy" style={{width:25,height:25,objectFit:"contain"}}/><span style={{fontSize:13,fontWeight:700}}>{brand.name}</span></div>)}
  </div>
  <small style={{display:"block",marginTop:16,fontSize:11,opacity:.65}}>Brand names and logos belong to their respective owners. Their appearance identifies technology integrations and payment services; it does not imply sponsorship or endorsement.</small>
</section>
        {showFreeAds && <ExternalVisitorAds className="workspace-center-external-ad"/>}
        <div className="content-share-row"><ShareMenu title={"QScans — "+active} text={"Explore "+active+" on QScans"}/></div>
        {showFreeAds && <AdSlot format="rectangle" className="workspace-ad-bottom"/>}
        {showFreeAds && <AdSlot format="mobile" className="workspace-ad-prefooter"/>}
        {publicCodeBlocks.filter(block=>block.placement==="footer").map(block=><section className="feature-panel qscans-owner-embed" key={"footer-"+block.id}><div className="feature-panel-head"><div><h2>{block.name}</h2><p>Owner-published footer content</p></div></div>{["html","css","javascript"].includes(block.language)?<iframe title={block.name} className="app-studio-preview" sandbox="allow-scripts allow-forms allow-popups" srcDoc={block.language==="html"?block.source_code:block.language==="css"?"<!doctype html><style>"+block.source_code+"</style><main>Footer preview</main>":"<!doctype html><main id=\"qscans-footer-output\">Script output</main><script>try{"+block.source_code+"}catch(e){document.getElementById(\"qscans-footer-output\").textContent=String(e)}</script>"}/>:<pre className="content-cms-json">{block.source_code}</pre>}</section>)}

  <footer className="workspace-footer"><span>© 2026 Qr docx Intelligent Technology. All rights reserved.</span><nav aria-label="Information and legal pages">{["About Us","Qheystv","Privacy Policy","Terms of Service","Refund Policy","Copyright & Trademark","Data Subject Rights","Data Deletions","FAQ","Compliance","Contact Us"].map(page=><button type="button" key={page} onClick={()=>setActive(page)}>{page}</button>)}</nav></footer>
        <NativeVisualEditor supabase={supabase} user={session?.user} page={active} isOwner={isOwner} onManagePages={()=>setActive("Content Management")}/>
      </section>
    </main>
  </div>;
}
createRoot(document.getElementById("root")).render(<AppErrorBoundary><><NetworkStatusNotice/><InstallAppPrompt/><App/></></AppErrorBoundary>);