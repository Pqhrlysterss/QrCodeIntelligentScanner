import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import { LayoutDashboard, QrCode, ScanLine, FileText, Sparkles, ShieldCheck, Settings, Download, Link2, Type, Image as ImageIcon, Barcode, Menu, Search, Crown, ArrowUpRight } from "lucide-react";
import "./style.css";

function App() {
  const [active, setActive] = useState("QR & Barcode Studio");
  const [mode, setMode] = useState("qr");
  const [value, setValue] = useState("https://www.qscans.top");
  const [label, setLabel] = useState("QScans — Intelligent Scanner");
  const [qr, setQr] = useState("");
  const [barcode, setBarcode] = useState("");
  const [notice, setNotice] = useState("Create a QR code or barcode from a link, text or identifier.");
  const [fileName, setFileName] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const sections = [
    {name:"Workspace",items:[["Overview",LayoutDashboard],["QR & Barcode Studio",QrCode],["Smart Scanner",ScanLine],["Documents",FileText],["Document Studio",FileText],["Creative Studio",Sparkles]]},
    {name:"Business",items:[["Virtual Office",LayoutDashboard],["Domains & Email",Link2],["Plans & Billing",Crown]]},
    {name:"Management",items:[["Admin & Security",ShieldCheck],["Settings",Settings]]}
  ];
  const makeQr = async () => {
    try { setQr(await QRCode.toDataURL(value || " ", {width:420, margin:2, errorCorrectionLevel:"H", color:{dark:"#101a35",light:"#ffffff"}})); setBarcode(""); setNotice("QR code created. Download it as a PNG."); }
    catch { setNotice("Could not create the QR code. Check the input."); }
  };
  const makeBarcode = () => {
    try { const canvas=document.createElement("canvas"); JsBarcode(canvas, value || "QSCANS", {format:"CODE128",displayValue:true,lineColor:"#101a35",background:"#ffffff",width:2,height:100,margin:16}); setBarcode(canvas.toDataURL("image/png")); setQr(""); setNotice("Barcode created. Download it as a PNG."); }
    catch { setNotice("Barcode input is not valid for CODE128."); }
  };
  const download = () => { const src=mode==="qr"?qr:barcode; if(!src){setNotice("Create your code first.");return;} const a=document.createElement("a");a.href=src;a.download=mode==="qr"?"qscans-qr.png":"qscans-barcode.png";a.click(); };
  const onFile = (e) => { const f=e.target.files?.[0]; if(f){setFileName(f.name);setNotice("Selected "+f.name+". File-to-code conversion and document uploads require the connected backend.");} };
  const currentIcon = sections.flatMap(s=>s.items).find(x=>x[0]===active)?.[1] || LayoutDashboard;
  const ActiveIcon = currentIcon;
  return <div className="app-shell">
    <aside className={"sidebar "+(mobileNav?"show":"")}>
      <div className="brand"><div className="brand-mark"><QrCode size={23}/></div><div><b>QScans</b><small>INTELLIGENT WORKSPACE</small></div><button className="close-nav" onClick={()=>setMobileNav(false)}>×</button></div>
      <div className="workspace"><div className="avatar">Q</div><div><b>Personal workspace</b><small>Free workspace</small></div><span>⌄</span></div>
      {sections.map(section=><div className="nav-section" key={section.name}><small className="nav-label">{section.name}</small>{section.items.map(([name,Icon])=><button key={name} className={"nav-item "+(active===name?"selected":"")} onClick={()=>{setActive(name);setMobileNav(false)}}><Icon size={17}/><span>{name}</span>{name==="Plans & Billing"&&<Crown size={14} className="nav-crown"/>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="upgrade"><div className="upgrade-icon"><Sparkles size={17}/></div><b>Unlock the full workspace</b><p>Go Premium for an ad-free experience and advanced tools.</p><button onClick={()=>setActive("Plans & Billing")}>Explore plans <ArrowUpRight size={14}/></button></div><div className="profile"><div className="avatar">QP</div><div><b>QScans user</b><small>Free plan</small></div><Settings size={16}/></div></div>
    </aside>
    {mobileNav&&<button className="scrim" onClick={()=>setMobileNav(false)} aria-label="Close navigation"/>}
    <main className="main">
      <header className="topbar"><button className="menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div className="crumb">Workspace <span>/</span> <b>{active}</b></div><div className="top-actions"><div className="search"><Search size={15}/><span>Search tools...</span><kbd>⌘ K</kbd></div><span className="status-dot"/> <span className="plan-pill">FREE PLAN</span><div className="avatar small-avatar">QP</div></div></header>
      <section className="content">
        <div className="welcome-row"><div><div className="eyebrow">YOUR DIGITAL WORKSPACE</div><h1>{active==="QR & Barcode Studio"?"Create. Scan. Organise.":active}</h1><p className="subtitle">One intelligent workspace for QR codes, barcodes and your documents.</p></div><div className="welcome-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-code"><QrCode size={60}/></div><Sparkles className="art-spark" size={22}/></div></div>
        {active==="QR & Barcode Studio" ? <><div className="stats"><div className="stat-card"><span className="stat-icon purple"><QrCode/></span><div><small>QR & BARCODE STUDIO</small><b>Ready to create</b><em>Fast code generation</em></div></div><div className="stat-card"><span className="stat-icon blue"><ScanLine/></span><div><small>DAILY SCAN ALLOWANCE</small><b>5 free scans</b><em>Resets every day</em></div></div><div className="stat-card"><span className="stat-icon green"><ShieldCheck/></span><div><small>WORKSPACE SECURITY</small><b>Protected session</b><em>Secure app interface</em></div></div></div>
        <div className="studio-grid"><div className="panel create-panel"><div className="panel-heading"><div><h2>Code generator</h2><p>Turn any text or web address into a scannable code.</p></div><span className="live-tag"><i/> READY</span></div><div className="mode-tabs"><button className={mode==="qr"?"active":""} onClick={()=>{setMode("qr");setNotice("Create a QR code from a link or text.")}}><QrCode size={16}/> QR code</button><button className={mode==="barcode"?"active":""} onClick={()=>{setMode("barcode");setNotice("Create a Code 128 barcode from text or an identifier.")}}><Barcode size={16}/> Barcode</button></div><label className="field-label">CONTENT</label><div className="input-wrap"><Type size={17}/><input value={value} onChange={e=>setValue(e.target.value)} placeholder="Enter a link, text or code"/></div><div className="field-hint">Paste a website URL, plain text, contact detail or product code.</div><div className="field-row"><div><label className="field-label">CODE FORMAT</label><div className="select-like">{mode==="qr"?"QR Code · High correction":"Code 128 · Standard"} <span>⌄</span></div></div><div><label className="field-label">DISPLAY NAME</label><input className="plain-input" value={label} onChange={e=>setLabel(e.target.value)} /></div></div><div className="action-row"><button className="primary-btn" onClick={mode==="qr"?makeQr:makeBarcode}><Sparkles size={16}/> Generate {mode==="qr"?"QR code":"barcode"}</button><button className="secondary-btn" onClick={download}><Download size={16}/> Download</button></div><div className="notice"><i/> {notice}</div></div>
        <div className="panel preview-panel"><div className="panel-heading"><div><h2>Live preview</h2><p>Your generated code appears here.</p></div><span className="preview-label">PREVIEW</span></div><div className="preview-stage">{qr?<img src={qr} alt="Generated QR code"/>:barcode?<img src={barcode} alt="Generated barcode"/>:<div className="empty-code"><div><QrCode size={52}/></div><b>Your code will appear here</b><span>Enter your content and generate a code</span></div>}</div><div className="preview-footer"><span><ShieldCheck size={15}/> High quality output</span><span>PNG · Ready to save</span></div></div></div>
        <div className="panel import-panel"><div className="import-copy"><span className="import-icon"><ImageIcon/></span><div><h3>Start with a file</h3><p>Choose an image or document. File upload and document conversion will be enabled when storage services are connected.</p>{fileName&&<small className="file-name">{fileName}</small>}</div></div><label className="upload-btn"><input type="file" accept="image/*,.pdf,.doc,.docx,.txt" onChange={onFile}/><span><ImageIcon size={16}/> Choose file</span></label></div>
        </> : <div className="panel placeholder-panel"><div className="placeholder-icon"><ActiveIcon size={30}/></div><h2>{active}</h2><p>This workspace module is scaffolded in the app shell. Its production features require their respective backend services and integrations to be configured.</p><button className="secondary-btn" onClick={()=>setActive("QR & Barcode Studio")}>Return to QR & Barcode Studio</button></div>}
        <footer><span>© 2026 QScans. All rights reserved.</span><span>Privacy · Terms · Copyright & Trademark</span></footer>
      </section>
    </main>
  </div>;
}
createRoot(document.getElementById("root")).render(<App/>);