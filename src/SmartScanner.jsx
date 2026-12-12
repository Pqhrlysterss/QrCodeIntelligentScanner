import React, { useEffect, useRef, useState } from "react";
import { Camera, Copy, StopCircle, Type, ExternalLink } from "lucide-react";
import { consumeFreeAction, freeLimitMessage } from "./freeUsage.js";

export default function SmartScanner({ supabase, user, isFreePlan = true }) {
  const [stream, setStream] = useState(null);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");
  const [imageBusy, setImageBusy] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    if (!stream || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = stream;
    video.play().catch(() => setError("Camera preview could not start. Check browser permissions."));
    let stopped = false;
    let timer;
    const detector = "BarcodeDetector" in window
      ? new window.BarcodeDetector({ formats: ["qr_code", "code_128", "code_39", "ean_13", "ean_8", "upc_a", "upc_e", "pdf417", "data_matrix", "aztec"] })
      : null;
    const detect = async () => {
      if (stopped) return;
      if (!detector) {
        setError("Live barcode detection is not supported in this browser. Try Chrome or Edge, or enter the result manually.");
        return;
      }
      if (video.readyState >= 2) {
        try {
          const codes = await detector.detect(video);
          if (codes.length && codes[0].rawValue) {
            const quota = consumeFreeAction(isFreePlan,user?.id||"visitor");
            if (!quota.allowed) { setError(freeLimitMessage()); stop(); return; }
            const value = codes[0].rawValue;
            setResult(value);
            if (supabase && user) {
              const { error: saveError } = await supabase.from("qscans_scan_events").insert({
                user_id: user.id,
                event_type: "camera_scan",
                source: "camera",
                metadata: { value, format: codes[0].format || "unknown" }
              });
              if (saveError) setError("Code detected, but its scan history could not be saved: " + saveError.message);
            }
            stop();
            return;
          }
        } catch {
          setError("The camera could not read this code. Adjust the angle or lighting and try again.");
        }
      }
      timer = window.setTimeout(detect, 350);
    };
    const stop = () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    };
    timer = window.setTimeout(detect, 350);
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      stream.getTracks().forEach(track => track.stop());
    };
  }, [stream, supabase, user, isFreePlan]);

  const start = async () => {
    setError("");
    setResult("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access requires HTTPS and a supported browser.");
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }));
    } catch (e) {
      setError(e.message || "Camera permission was denied.");
    }
  };
  const stop = () => {
    if (stream) stream.getTracks().forEach(track => track.stop());
    setStream(null);
  };
  const scanImage = async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Choose an image file."); return; }
    if (!("BarcodeDetector" in window) || !window.createImageBitmap) {
      setError("Image scanning is not supported in this browser. Try a recent version of Chrome or Edge.");
      return;
    }
    setImageBusy(true);
    setError("");
    try {
      const bitmap = await window.createImageBitmap(file);
      try {
        const detector = new window.BarcodeDetector({ formats: ["qr_code", "code_128", "code_39", "ean_13", "ean_8", "upc_a", "upc_e", "pdf417", "data_matrix", "aztec"] });
        const codes = await detector.detect(bitmap);
        if (!codes.length || !codes[0].rawValue) {
          setError("No supported QR code or barcode was found in this image.");
        } else {
          const quota = consumeFreeAction(isFreePlan,user?.id||"visitor");
          if (!quota.allowed) { setError(freeLimitMessage()); return; }
          const value = codes[0].rawValue;
          setResult(value);
          if (supabase && user) {
            const { error: saveError } = await supabase.from("qscans_scan_events").insert({
              user_id: user.id, event_type: "image_scan", source: "uploaded_image",
              metadata: { value, format: codes[0].format || "unknown", file_name: file.name }
            });
            if (saveError) setError("Code detected, but its scan history could not be saved: " + saveError.message);
          }
        }
      } finally { bitmap.close(); }
    } catch (e) {
      setError("Could not scan this image: " + (e.message || "unsupported image format"));
    } finally { setImageBusy(false); }
  };
  const saveManual = async () => {
    const value = manual.trim();
    if (!value) return;
    const quota = consumeFreeAction(isFreePlan,user?.id||"visitor");
    if (!quota.allowed) { setError(freeLimitMessage()); return; }
    setResult(value);
    setError("");
    if (supabase && user) {
      const { error: saveError } = await supabase.from("qscans_scan_events").insert({
        user_id: user.id, event_type: "manual_scan", source: "manual", metadata: { value }
      });
      if (saveError) setError("Result shown, but it could not be saved: " + saveError.message);
    }
  };
  const scannedLink = (() => {
    const candidate = String(result || "").trim();
    if (!candidate) return "";
    try {
      const parsed = new URL(candidate);
      return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : "";
    } catch {
      if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s]*)?$/i.test(candidate)) {
        try { return new URL("https://" + candidate).href; } catch { return ""; }
      }
      return "";
    }
  })();
  const copyValue = async value => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else {
        const field = document.createElement("textarea");
        field.value = value; document.body.appendChild(field); field.select();
        document.execCommand("copy"); field.remove();
      }
      setError("");
    } catch { setError("Copy was blocked by the browser. Select the scanned content and copy it manually."); }
  };
  const openScannedLink = () => {
    if (!scannedLink) return;
    window.open(scannedLink, "_blank", "noopener,noreferrer");
  };
  return <div className="panel module-panel">
    <div className="panel-heading"><div><h2>Smart QR & barcode scanner</h2><p>Scan supported QR codes and barcodes with your device camera.</p></div><span className="preview-label">LIVE SCANNER</span></div>
    <div className="scanner-stage">
      {stream ? <video ref={videoRef} autoPlay playsInline muted /> : <div className="empty-code"><div><Camera size={48}/></div><b>Camera scanner</b><span>Start the camera and point it at a code</span></div>}
    </div>
    <div className="action-row">
      {!stream ? <button className="primary-btn" onClick={start}><Camera size={16}/> Start camera</button> : <button className="secondary-btn" onClick={stop}><StopCircle size={16}/> Stop camera</button>}
    </div>
    {error && <div className="auth-message">{error}</div>}
    {result && <div className="scan-result"><b>Scanned content</b><p className="scan-result-value">{result}</p>{scannedLink && <div className="scan-link-detected"><b>Website link detected</b><span>{scannedLink}</span></div>}<div className="action-row"><button className="secondary-btn" onClick={() => copyValue(result)}><Copy size={14}/> Copy result</button>{scannedLink && <><button className="primary-btn" onClick={openScannedLink}><ExternalLink size={14}/> Open link in new tab</button><button className="secondary-btn" onClick={() => copyValue(scannedLink)}><Copy size={14}/> Copy link</button></>}</div></div>}
    <div className="document-upload"><label className="upload-btn"><input type="file" accept="image/*" onChange={scanImage} disabled={imageBusy}/><span><Camera size={16}/>{imageBusy ? "Scanning image…" : "Scan a QR/barcode image"}</span></label><small>Choose a photo or screenshot containing a code.</small></div>
    <div className="manual-scan"><label className="field-label">ENTER OR PASTE A CODE MANUALLY</label><div className="input-wrap"><Type size={17}/><input value={manual} onChange={e => setManual(e.target.value)} placeholder="Scanned text or URL"/></div><button className="primary-btn" onClick={saveManual}>Save scan result</button></div>
  </div>;
}
