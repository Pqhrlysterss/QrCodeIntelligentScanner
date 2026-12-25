import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Copy, StopCircle, ExternalLink, Upload, Link2, QrCode, Download, ShieldCheck, AlertTriangle, History, RefreshCw, X, CheckCircle2, ScanLine, Image as ImageIcon } from "lucide-react";
import { consumeFreeAction, freeLimitMessage } from "./freeUsage.js";

const FORMATS = ["qr_code", "code_128", "code_39", "ean_13", "ean_8", "upc_a", "upc_e", "pdf417", "data_matrix", "aztec"];
const HISTORY_KEY = "qscans-link-scan-history-v1";
const safeHttpUrl = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : "https://" + raw);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch { return null; }
};

export default function SmartScanner({ supabase, user, isFreePlan = true }) {
  const [stream, setStream] = useState(null);
  const [result, setResult] = useState("");
  const [manual, setManual] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [imageBusy, setImageBusy] = useState(false);
  const [qrData, setQrData] = useState("");
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState("scan");
  const videoRef = useRef(null);
  const fileRef = useRef(null);
  const detectorRef = useRef(null);
  const stopRef = useRef(false);

  useEffect(() => {
    try { setHistory(JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]").slice(0, 8)); } catch { setHistory([]); }
  }, []);

  const saveHistory = useCallback((value, source, format = "unknown") => {
    const item = { value, source, format, createdAt: new Date().toISOString() };
    setHistory(old => {
      const next = [item, ...old.filter(x => x.value !== value)].slice(0, 8);
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const recordScan = useCallback(async (value, source, format = "unknown") => {
    const quota = consumeFreeAction(isFreePlan, user?.id || "visitor");
    if (!quota.allowed) { setError(freeLimitMessage()); return false; }
    setResult(value);
    setManual(value);
    setError("");
    setNotice("Code decoded successfully. Check the destination before opening it.");
    saveHistory(value, source, format);
    if (supabase && user) {
      const { error: saveError } = await supabase.from("qscans_scan_events").insert({
        user_id: user.id, event_type: source === "camera" ? "camera_scan" : source === "uploaded_image" ? "image_scan" : "manual_scan",
        source, metadata: { value, format }
      });
      if (saveError) setError("Decoded successfully, but cloud scan history could not be saved: " + saveError.message);
    }
    return true;
  }, [isFreePlan, user, supabase, saveHistory]);

  const stop = useCallback(() => {
    stopRef.current = true;
    if (stream) stream.getTracks().forEach(track => track.stop());
    setStream(null);
  }, [stream]);

  useEffect(() => {
    if (!stream || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = stream;
    video.play().catch(() => setError("Camera preview could not start. Check browser permissions."));
    stopRef.current = false;
    let timer;
    let busy = false;
    const detector = detectorRef.current;
    const detect = async () => {
      if (stopRef.current || !detector) return;
      if (!busy && video.readyState >= 2) {
        busy = true;
        try {
          const codes = await detector.detect(video);
          if (codes.length && codes[0].rawValue) {
            stop();
            await recordScan(codes[0].rawValue, "camera", codes[0].format || "unknown");
            return;
          }
        } catch { /* keep the camera running while the user adjusts the code */ }
        busy = false;
      }
      if (!stopRef.current) timer = window.setTimeout(detect, 300);
    };
    timer = window.setTimeout(detect, 300);
    return () => {
      stopRef.current = true;
      if (timer) window.clearTimeout(timer);
      stream.getTracks().forEach(track => track.stop());
    };
  }, [stream, recordScan, stop]);

  const start = async () => {
    setError(""); setNotice(""); setResult("");
    if (!("BarcodeDetector" in window)) {
      setError("Live QR/barcode detection is not supported by this browser. Use a recent Chrome or Edge browser, or upload an image.");
      return;
    }
    try {
      detectorRef.current = new window.BarcodeDetector({ formats: FORMATS });
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access requires HTTPS and a supported browser.");
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }));
    } catch (e) { setError(e.message || "Camera permission was denied."); }
  };

  const scanImage = async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Choose a PNG, JPG, WebP or other supported image."); return; }
    if (!("BarcodeDetector" in window) || !window.createImageBitmap) {
      setError("Image decoding is not supported by this browser. Try a recent Chrome or Edge browser.");
      return;
    }
    setImageBusy(true); setError(""); setNotice("");
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const detector = new window.BarcodeDetector({ formats: FORMATS });
        const codes = await detector.detect(bitmap);
        if (!codes.length || !codes[0].rawValue) setError("No supported QR code or barcode was found. Try a clearer, uncropped image.");
        else await recordScan(codes[0].rawValue, "uploaded_image", codes[0].format || "unknown");
      } finally { bitmap.close(); }
    } catch (e) { setError("Could not scan this image: " + (e.message || "unsupported image format")); }
    finally { setImageBusy(false); }
  };

  const checkManual = async () => {
    const value = manual.trim();
    if (!value) { setError("Paste a URL or text first."); return; }
    await recordScan(value, "manual", "text");
  };
  const copyValue = async value => {
    try { await navigator.clipboard.writeText(value); setNotice("Copied to clipboard."); setError(""); }
    catch { setError("Clipboard access was blocked. Select the result and copy it manually."); }
  };
  const url = safeHttpUrl(result || manual);
  const isLink = Boolean(url);
  const linkWarnings = url ? [
    url.protocol !== "https:" ? "This address does not use HTTPS encryption." : "",
    url.hostname.includes("xn--") ? "This address contains an internationalised domain name. Check for lookalike characters." : "",
    url.hostname.split(".").length > 4 ? "This address uses several subdomains. Confirm the domain carefully." : ""
  ].filter(Boolean) : [];
  const createQr = async () => {
    const value = manual.trim();
    if (!value) { setError("Enter a link or text to create a QR code."); return; }
    try {
      const QRCode = await import("qrcode");
      setQrData(await QRCode.toDataURL(value, { width: 360, margin: 2, errorCorrectionLevel: "H" }));
      setTab("create"); setError(""); setNotice("QR code generated. Download it as a PNG.");
    } catch (e) { setError("QR creation failed: " + (e.message || "Please try again.")); }
  };
  const downloadQr = () => {
    if (!qrData) return;
    const a = document.createElement("a"); a.href = qrData; a.download = "qscans-qr-code.png"; a.click();
  };
  const clear = () => { setResult(""); setManual(""); setNotice(""); setError(""); };

  const styles = {
    page: { color: "#172b4d", width: "100%", maxWidth: 1180, margin: "0 auto" },
    banner: { minHeight: 118, borderRadius: 16, padding: "24px 30px", color: "#fff", background: "linear-gradient(105deg,#132b53 0%,#1465bd 58%,#18a8df 100%)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, overflow: "hidden", position: "relative" },
    card: { background: "#fff", border: "1px solid #e3eaf2", borderRadius: 16, padding: 22, boxShadow: "0 5px 20px rgba(25,53,88,.045)" },
    btn: { border: "1px solid #d8e1ec", borderRadius: 9, padding: "10px 14px", background: "#fff", color: "#203955", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 650, cursor: "pointer" },
    primary: { border: 0, borderRadius: 9, padding: "11px 16px", background: "#1558a6", color: "#fff", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, cursor: "pointer" },
    textarea: { width: "100%", minHeight: 94, resize: "vertical", border: "1px solid #dbe3ed", borderRadius: 10, padding: 13, font: "14px/1.5 inherit", outlineColor: "#2e73bd", boxSizing: "border-box" }
  };

  return <div style={styles.page} className="qscans-scan-link">
    <header style={styles.banner}>
      <div style={{position:"relative",zIndex:1}}>
        <div style={{fontSize:12,fontWeight:800,letterSpacing:".14em",opacity:.85}}>QR DOCX INTELLIGENT TECHNOLOGY</div>
        <h1 style={{fontSize:"clamp(25px,3vw,34px)",margin:"8px 0 5px",color:"#fff"}}>Scan a link</h1>
        <p style={{margin:0,opacity:.9,fontSize:14}}>Scan QR codes and barcodes, inspect links, and create your own QR code.</p>
      </div>
      <div aria-hidden="true" style={{opacity:.24,marginRight:24}}><ShieldCheck size={76}/></div>
    </header>

    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap",margin:"16px 0 22px"}}>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button style={{...styles.btn,...(tab==="scan"?{background:"#e8f1ff",borderColor:"#b9d1f1",color:"#164f91"}:{})}} onClick={()=>setTab("scan")}><ScanLine size={15}/> Scan a code</button>
        <button style={{...styles.btn,...(tab==="create"?{background:"#e8f1ff",borderColor:"#b9d1f1",color:"#164f91"}:{})}} onClick={()=>setTab("create")}><QrCode size={15}/> Create QR code</button>
        <button style={{...styles.btn,...(tab==="history"?{background:"#e8f1ff",borderColor:"#b9d1f1",color:"#164f91"}:{})}} onClick={()=>setTab("history")}><History size={15}/> Scan history</button>
      </div>
      <span style={{fontSize:12,color:"#66788e"}}>Check the displayed destination before opening it.</span>
    </div>

    {tab==="scan" && <div style={{display:"grid",gridTemplateColumns:"minmax(0,1.1fr) minmax(290px,.9fr)",gap:18,alignItems:"start"}}>
      <section style={styles.card}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginBottom:16}}>
          <div><h2 style={{margin:"0 0 4px",fontSize:20}}>Scan with your camera</h2><p style={{margin:0,color:"#687b91",fontSize:13}}>Allow camera access and point it at a QR code or supported barcode.</p></div>
          <Camera size={23} color="#2468ad"/>
        </div>
        <div style={{background:"#f2f6fb",border:"1px dashed #b9c9db",borderRadius:12,minHeight:210,display:"grid",placeItems:"center",overflow:"hidden"}}>
          {stream ? <video ref={videoRef} autoPlay playsInline muted style={{width:"100%",maxHeight:330,objectFit:"cover"}}/> : <div style={{textAlign:"center",padding:25,color:"#60758d"}}><ScanLine size={52}/><b style={{display:"block",marginTop:10,color:"#284462"}}>Camera scanner ready</b><span style={{fontSize:13}}>Your camera preview will appear here.</span></div>}
        </div>
        <div style={{display:"flex",gap:9,flexWrap:"wrap",marginTop:14}}>
          {!stream ? <button style={styles.primary} onClick={start}><Camera size={16}/> Scan with the camera</button> : <button style={styles.btn} onClick={stop}><StopCircle size={16}/> Stop camera</button>}
          <button style={styles.btn} onClick={()=>fileRef.current?.click()} disabled={imageBusy}><Upload size={16}/>{imageBusy?"Scanning image…":"Upload a QR image"}</button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={scanImage}/>
        </div>
        <p style={{fontSize:12,color:"#71839a",margin:"12px 0 0"}}>Camera scanning requires HTTPS and browser support for BarcodeDetector. Image decoding is supported in compatible Chrome and Edge browsers.</p>
      </section>

      <section style={styles.card}>
        <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:14}}><Link2 color="#2468ad"/><div><h2 style={{margin:0,fontSize:20}}>Paste a link or some text</h2><p style={{margin:"4px 0 0",fontSize:13,color:"#687b91"}}>Inspect a QR destination or save text as a scan result.</p></div></div>
        <textarea style={styles.textarea} value={manual} onChange={e=>setManual(e.target.value)} placeholder="Paste a link or some text"/>
        <div style={{display:"flex",gap:9,flexWrap:"wrap",marginTop:12}}>
          <button style={styles.primary} onClick={checkManual}>Check</button>
          <button style={styles.btn} onClick={createQr}><QrCode size={15}/> Create QR code</button>
          <button style={styles.btn} onClick={clear}><X size={15}/> Clear</button>
        </div>
        {result && <div style={{marginTop:18,padding:14,borderRadius:11,background:"#f7f9fc",border:"1px solid #e2e9f1"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,fontWeight:750,marginBottom:8}}>{isLink?<Link2 size={16}/>:<CheckCircle2 size={16}/>} {isLink?"Link detected":"Text result"}</div>
          <p style={{overflowWrap:"anywhere",fontSize:13,margin:"0 0 12px",color:"#304760"}}>{result}</p>
          {isLink && <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <button style={styles.btn} onClick={()=>copyValue(url.href)}><Copy size={14}/> Copy link</button>
            <a href={url.href} target="_blank" rel="noopener noreferrer" style={{...styles.primary,textDecoration:"none"}}><ExternalLink size={14}/> Open link</a>
          </div>}
          {isLink && <div style={{marginTop:12,padding:11,borderRadius:9,background:linkWarnings.length?"#fff8e8":"#edf8f1",color:linkWarnings.length?"#875b12":"#256340",fontSize:12}}>
            {linkWarnings.length?<><b><AlertTriangle size={13} style={{verticalAlign:"middle"}}/> Link checks to review</b><ul style={{margin:"6px 0 0",paddingLeft:18}}>{linkWarnings.map((w,i)=><li key={i}>{w}</li>)}</ul></>:<><b><ShieldCheck size={14} style={{verticalAlign:"middle"}}/> Basic format checks passed</b><div style={{marginTop:4}}>This only checks the URL format and visible address. It does not prove the website is safe.</div></>}
          </div>}
        </div>}
      </section>
    </div>}

    {tab==="create" && <section style={{...styles.card,maxWidth:760,margin:"0 auto"}}>
      <h2 style={{margin:"0 0 6px",fontSize:21}}>Create a QR code</h2><p style={{margin:"0 0 15px",color:"#687b91",fontSize:13}}>Enter any link or text in the scanner panel, then generate a high-correction QR code.</p>
      {qrData ? <div style={{textAlign:"center"}}><img src={qrData} alt="Generated QR code" style={{width:"min(100%,320px)",height:"auto"}}/><div style={{marginTop:12}}><button style={styles.primary} onClick={downloadQr}><Download size={15}/> Download PNG</button></div></div> : <div style={{textAlign:"center",padding:34,color:"#72849a",background:"#f6f8fb",borderRadius:12}}><QrCode size={48}/><p>Your QR code will appear here.</p><button style={styles.btn} onClick={()=>setTab("scan")}>Enter content</button></div>}
    </section>}

    {tab==="history" && <section style={styles.card}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><div><h2 style={{margin:"0 0 4px",fontSize:21}}>Recent scans</h2><p style={{margin:0,color:"#687b91",fontSize:13}}>Recent results saved on this device.</p></div><button style={styles.btn} onClick={()=>{setHistory([]);localStorage.removeItem(HISTORY_KEY);}}><X size={14}/> Clear history</button></div>
      {history.length ? history.map((item,i)=><div key={item.createdAt+i} style={{padding:"13px 0",borderBottom:"1px solid #e8edf3",display:"flex",justifyContent:"space-between",gap:12,alignItems:"center"}}><div style={{minWidth:0}}><b style={{fontSize:13,display:"block",overflowWrap:"anywhere"}}>{item.value}</b><small style={{color:"#77899e"}}>{item.source.replace("_"," ")} · {new Date(item.createdAt).toLocaleString()}</small></div><button style={styles.btn} onClick={()=>{setResult(item.value);setManual(item.value);setTab("scan");}}><RefreshCw size={13}/> Use</button></div>) : <p style={{padding:24,textAlign:"center",color:"#75869b"}}>No recent scans yet. Scan a code or paste text to get started.</p>}
    </section>}

    {(error||notice) && <div role="status" aria-live="polite" style={{marginTop:16,padding:13,borderRadius:10,background:error?"#fff0f0":"#edf7f0",color:error?"#982c37":"#23623b",fontSize:13}}>{error||notice}</div>}
    <div style={{display:"flex",gap:10,alignItems:"center",marginTop:18,color:"#72849a",fontSize:12}}><ShieldCheck size={15}/> Never enter passwords or payment details after scanning an unfamiliar QR code. A format check is not a security certification.</div>
  </div>;
}
