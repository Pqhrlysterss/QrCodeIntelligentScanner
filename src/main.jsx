import React, { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { createRoot } from "react-dom/client";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import { LayoutDashboard, QrCode, ScanLine, FileText, Sparkles, ShieldCheck, Settings, Download, Link2, Type, Image as ImageIcon, Barcode, Menu, Search, Crown, ArrowUpRight, LogIn, LogOut, Mail, LockKeyhole, Building2 } from "lucide-react";
import "./style.css";
import SmartScanner from "./SmartScanner.jsx";
import DocumentManager from "./DocumentManager.jsx";
import FeatureWorkspace from "./FeatureWorkspace.jsx";
import OfficeSuite from "./OfficeSuite.jsx";
import TeamWorkspace from "./TeamWorkspace.jsx";
import CommercialCompliance from "./CommercialCompliance.jsx";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

function App() {
  const [session, setSession] = useState(null);
  const [legacyRole, setLegacyRole] = useState("Free");
  const [legacyHistory, setLegacyHistory] = useState({ scans: [], exports: [], payments: [], requests: [] });
  const [legacyUsers, setLegacyUsers] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [authReady, setAuthReady] = useState(true);
  const [authMode, setAuthMode] = useState("home");
  const [authEmail, setAuthEmail] = useState("");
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
    let timeoutId;
    // Subscribe before reading the stored session so an auth event cannot be
    // overwritten by a slower initial getSession() response.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });

    const finishInitialization = async () => {
      try {
        const timeout = new Promise((_, reject) => {
          timeoutId = window.setTimeout(() => reject(new Error("QScans could not reach the authentication service in time. Check your connection and retry.")), 12000);
        });
        const result = await Promise.race([supabase.auth.getSession(), timeout]);
        if (!active) return;
        if (result?.error) throw result.error;
        setSession(result?.data?.session ?? null);
        setAuthError("");
      } catch (error) {
        if (!active) return;
        console.error("QScans authentication initialization failed:", error);
        setSession(null);
        setAuthError(error?.message || "Unable to initialize secure sign-in. Please check your connection and retry.");
      } finally {
        window.clearTimeout(timeoutId);
        if (active) setAuthReady(true);
      }
    };

    finishInitialization();
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!session?.user || !supabase) { setLegacyRole("Free"); return; }
    let cancelled = false;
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
        .select("plan_code,status,current_period_end")
        .eq("user_id", session.user.id)
        .in("status", ["active", "trialing"])
        .order("current_period_end", { ascending: false })
        .limit(1);
      if (paidError) console.warn("QScans billing entitlement lookup failed", paidError);
      const paidPlan = paidRows?.[0]?.plan_code || "";
      const legacyPlan = legacy?.legacy_role || "Free";
      const role = String(legacyPlan).toLowerCase() === "admin"
        ? "Admin"
        : paidPlan === "premium" ? "Premium"
        : paidPlan === "starter" ? "Starter"
        : legacyPlan;
      const displayName = legacy?.display_name || session.user.user_metadata?.full_name || email.split("@")[0] || "QScans user";
      if (!cancelled) setLegacyRole(role);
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
    const email = authEmail.trim().toLowerCase();
    setAuthEmail(email);
    try {
      if (!supabase) throw new Error("Account services are temporarily unavailable. Please contact QScans support.");
      if (!email) throw new Error("Enter a valid email address.");
      if (authMode === "signup" && authPassword.length < 8) {
        throw new Error("Your password must contain at least 8 characters.");
      }
      const result = authMode === "signup"
        ? await supabase.auth.signUp({
            email,
            password: authPassword,
            options: { data: { full_name: email.split("@")[0] }, emailRedirectTo: window.location.origin }
          })
        : authMode === "emailCode"
          ? await supabase.auth.verifyOtp({ email, token: authCode.trim(), type: "email" })
          : await supabase.auth.signInWithPassword({ email, password: authPassword });
      if (result.error) throw result.error;
      if (authMode === "signup") {
        if (result.data?.user && Array.isArray(result.data.user.identities) && result.data.user.identities.length === 0) {
          throw new Error("An account with this email may already exist. Sign in instead or use Forgot password to recover access.");
        }
        if (!result.data?.session) {
          setAuthMode("login");
          setAuthPassword("");
          setAuthError("Your account registration was received. Check your inbox for the confirmation email, then sign in.");
        }
      } else if (authMode === "emailCode") {
        setAuthError("Your email sign-in code has been verified.");
      }
    } catch (error) {
      const message = error?.message || "Authentication failed. Please try again.";
      setAuthError(/invalid login credentials/i.test(message)
        ? "Email or password is incorrect. Check your details or use Forgot password."
        : /user already registered/i.test(message)
          ? "An account with this email already exists. Please sign in."
          : message);
    } finally {
      setAuthBusy(false);
    }
  };
  const signInWithGoogle = async () => {
    setAuthError("");
    if (!supabase) { setAuthError("Supabase authentication is not configured."); return; }
    setAuthBusy(true);
    try {
      // Return to the same host that started OAuth; add each production host to Supabase's redirect allow-list.
      const redirectTo = new URL("/", window.location.origin).toString();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, queryParams: { prompt: "select_account" } }
      });
      if (error) throw error;
    } catch (error) {
      setAuthError(error.message || "Google sign-in could not start. Check the Google OAuth and Supabase provider configuration.");
      setAuthBusy(false);
    }
  };
  const sendPasswordReset = async () => {
    setAuthError("");
    if (!authEmail) { setAuthError("Enter your account email address first."); return; }
    if (!supabase) { setAuthError("Supabase authentication is not configured."); return; }
    setAuthBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(authEmail, { redirectTo: window.location.origin });
    setAuthBusy(false);
    setAuthError(error ? error.message : "If this email has a QScans account, a password reset link has been sent.");
  };
  const sendEmailCode = async () => {
    setAuthError("");
    if (!authEmail) { setAuthError("Enter your account email address first."); return; }
    if (!supabase) { setAuthError("Supabase authentication is not configured."); return; }
    setAuthBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: authEmail,
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin }
    });
    setAuthBusy(false);
    if (error) setAuthError(error.message);
    else { setAuthMode("emailCode"); setAuthError("A sign-in code has been requested. Check your email."); }
  };
  const signOut = async () => { if (supabase) await supabase.auth.signOut(); };
  const [active, setActive] = useState("Overview");
  useEffect(() => { const billing = new URLSearchParams(window.location.search).get("billing"); if (["success", "cancelled", "returned"].includes(billing)) setActive("Plans & Billing"); }, []);
  useEffect(() => { if (!session?.user || !supabase || active !== "Plans & Billing") return; let alive = true; let timer = null; let stop = null; const refreshPlan = async () => { const { data, error } = await supabase.from("qscans_subscriptions").select("plan_code,status").eq("user_id", session.user.id).in("status", ["active", "trialing"]).order("current_period_end", { ascending: false }).limit(1); if (!alive || error || !data?.[0]) return; const plan = data[0].plan_code; setLegacyRole(current => current.toLowerCase() === "admin" ? current : plan === "premium" ? "Premium" : plan === "starter" ? "Starter" : plan === "virtual_office" ? "Virtual Office" : current); }; refreshPlan(); if (new URLSearchParams(window.location.search).get("billing") === "success") { timer = window.setInterval(refreshPlan, 2500); stop = window.setTimeout(() => window.clearInterval(timer), 30000); } return () => { alive = false; if (timer) window.clearInterval(timer); if (stop) window.clearTimeout(stop); }; }, [session, active]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [mode, setMode] = useState("qr");
  const [value, setValue] = useState("https://www.qscans.top");
  const [label, setLabel] = useState("QScans — Intelligent Scanner");
  const [qr, setQr] = useState("");
  const [barcode, setBarcode] = useState("");
  const [notice, setNotice] = useState("Create a QR code or barcode from a link, text or identifier.");
  const [fileName, setFileName] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [editorText, setEditorText] = useState("");
  const downloadEditorText = () => {
    const blob = new Blob([editorText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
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
    {name:"Workspace",items:[["Overview",LayoutDashboard],["Business Workspaces",Building2],["Template Library",Sparkles],["Account History",FileText],["QR & Barcode Studio",QrCode],["Smart Scanner",ScanLine],["Document Scanner",ScanLine],["Scan History",FileText],["Documents",FileText],["Office Suite",FileText],["Word Studio",FileText],["PDF Studio",FileText],["Document Studio",FileText],["Spreadsheet Studio",FileText],["Slide Studio",FileText],["Creative Studio",Sparkles],["Vecta Studio",Sparkles],["Passport Photo Creator",ImageIcon],["Sound Detector",ScanLine]]},
    {name:"Business",items:[["Business Services",LayoutDashboard],["Service Requests",FileText],["Domains & Email",Link2],["Virtual Numbers",Mail],["Global Virtual Office",LayoutDashboard],["Virtual Office Plan",Crown],["Virtual Office Marketplace",LayoutDashboard],["Submit Office Documents",FileText],["Plans & Billing",Crown],["Public Compliance Centre",ShieldCheck]]},
    {name:"Information",items:[["Compliance",ShieldCheck],["About Us",FileText],["FAQ",FileText],["Terms of Service",FileText],["Refund Policy",FileText],["Privacy Policy",ShieldCheck],["Copyright & Trademark",ShieldCheck],["Data Subject Rights",ShieldCheck],["Contact Us",Mail],["Install App",Download],["Qizmoney",Crown]]},
    {name:"Management",items:[["Admin & Security",ShieldCheck],["Settings",Settings]]}
  ];
  const makeQr = async () => {
    try { setQr(await QRCode.toDataURL(value || " ", {width:420, margin:2, errorCorrectionLevel:"H", color:{dark:"#101a35",light:"#ffffff"}})); setBarcode(""); setNotice("QR code created. Download it as a PNG."); await saveCode("QR_CODE"); }
    catch { setNotice("Could not create the QR code. Check the input."); }
  };
  const makeBarcode = async () => {
    try { const canvas=document.createElement("canvas"); JsBarcode(canvas, value || "QSCANS", {format:"CODE128",displayValue:true,lineColor:"#101a35",background:"#ffffff",width:2,height:100,margin:16}); setBarcode(canvas.toDataURL("image/png")); setQr(""); setNotice("Barcode created. Download it as a PNG."); await saveCode("CODE128"); }
    catch { setNotice("Barcode input is not valid for CODE128."); }
  };
  const download = () => { const src=mode==="qr"?qr:barcode; if(!src){setNotice("Create your code first.");return;} const a=document.createElement("a");a.href=src;a.download=mode==="qr"?"qscans-qr.png":"qscans-barcode.png";a.click(); };
  const onFile = (e) => { const f=e.target.files?.[0]; if(f){setFileName(f.name);setNotice("Selected "+f.name+". File-to-code conversion and document uploads require the connected backend.");} };
  if (!session && authMode === "home") return <div className="public-home">
    <header className="public-nav"><a className="public-brand" href="/"><span><QrCode size={25}/></span><b>QScans</b></a><nav><a href="#features">Features</a><a href="#security">Security</a><button className="public-login" onClick={()=>setAuthMode("login")}>Sign in</button><button className="public-signup" onClick={()=>setAuthMode("signup")}>Create account</button></nav></header>
    {authError && <div className="auth-message" role="status" style={{maxWidth:960,margin:"16px auto"}}>{authError}</div>}
    <main className="public-hero"><div className="public-copy"><div className="auth-kicker">YOUR INTELLIGENT DIGITAL WORKSPACE</div><h1>Scan smarter.<br/><em>Create more.</em></h1><p>Generate QR codes and barcodes, organise your digital work, and bring your everyday documents into one secure workspace.</p><div className="public-actions"><button className="public-signup large" onClick={()=>setAuthMode("signup")}>Get started free <ArrowUpRight size={17}/></button><button className="public-login large" onClick={()=>setAuthMode("login")}>Sign in</button><button className="public-login large" disabled={authBusy||!supabase} onClick={signInWithGoogle}><b aria-hidden="true">G</b> Continue with Google</button></div><small className="public-note">Start with a free account. Sign in to access your saved workspace and imported account history.</small></div><div className="public-visual"><div className="public-glow"/><div className="public-preview"><div className="public-preview-top"><span/><span/><span/></div><div className="public-preview-code"><QrCode size={112}/></div><b>QScans Workspace</b><small>QR & Barcode Studio</small><div className="public-preview-bars"><i/><i/><i/></div></div><div className="public-float float-a"><QrCode size={19}/> QR generator</div><div className="public-float float-b"><ShieldCheck size={18}/> Secure workspace</div></div></main>
    <section className="public-features" id="features"><div className="public-section-heading"><div className="auth-kicker">ONE PLACE TO GET THINGS DONE</div><h2>Tools for your digital work</h2><p>Access the workspace after creating an account or signing in.</p></div><div className="public-feature-grid"><article><QrCode/><b>QR & barcode creation</b><p>Create scannable codes from links, text and identifiers.</p></article><article><ScanLine/><b>Smart scanning</b><p>Keep your scanning activity and results organised.</p></article><article><FileText/><b>Document workspace</b><p>Bring document tools and exports together in one place.</p></article><article><ShieldCheck/><b>Account history</b><p>Reconnect eligible imported Softr history with the same email address.</p></article></div></section>
    <section className="public-commercial-section" id="public-trust"><CommercialCompliance supabase={supabase}/></section>
    <footer className="public-footer" id="security"><span>© 2026 QScans. All rights reserved.</span><span>Secure account access powered by Supabase.</span><button onClick={()=>setAuthMode("login")}>Sign in to your workspace</button></footer>
  </div>;
  if (!session) return <div className="auth-screen"><form className="auth-card" onSubmit={handleAuth}><div className="auth-brand"><span><QrCode size={28}/></span><b>QScans</b></div><div className="auth-kicker">SECURE DIGITAL WORKSPACE</div><h1>{authMode === "login" || authMode === "emailCode" ? "Welcome back" : "Create your account"}</h1><p>Use the same email address you used in Softr to reconnect your imported QScans history. Passwords cannot be transferred, so create a new password if you are registering again.</p><label>Email address</label><div className="auth-input"><Mail size={17}/><input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email"/></div>{authMode === "emailCode" ? <><label>Email sign-in code</label><div className="auth-input"><Mail size={17}/><input inputMode="numeric" autoComplete="one-time-code" value={authCode} onChange={e=>setAuthCode(e.target.value)} placeholder="Enter the code from your email" required/></div></> : <><label>Password</label><div className="auth-input"><LockKeyhole size={17}/><input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required autoComplete={authMode === "login" ? "current-password" : "new-password"}/></div></>}{authError&&<div className="auth-message">{authError}</div>}<button className="auth-submit" disabled={authBusy||!supabase}><LogIn size={17}/>{authBusy?"Please wait…":authMode==="emailCode"?"Verify code":authMode==="login"?"Sign in":"Create account"}</button><div className="auth-divider"><span>OR CONTINUE WITH</span></div><button type="button" className="google-submit" disabled={authBusy||!supabase} onClick={signInWithGoogle}><b>G</b> Continue with Google</button>{authMode==="login"&&<button type="button" className="auth-switch" onClick={sendEmailCode}>Email me a sign-in code instead</button>}{authMode==="emailCode"&&<button type="button" className="auth-switch" onClick={()=>{setAuthMode("login");setAuthCode("");setAuthError("");}}>Use password instead</button>}{authMode==="login"&&<button type="button" className="auth-switch" onClick={sendPasswordReset}>Forgot password? Send reset link</button>}<button type="button" className="auth-switch" onClick={()=>{setAuthMode(authMode==="login"?"signup":"login");setAuthError("");}}>{authMode==="login"?"New to QScans? Create an account":"Already registered? Sign in"}</button><button type="button" className="auth-switch back-home" onClick={()=>{setAuthMode("home");setAuthError("");}}>← Back to public homepage</button>{!supabase&&<div className="auth-message">Supabase connection is not configured in this deployment.</div>}<small className="auth-foot">Your account is secured by Supabase authentication.</small></form></div>;
  const currentIcon = sections.flatMap(s=>s.items).find(x=>x[0]===active)?.[1] || LayoutDashboard;
  const ActiveIcon = currentIcon;
  return <div className="app-shell">
    <aside className={"sidebar "+(mobileNav?"show":"")}>
      <div className="brand"><div className="brand-mark"><QrCode size={23}/></div><div><b>QScans</b><small>INTELLIGENT WORKSPACE</small></div><button className="close-nav" onClick={()=>setMobileNav(false)}>×</button></div>
      <div className="workspace"><div className="avatar">Q</div><div><b>Personal workspace</b><small>{legacyRole} workspace</small></div><span>⌄</span></div>
      {sections.map(section=><div className="nav-section" key={section.name}><small className="nav-label">{section.name}</small>{section.items.filter(([name])=>name!=="Admin & Security"||legacyRole.toLowerCase()==="admin").map(([name,Icon])=><button key={name} className={"nav-item "+(active===name?"selected":"")} onClick={()=>{setActive(name);setMobileNav(false)}}><Icon size={17}/><span>{name}</span>{name==="Plans & Billing"&&<Crown size={14} className="nav-crown"/>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="upgrade"><div className="upgrade-icon"><Sparkles size={17}/></div><b>Unlock the full workspace</b><p>Go Premium for an ad-free experience and advanced tools.</p><button onClick={()=>setActive("Plans & Billing")}>Explore plans <ArrowUpRight size={14}/></button></div><div className="profile"><div className="avatar">QP</div><div><b>{session.user.email}</b><small>{legacyRole} plan</small></div><Settings size={16}/></div></div>
    </aside>
    {mobileNav&&<button className="scrim" onClick={()=>setMobileNav(false)} aria-label="Close navigation"/>}
    <aside className="pages-rail" aria-label="All QScans pages">
      <div className="pages-rail-heading"><b>All pages</b><small>{sections.reduce((n,group)=>n+group.items.length,0)} workspace pages</small></div>
      <div className="pages-rail-scroll">
        {sections.map(section=><div className="pages-rail-group" key={section.name}><small>{section.name}</small>{section.items.filter(([name])=>name!=="Admin & Security"||legacyRole.toLowerCase()==="admin").map(([name,Icon])=><button key={name} className={active===name?"active":""} onClick={()=>setActive(name)}><Icon size={14}/><span>{name}</span></button>)}</div>)}
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div className="crumb">Workspace <span>/</span> <b>{active}</b></div><div className="top-actions"><div className="search"><Search size={15}/><span>Search tools...</span><kbd>⌘ K</kbd></div><span className="status-dot"/> <span className="plan-pill">{legacyRole.toUpperCase()} PLAN</span><button className="logout-btn" onClick={signOut}><LogOut size={14}/> Sign out</button><div className="avatar small-avatar">{(session.user.email||"Q").slice(0,1).toUpperCase()}</div></div></header>
      <section className="content">
        <div className="welcome-row"><div><div className="eyebrow">YOUR DIGITAL WORKSPACE</div><h1>{active==="QR & Barcode Studio"?"Create. Scan. Organise.":active}</h1><p className="subtitle">One intelligent workspace for QR codes, barcodes and your documents.</p></div><div className="welcome-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-code"><QrCode size={60}/></div><Sparkles className="art-spark" size={22}/></div></div>
        {active==="QR & Barcode Studio" ? <><div className="stats"><div className="stat-card"><span className="stat-icon purple"><QrCode/></span><div><small>QR & BARCODE STUDIO</small><b>Ready to create</b><em>Fast code generation</em></div></div><div className="stat-card"><span className="stat-icon blue"><ScanLine/></span><div><small>DAILY SCAN ALLOWANCE</small><b>5 free scans</b><em>Resets every day</em></div></div><div className="stat-card"><span className="stat-icon green"><ShieldCheck/></span><div><small>WORKSPACE SECURITY</small><b>Protected session</b><em>Secure app interface</em></div></div></div>
        <div className="studio-grid"><div className="panel create-panel"><div className="panel-heading"><div><h2>Code generator</h2><p>Turn any text or web address into a scannable code.</p></div><span className="live-tag"><i/> READY</span></div><div className="mode-tabs"><button className={mode==="qr"?"active":""} onClick={()=>{setMode("qr");setNotice("Create a QR code from a link or text.")}}><QrCode size={16}/> QR code</button><button className={mode==="barcode"?"active":""} onClick={()=>{setMode("barcode");setNotice("Create a Code 128 barcode from text or an identifier.")}}><Barcode size={16}/> Barcode</button></div><label className="field-label">CONTENT</label><div className="input-wrap"><Type size={17}/><input value={value} onChange={e=>setValue(e.target.value)} placeholder="Enter a link, text or code"/></div><div className="field-hint">Paste a website URL, plain text, contact detail or product code.</div><div className="field-row"><div><label className="field-label">CODE FORMAT</label><div className="select-like">{mode==="qr"?"QR Code · High correction":"Code 128 · Standard"} <span>⌄</span></div></div><div><label className="field-label">DISPLAY NAME</label><input className="plain-input" value={label} onChange={e=>setLabel(e.target.value)} /></div></div><div className="action-row"><button className="primary-btn" onClick={mode==="qr"?makeQr:makeBarcode}><Sparkles size={16}/> Generate {mode==="qr"?"QR code":"barcode"}</button><button className="secondary-btn" onClick={download}><Download size={16}/> Download</button></div><div className="notice"><i/> {notice}</div></div>
        <div className="panel preview-panel"><div className="panel-heading"><div><h2>Live preview</h2><p>Your generated code appears here.</p></div><span className="preview-label">PREVIEW</span></div><div className="preview-stage">{qr?<img src={qr} alt="Generated QR code"/>:barcode?<img src={barcode} alt="Generated barcode"/>:<div className="empty-code"><div><QrCode size={52}/></div><b>Your code will appear here</b><span>Enter your content and generate a code</span></div>}</div><div className="preview-footer"><span><ShieldCheck size={15}/> High quality output</span><span>PNG · Ready to save</span></div></div></div>
        <div className="panel import-panel"><div className="import-copy"><span className="import-icon"><ImageIcon/></span><div><h3>Start with a file</h3><p>Choose an image or document. File upload and document conversion will be enabled when storage services are connected.</p>{fileName&&<small className="file-name">{fileName}</small>}</div></div><label className="upload-btn"><input type="file" accept="image/*,.pdf,.doc,.docx,.txt" onChange={onFile}/><span><ImageIcon size={16}/> Choose file</span></label></div>
        </> : ["Office Suite","Word Studio","PDF Studio","Spreadsheet Studio","Slide Studio","Document Studio"].includes(active) ? <OfficeSuite initialTab={active==="Office Suite"||active==="Document Studio"?"Word Studio":active} initialTemplate={selectedTemplate}/> : active === "Business Workspaces" || active === "Template Library" ? <TeamWorkspace supabase={supabase} user={session.user} setActive={setActive} setSelectedTemplate={setSelectedTemplate}/> : ["Plans & Billing","Compliance","Privacy Policy","Terms of Service","Refund Policy","Public Compliance Centre","Data Subject Rights"].includes(active) ? <CommercialCompliance supabase={supabase} active={active}/> : active === "Smart Scanner" ? <SmartScanner supabase={supabase} user={session.user}/> : active === "Documents" ? <DocumentManager supabase={supabase} user={session.user}/> : active === "Document Studio" ? <div className="panel module-panel"><div className="panel-heading"><div><h2>Text document editor</h2><p>Create and edit plain-text notes and download them as .txt files.</p></div><span className="preview-label">BASIC EDITOR</span></div><textarea className="document-editor" value={editorText} onChange={e=>setEditorText(e.target.value)} placeholder="Start writing your document here…"/><div className="action-row"><button className="primary-btn" onClick={downloadEditorText}><Download size={16}/> Download .txt</button><button className="secondary-btn" onClick={()=>setEditorText("")}>Clear editor</button></div><p className="history-footnote">This is a basic text editor. Full DOCX/PDF layout editing and conversion are still to be implemented.</p></div> : active === "Overview" ? <div className="home-dashboard">
          <div className="home-welcome panel"><div><div className="eyebrow">WELCOME TO YOUR WORKSPACE</div><h2>Your tools are ready to use</h2><p>Choose a tool below to create codes, scan, manage documents and access QScans services.</p></div><div className="home-welcome-icon"><QrCode size={44}/></div></div>
          <div className="home-section-title"><div><h2>Everyday tools</h2><p>Open a working tool directly instead of your account history.</p></div></div>
          <div className="home-tool-grid">
            <button className="home-tool-card" onClick={()=>setActive("QR & Barcode Studio")}><span className="home-tool-icon purple"><QrCode/></span><b>QR & Barcode Creator</b><p>Create QR codes and barcodes from website links, text and identifiers.</p><span className="home-tool-action">Open creator <ArrowUpRight size={14}/></span></button>
            <button className="home-tool-card" onClick={()=>setActive("Smart Scanner")}><span className="home-tool-icon blue"><ScanLine/></span><b>Smart Scanner</b><p>Scan QR codes and supported barcodes with your camera or an uploaded image.</p><span className="home-tool-action">Open scanner <ArrowUpRight size={14}/></span></button>
            <button className="home-tool-card" onClick={()=>setActive("Documents")}><span className="home-tool-icon green"><FileText/></span><b>My Documents</b><p>Open your document workspace and manage your available files.</p><span className="home-tool-action">Open documents <ArrowUpRight size={14}/></span></button>
            <button className="home-tool-card" onClick={()=>setActive("Document Studio")}><span className="home-tool-icon amber"><Type/></span><b>Document Studio</b><p>Write and download text documents in the current editor.</p><span className="home-tool-action">Open editor <ArrowUpRight size={14}/></span></button>
          </div>
          <div className="home-section-title"><div><h2>More from QScans</h2><p>Explore the other service areas in your workspace.</p></div></div>
          <div className="home-service-grid">
            {sections.filter(group=>group.name!=="Management").flatMap(group=>group.items).filter(([name])=>!["Overview","Account History","QR & Barcode Studio","Smart Scanner","Documents","Document Studio"].includes(name)).map(([name,Icon])=><button className="home-service-link" key={name} onClick={()=>setActive(name)}><Icon size={17}/><span>{name}</span><ArrowUpRight size={14}/></button>)}
          </div>
          <div className="home-history-link"><div><b>Looking for previous activity?</b><p>Your imported scans, exports, payments and service requests are kept separately.</p></div><button className="secondary-btn" onClick={()=>setActive("Account History")}>Open account history <ArrowUpRight size={14}/></button></div>
        </div> : active === "Account History" ? <div className="history-dashboard">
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
        </div> : <FeatureWorkspace active={active} supabase={supabase} user={session.user} setActive={setActive} legacyRole={legacyRole}/>}
        <footer><span>© 2026 QScans. All rights reserved.</span><span>Privacy · Terms · Copyright & Trademark</span></footer>
      </section>
    </main>
  </div>;
}
createRoot(document.getElementById("root")).render(<App/>);