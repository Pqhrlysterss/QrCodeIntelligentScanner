import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import { QrCode, Barcode, Download, Copy, Upload, FileText, Image, Camera, Plus, Trash2, Play, Square, Save, Search, ShieldCheck, Globe, Building2, Mail, CreditCard, Sparkles, Presentation, Sheet, PenTool, Volume2 } from "lucide-react";

const card = "feature-panel";
const btn = "primary-btn";
const secondary = "secondary-btn";

function Panel({title,description,children,action}) {
  return <section className={card}><div className="feature-panel-head"><div><h2>{title}</h2>{description&&<p>{description}</p>}</div>{action}</div>{children}</section>;
}
function Field({label,...props}) { return <label className="feature-field"><span>{label}</span><input {...props}/></label>; }
function TextArea({label,...props}) { return <label className="feature-field"><span>{label}</span><textarea {...props}/></label>; }
function DownloadBlob({blob,name}) { const url=URL.createObjectURL(blob); const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }

export default function FeatureWorkspace({active,supabase,user,setActive,legacyRole="Free"}) {
  const [payload,setPayload]=useState("https://www.qscans.top");
  const [codeType,setCodeType]=useState("qr");
  const [barcodeFormat,setBarcodeFormat]=useState("CODE128");
  const [generated,setGenerated]=useState("");
  const [message,setMessage]=useState("");
  const [history,setHistory]=useState([]);
  const [file,setFile]=useState(null);
  const [rows,setRows]=useState([["Item","Quantity","Price"],["Product A","2","10"],["Product B","3","15"]]);
  const [slides,setSlides]=useState([{title:"Welcome to QScans",body:"Create a presentation for your next meeting."}]);
  const [slideIndex,setSlideIndex]=useState(0);
  const [photoUrl,setPhotoUrl]=useState("");
  const [micActive,setMicActive]=useState(false);
  const [audioLevel,setAudioLevel]=useState(0);
  const canvasRef=useRef(null);
  const artCanvasRef=useRef(null);
  const artDrawing=useRef(false);
  const [artColor,setArtColor]=useState("#263b70");
  const audioRef=useRef(null);
  const audioFrame=useRef(null);

  useEffect(()=>{setMessage("");setGenerated("");setFile(null);},[active]);
  useEffect(()=>{return()=>{if(audioFrame.current)cancelAnimationFrame(audioFrame.current);if(audioRef.current){audioRef.current.getTracks().forEach(t=>t.stop());}};},[]);

  const generate=async()=>{
    setMessage("");
    try {
      if(!payload.trim()) throw new Error("Enter text or a link first.");
      if(codeType==="qr") setGenerated(await QRCode.toDataURL(payload,{width:640,margin:2,errorCorrectionLevel:"H"}));
      else { const canvas=document.createElement("canvas");JsBarcode(canvas,payload,{format:barcodeFormat,width:3,height:120,displayValue:true,margin:12});setGenerated(canvas.toDataURL("image/png")); }
      setMessage("Your code is ready to download.");
    } catch(e){setMessage(e.message||"Could not generate this code. Check the content and barcode format.");}
  };
  const downloadGenerated=()=>{if(!generated)return;const a=document.createElement("a");a.href=generated;a.download=codeType==="qr"?"qscans-qr.png":"qscans-barcode.png";a.click();};
  const loadHistory=async()=>{
    if(!supabase||!user){setMessage("Sign in to view saved scan history.");return;}
    const {data,error}=await supabase.from("qscans_scan_events").select("id,event_type,source,metadata,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);
    if(error)setMessage("History could not be loaded: "+error.message);else setHistory(data||[]);
  };
  useEffect(()=>{if(active==="Scan History")loadHistory();},[active,user?.id]);

  const importCsv=async e=>{const f=e.target.files?.[0];if(!f)return;const text=await f.text();setRows(text.split(/\r?\n/).filter(Boolean).map(line=>line.split(",")));};
  const exportCsv=()=>DownloadBlob(new Blob([rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n")],{type:"text/csv"}),"qscans-sheet.csv");
  const updateCell=(r,c,v)=>setRows(prev=>prev.map((row,ri)=>ri===r?row.map((cell,ci)=>ci===c?v:cell):row));
  const startSound=async()=>{
    try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});audioRef.current=stream;const ctx=new AudioContext();const analyser=ctx.createAnalyser();analyser.fftSize=256;ctx.createMediaStreamSource(stream).connect(analyser);const data=new Uint8Array(analyser.frequencyBinCount);setMicActive(true);const tick=()=>{analyser.getByteFrequencyData(data);setAudioLevel(Math.round(data.reduce((a,b)=>a+b,0)/data.length));audioFrame.current=requestAnimationFrame(tick);};tick();}
    catch(e){setMessage("Microphone unavailable. Allow microphone access and try again.");}
  };
  const stopSound=()=>{if(audioFrame.current)cancelAnimationFrame(audioFrame.current);audioRef.current?.getTracks().forEach(t=>t.stop());audioRef.current=null;setMicActive(false);setAudioLevel(0);};
  const uploadPhoto=e=>{const f=e.target.files?.[0];if(!f)return;const url=URL.createObjectURL(f);setPhotoUrl(url);};
  const drawPassport=()=>{const c=canvasRef.current;if(!c||!photoUrl)return;const img=new window.Image();img.onload=()=>{c.width=413;c.height=531;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);const scale=Math.max(c.width/img.width,c.height/img.height);const w=img.width*scale,h=img.height*scale;x.drawImage(img,(c.width-w)/2,(c.height-h)/2,w,h);};img.src=photoUrl;};
  useEffect(()=>{drawPassport();},[photoUrl]);

  if(active==="QR & Barcode Studio") return <div className="feature-workspace">
    <div className="feature-hero"><div><span className="eyebrow">CREATE • CUSTOMISE • EXPORT</span><h1>QR & Barcode Creator</h1><p>Generate downloadable QR codes and common retail or logistics barcodes from links, text and identifiers.</p></div><QrCode size={42}/></div>
    <Panel title="Create a code" description="Choose a format and enter the content to encode.">
      <div className="feature-controls"><label className="feature-field"><span>Code type</span><select value={codeType} onChange={e=>{setCodeType(e.target.value);setGenerated("");}}><option value="qr">QR Code</option><option value="barcode">Barcode</option></select></label>{codeType==="barcode"&&<label className="feature-field"><span>Barcode format</span><select value={barcodeFormat} onChange={e=>setBarcodeFormat(e.target.value)}>{["CODE128","CODE39","EAN13","EAN8","UPC","ITF14","ITF"].map(x=><option key={x}>{x}</option>)}</select></label>}</div>
      <TextArea label="Website link, text, reference or product code" rows={4} value={payload} onChange={e=>setPayload(e.target.value)} placeholder="Enter the content to encode"/>
      <div className="feature-actions"><button className={btn} onClick={generate}><QrCode size={16}/> Generate {codeType==="qr"?"QR code":"barcode"}</button>{generated&&<button className={secondary} onClick={downloadGenerated}><Download size={16}/> Download PNG</button>}</div>
      {generated&&<div className="feature-preview"><img src={generated} alt="Generated code"/><small>{payload}</small></div>}
      {message&&<p className="feature-message">{message}</p>}
    </Panel>
    <div className="feature-info-grid"><div><QrCode/><b>QR codes</b><p>Encode website URLs, plain text, contact details and other text payloads.</p></div><div><Barcode/><b>Barcodes</b><p>Create supported Code 128, Code 39, EAN and ITF formats.</p></div><div><Download/><b>PNG export</b><p>Download generated codes for documents, labels and print layouts.</p></div></div>
  </div>;

  if(active==="Scan History") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">YOUR ACTIVITY</span><h1>Scan History</h1><p>Review scans recorded in your QScans account.</p></div><button className={secondary} onClick={loadHistory}><Search size={15}/> Refresh</button></div><Panel title="Recent scan events">{message&&<p className="feature-message">{message}</p>}{history.length?history.map(item=><div className="feature-list-row" key={item.id}><div><b>{item.event_type||"Scan event"}</b><p>{item.source||"Source not recorded"} · {JSON.stringify(item.metadata||{})}</p><small>{new Date(item.created_at).toLocaleString()}</small></div></div>):<div className="feature-empty">No scan events are currently available for this account.</div>}</Panel></div>;

  if(active==="Document Scanner") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">CAPTURE & PREPARE</span><h1>Document Scanner</h1><p>Upload a document image, preview it, and save a cleaned copy. Camera capture is available on supported devices.</p></div><Camera size={42}/></div><Panel title="Scan or upload a document"><label className="feature-upload"><Upload/><b>Select an image or take a photo</b><span>JPG, PNG or WEBP</span><input type="file" accept="image/*" capture="environment" onChange={e=>{const f=e.target.files?.[0];if(f)setFile({name:f.name,url:URL.createObjectURL(f)});}}/></label>{file&&<div className="feature-preview"><img src={file.url} alt="Document preview"/><p>{file.name}</p><button className={secondary} onClick={async()=>{const response=await fetch(file.url);const blob=await response.blob();DownloadBlob(blob,"scanned-document.png");}}>Download image</button></div>}</Panel><p className="feature-message">Automatic edge detection, OCR text extraction and physical scanner driver support are not connected yet.</p></div>;

  if(active==="Spreadsheet Studio") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">TABLES & DATA</span><h1>Spreadsheet Studio</h1><p>Edit cells, import CSV files and export your worksheet.</p></div><Sheet size={42}/></div><Panel title="Worksheet" action={<div className="feature-actions"><label className={secondary+" file-button"}>Import CSV<input type="file" accept=".csv,text/csv" onChange={importCsv}/></label><button className={btn} onClick={exportCsv}><Download size={15}/> Export CSV</button></div>}><div className="feature-table-wrap"><table className="feature-table"><tbody>{rows.map((row,r)=><tr key={r}>{row.map((cell,c)=><td key={c}><input aria-label={"Cell "+r+","+c} value={cell} onChange={e=>updateCell(r,c,e.target.value)}/></td>)}</tr>)}</tbody></table></div><button className={secondary} onClick={()=>setRows(p=>[...p,Array(p[0]?.length||3).fill("")])}><Plus size={15}/> Add row</button></Panel></div>;

  if(active==="Slide Studio") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">PRESENTATION WORKSPACE</span><h1>Slide Studio</h1><p>Create and organise presentation slide content.</p></div><Presentation size={42}/></div><Panel title={"Slide "+(slideIndex+1)+" of "+slides.length} action={<div className="feature-actions"><button className={secondary} onClick={()=>{setSlides(p=>[...p,{title:"New slide",body:"Add your content here."}]);setSlideIndex(slides.length);}}><Plus size={15}/> Add slide</button><button className={btn} onClick={()=>DownloadBlob(new Blob([slides.map((s,i)=>"SLIDE "+(i+1)+"\n"+s.title+"\n"+s.body).join("\n\n")],{type:"text/plain"}),"qscans-presentation.txt")}><Download size={15}/> Export outline</button></div>}><div className="feature-slide-nav">{slides.map((s,i)=><button className={slideIndex===i?"selected":""} key={i} onClick={()=>setSlideIndex(i)}>Slide {i+1}</button>)}</div><Field label="Slide title" value={slides[slideIndex]?.title||""} onChange={e=>setSlides(p=>p.map((s,i)=>i===slideIndex?{...s,title:e.target.value}:s))}/><TextArea label="Slide content" rows={7} value={slides[slideIndex]?.body||""} onChange={e=>setSlides(p=>p.map((s,i)=>i===slideIndex?{...s,body:e.target.value}:s))}/></Panel><p className="feature-message">PPTX layout, themes, animations and speaker notes are not yet implemented.</p></div>;

  if(active==="Passport Photo Creator") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">IDENTITY PHOTO TOOL</span><h1>Passport Photo Creator</h1><p>Upload a portrait and prepare a standard 413 × 531 pixel photo.</p></div><Image size={42}/></div><Panel title="Prepare passport photo"><label className="feature-upload"><Upload/><b>Upload portrait photo</b><span>Choose a JPG or PNG image</span><input type="file" accept="image/*" onChange={uploadPhoto}/></label>{photoUrl&&<div className="feature-preview"><canvas ref={canvasRef}/><button className={btn} onClick={()=>{const a=document.createElement("a");a.download="qscans-passport-photo.png";a.href=canvasRef.current.toDataURL("image/png");a.click();}}><Download size={15}/> Download photo</button></div>}</Panel><p className="feature-message">This tool does not certify compliance with any passport authority's biometric or photo rules. Check the destination authority's requirements.</p></div>;

  if(active==="Sound Detector") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">MICROPHONE ANALYSIS</span><h1>Sound Detector</h1><p>Measure live microphone sound level locally in your browser.</p></div><Volume2 size={42}/></div><Panel title="Live sound level"><div className="sound-meter"><div style={{width:Math.min(100,audioLevel/2.55)+"%"}}/></div><strong>{audioLevel}% relative audio level</strong><div className="feature-actions">{!micActive?<button className={btn} onClick={startSound}><Play size={15}/> Start microphone</button>:<button className={secondary} onClick={stopSound}><Square size={15}/> Stop</button>}</div>{message&&<p className="feature-message">{message}</p>}</Panel></div>;

  if(active==="Creative Studio"||active==="Vecta Studio") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">DESIGN WORKSPACE</span><h1>{active==="Vecta Studio"?"Vecta Vector Studio":"Creative Studio"}</h1><p>{active==="Vecta Studio"?"Create vector-style artwork using drawing tools and export it.":"Create a freehand design, sketch or visual note and export it as an image."}</p></div><PenTool size={42}/></div><Panel title="Design canvas" description="Choose a colour and draw with your mouse, pen or touchscreen."><div className="feature-actions"><label className="feature-field"><span>Stroke colour</span><input type="color" value={artColor} onChange={e=>setArtColor(e.target.value)}/></label><button className={secondary} onClick={()=>{const c=artCanvasRef.current;c?.getContext("2d").clearRect(0,0,c.width,c.height);}}>Clear canvas</button><button className={btn} onClick={()=>{const c=artCanvasRef.current;const a=document.createElement("a");a.download="qscans-design.png";a.href=c.toDataURL("image/png");a.click();}}><Download size={15}/> Export PNG</button></div><canvas ref={artCanvasRef} width={1000} height={600} className="feature-art-canvas" onPointerDown={e=>{const c=artCanvasRef.current;const r=c.getBoundingClientRect();const ctx=c.getContext("2d");ctx.beginPath();ctx.moveTo((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height);ctx.strokeStyle=artColor;ctx.lineWidth=5;ctx.lineCap="round";artDrawing.current=true;c.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(!artDrawing.current)return;const c=artCanvasRef.current;const r=c.getBoundingClientRect();const ctx=c.getContext("2d");ctx.lineTo((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height);ctx.stroke();}} onPointerUp={()=>{artDrawing.current=false;}} onPointerCancel={()=>{artDrawing.current=false;}}/></Panel><p className="feature-message">This is a starter drawing canvas, not yet a professional vector editor with layers, bezier paths, typography, CMYK prepress or CorelDRAW compatibility.</p></div>;
  const pages={
    "Business Services":["Verified Business Services","Browse service categories, review provider details and submit an enquiry.","Company registration, tax and legal assistance, branding and business operations."],
    "Service Requests":["Service Requests","Track requests you submit to QScans and service providers.","New requests should include a clear service category, contact details and supporting documents."],
    "Domains & Email":["Domains & Business Email","Plan your domain and professional email requirements.","Domain availability checks, registration and mailbox provisioning require a connected registrar or email provider."],
    "Virtual Numbers":["Virtual Numbers","Explore business phone-number requirements.","Number availability and activation require a supported telecom provider."],
    "Global Virtual Office":["Global Virtual Office","Explore virtual office locations and business address services.","Review provider, location, inclusions and service terms before requesting activation."],
    "Virtual Office Plan":["Virtual Office Plans","Compare virtual office service packages.","Plan prices and inclusions must be confirmed with the provider before payment."],
    "Virtual Office Marketplace":["Virtual Office Marketplace","Browse provider listings and office services.","Provider listings need verification before they are advertised as verified."],
    "Submit Office Documents":["Submit Office Documents","Prepare documents for a virtual office provider.","Only submit documents to a provider after confirming its identity and document requirements."],
    "Plans & Billing":["Plans & Billing","Review your QScans plan and payment status.","Premium access is granted only after a verified payment-provider webhook confirms the subscription."],
    "Compliance":["Compliance Centre","Review privacy, security and data-protection information.","Access privacy notices, data-subject rights and security contact information."],
    "About Us":["About QR Code Intelligent Scanner","Tools for QR and barcode workflows, document handling and business services.","QScans brings scanning, code generation and productivity workflows into one workspace."],
    "FAQ":["Frequently Asked Questions","Find guidance for the main QScans tools.","Use the scanner to read codes, or the creator to generate codes from text and links."],
    "Terms of Service":["Terms of Service","Review the terms governing use of QScans.","Use the service lawfully and only upload files you are authorised to process."],
    "Refund Policy":["Refund Policy","Review subscription and service refund terms before purchasing.","Purchases and provider services are subject to the applicable terms presented at checkout."],
    "Privacy Policy":["Privacy Policy","Learn how account and uploaded information is handled.","Do not upload sensitive documents unless required and you trust the service recipient."],
    "Copyright & Trademark":["Copyright & Trademark","Information about QScans intellectual property and third-party rights.","QR standards, open-source libraries, trademarks and third-party materials remain with their respective owners."],
    "Contact Us":["Contact QScans","Send an enquiry to the QScans team.","Include the page, feature and error message when reporting a technical issue."],
    "Settings":["Account Settings","Manage your account preferences and session.","Authentication and profile information are managed through your signed-in account."],
    "Admin & Security":["Admin & Security","Administrative tools and security review.","Only authorised administrators should manage users, permissions and platform configuration."]
  };
  const [title,desc,detail]=pages[active]||[active,"QScans workspace","This feature is being connected to its production workflow."];
  return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">QSCANS WORKSPACE</span><h1>{title}</h1><p>{desc}</p></div><Sparkles size={42}/></div><Panel title="Workspace information" description={detail}><div className="feature-info-grid"><div><ShieldCheck/><b>Account-aware</b><p>Available within your authenticated QScans workspace.</p></div><div><FileText/><b>Request preparation</b><p>Prepare the information and documents required for the selected service.</p></div><div><Globe/><b>Provider integration</b><p>External activation requires a verified provider connection.</p></div></div>{active==="Plans & Billing"&&<p className="feature-message">No payment has been initiated from this screen. Checkout and entitlement activation must be connected to the live Stripe, PawaPay or LencoPay backend.</p>}{active==="Admin & Security"&&legacyRole.toLowerCase()!=="admin"&&<p className="feature-message">Your account does not have administrator privileges.</p>}{active==="Contact Us"&&<TextArea label="Your message" rows={5} placeholder="Describe your question or issue..."/>}{active==="Contact Us"&&<button className={btn} onClick={()=>setMessage("Please connect the QScans support email or ticket endpoint to send this message.")}>Prepare enquiry</button>}</Panel></div>;
}
