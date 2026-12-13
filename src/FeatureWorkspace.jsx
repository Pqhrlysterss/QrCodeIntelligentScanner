import React, { useEffect, useRef, useState } from "react";
import { tag as yamnetTag } from "@audio/neural-tag";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import VirtualOfficePortal from "./VirtualOfficePortal.jsx";
import { consumeFreeAction, freeLimitMessage } from "./freeUsage.js";
import QScansCommunications from "./QScansCommunications.jsx";
import DomainStore from "./DomainStore.jsx";
import { QrCode, Barcode, Download, Copy, Upload, FileText, Image, Camera, Plus, Trash2, Play, Square, Save, Search, ShieldCheck, Globe, Building2, Mail, CreditCard, Sparkles, Presentation, Sheet, PenTool, Volume2, Film, ArrowUpRight } from "lucide-react";

const card = "feature-panel";
const btn = "primary-btn";
const secondary = "secondary-btn";

function Panel({title,description,children,action}) {
  return <section className={card}><div className="feature-panel-head"><div><h2>{title}</h2>{description&&<p>{description}</p>}</div>{action}</div>{children}</section>;
}
function Field({label,...props}) { return <label className="feature-field"><span>{label}</span><input {...props}/></label>; }
function TextArea({label,...props}) { return <label className="feature-field"><span>{label}</span><textarea {...props}/></label>; }
function DownloadBlob(blobOrOptions,name) { const blob=blobOrOptions?.blob??blobOrOptions; const filename=blobOrOptions?.name??name??"qscans-download"; if(!blob)return; const url=URL.createObjectURL(blob); const a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }

export default function FeatureWorkspace({active,supabase,user,setActive,legacyRole="Free",isFreePlan=true}) {
  const [payload,setPayload]=useState("https://www.qscans.top");
  const [codeType,setCodeType]=useState("qr");
  const [barcodeFormat,setBarcodeFormat]=useState("CODE128");
  const [generated,setGenerated]=useState("");
  const [referenceNumber,setReferenceNumber]=useState("");
  const [message,setMessage]=useState("");
  const [cmsPage,setCmsPage]=useState(null);
  const [history,setHistory]=useState([]);
  const downloadBlob=(...args)=>{
    const quota=consumeFreeAction(isFreePlan,user?.id||"visitor");
    if(!quota.allowed){window.alert(freeLimitMessage());return;}
    DownloadBlob(...args);
  };

  const [file,setFile]=useState(null);
  const [ocrBusy,setOcrBusy]=useState(false);
  const [ocrResult,setOcrResult]=useState("");
  const [ocrLanguage,setOcrLanguage]=useState("eng");
  const [rows,setRows]=useState([["Item","Quantity","Price"],["Product A","2","10"],["Product B","3","15"]]);
  const [slides,setSlides]=useState([{title:"Welcome to QScans",body:"Create a presentation for your next meeting."}]);
  const [slideIndex,setSlideIndex]=useState(0);
  const [photoUrl,setPhotoUrl]=useState("");
  const [mediaUrl,setMediaUrl]=useState("");
  const [mediaPlatform,setMediaPlatform]=useState("Instagram");
  const [mediaStatus,setMediaStatus]=useState("");
  const [mediaBusy,setMediaBusy]=useState(false);
  const downloadDirectMedia=async()=>{
    setMediaStatus("");
    let parsed;
    try{parsed=new URL(mediaUrl.trim());}catch{setMediaStatus("Enter a complete http:// or https:// media URL.");return;}
    if(!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password){setMediaStatus("This URL is not supported. Use a public HTTPS media-file link.");return;}
    const host=parsed.hostname.toLowerCase();
    if(host==="localhost"||host.endsWith(".localhost")||host==="127.0.0.1"||host==="::1"||/^10\./.test(host)||/^192\.168\./.test(host)||/^172\.(1[6-9]|2[0-9]|3[01])\./.test(host)){setMediaStatus("Private-network and local URLs are blocked.");return;}
    if(!/\.(mp4|webm|mov|m4v|mp3|m4a|wav|ogg|jpg|jpeg|png|webp)(?:$)/i.test(parsed.pathname)){
      setMediaStatus("This is a social-platform page URL, not a direct media-file URL. The Instagram and other platform download connector is not yet configured, so no download has been started.");
      return;
    }
    setMediaBusy(true);
    try{
      const response=await fetch(parsed.toString(),{mode:"cors",credentials:"omit",redirect:"follow"});
      if(!response.ok)throw new Error("The media host returned HTTP "+response.status+".");
      const type=(response.headers.get("content-type")||"").toLowerCase();
      if(!/^(video|audio|image)\//.test(type)&&!/(mp4|webm|quicktime|mpeg|mp4a|wav|ogg|jpeg|png|webp)/.test(type))throw new Error("The link did not return a recognised image, video or audio file.");
      const length=Number(response.headers.get("content-length")||0);
      if(length>150*1024*1024)throw new Error("Files larger than 150 MB are not downloaded in the browser.");
      const blob=await response.blob();
      if(blob.size>150*1024*1024)throw new Error("Files larger than 150 MB are not downloaded in the browser.");
      if(!blob.size)throw new Error("The media file is empty.");
      const quota=consumeFreeAction(isFreePlan,user?.id||"visitor");
      if(!quota.allowed){setMediaStatus(freeLimitMessage());return;}
      const objectUrl=URL.createObjectURL(blob);
      const anchor=document.createElement("a");
      anchor.href=objectUrl;
      anchor.download=decodeURIComponent(parsed.pathname.split("/").pop()||"qscans-media");
      document.body.appendChild(anchor);anchor.click();anchor.remove();
      window.setTimeout(()=>URL.revokeObjectURL(objectUrl),60000);
      setMediaStatus("Download started. Only the original file was downloaded; no format conversion or quality enhancement was applied.");
    }catch(error){setMediaStatus(error?.message||"Download failed. The host may block browser access (CORS) or require an approved provider integration.");}
    finally{setMediaBusy(false);}
  };
  const [micActive,setMicActive]=useState(false);
  const [audioLevel,setAudioLevel]=useState(0);
  const [soundBands,setSoundBands]=useState({low:0,mid:0,high:0});
  const [dominantFrequency,setDominantFrequency]=useState(0);
  const [soundEvent,setSoundEvent]=useState("Start analysis to measure sound.");
  const [recording,setRecording]=useState(false);
  const [recordedAudioUrl,setRecordedAudioUrl]=useState("");
  const audioContextRef=useRef(null);
  const mediaRecorderRef=useRef(null);
  const audioChunksRef=useRef([]);
  const canvasRef=useRef(null);
  const artCanvasRef=useRef(null);
  const artDrawing=useRef(false);
  const [artColor,setArtColor]=useState("#263b70");
  const audioRef=useRef(null);
  const audioFrame=useRef(null);

  useEffect(()=>{setMessage("");setGenerated("");setFile(null);},[active]);
  useEffect(()=>{let alive=true;setCmsPage(null);if(!supabase)return()=>{alive=false;};const slug=active.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");supabase.from("qscans_site_content").select("title,eyebrow,intro,sections").eq("page_slug",slug).eq("published",true).maybeSingle().then(({data,error})=>{if(alive&&!error&&data)setCmsPage(data);});return()=>{alive=false;};},[active,supabase]);
  useEffect(()=>{return()=>{if(audioFrame.current)cancelAnimationFrame(audioFrame.current);if(audioRef.current){audioRef.current.getTracks().forEach(t=>t.stop());}};},[]);

  const generate=async()=>{
    setMessage("");
    try {
      if(!payload.trim()) throw new Error("Enter text or a link first.");
      if(codeType==="qr") { setGenerated(await QRCode.toDataURL(payload,{width:640,margin:2,errorCorrectionLevel:"H"})); setReferenceNumber(""); }
      else { const canvas=document.createElement("canvas");JsBarcode(canvas,payload,{format:barcodeFormat,width:3,height:120,displayValue:false,margin:12});setGenerated(canvas.toDataURL("image/png"));setReferenceNumber(String(Date.now()).slice(-10)+String(Math.floor(Math.random()*1000)).padStart(3,"0")); }
      setMessage("Your code is ready to download.");
    } catch(e){setMessage(e.message||"Could not generate this code. Check the content and barcode format.");}
  };
  const downloadGenerated=()=>{if(!generated)return;const quota=consumeFreeAction(isFreePlan,user?.id||"visitor");if(!quota.allowed){setMessage(freeLimitMessage());return;}const a=document.createElement("a");a.href=generated;a.download=codeType==="qr"?"qscans-qr.png":"qscans-barcode.png";a.click();};
  const loadHistory=async()=>{
    if(!supabase||!user){setMessage("Sign in to view saved scan history.");return;}
    const {data,error}=await supabase.from("qscans_scan_events").select("id,event_type,source,metadata,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);
    if(error)setMessage("History could not be loaded: "+error.message);else setHistory(data||[]);
  };
  useEffect(()=>{if(active==="Scan History")loadHistory();},[active,user?.id]);

  const importCsv=async e=>{const f=e.target.files?.[0];if(!f)return;const text=await f.text();setRows(text.split(/\r?\n/).filter(Boolean).map(line=>line.split(",")));};
  const exportCsv=()=>downloadBlob(new Blob([rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n")],{type:"text/csv"}),"qscans-sheet.csv");
  const updateCell=(r,c,v)=>setRows(prev=>prev.map((row,ri)=>ri===r?row.map((cell,ci)=>ci===c?v:cell):row));
  const startSound=async()=>{
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      audioRef.current=stream;
      const ctx=new (window.AudioContext||window.webkitAudioContext)();audioContextRef.current=ctx;
      const analyser=ctx.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.82;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data=new Uint8Array(analyser.frequencyBinCount),timeData=new Uint8Array(analyser.fftSize);setMicActive(true);
      const tick=()=>{analyser.getByteFrequencyData(data);analyser.getByteTimeDomainData(timeData);
        const avg=(lo,hi)=>Math.round(data.slice(lo,hi).reduce((x,y)=>x+y,0)/Math.max(1,hi-lo)/255*100);
        setSoundBands({low:avg(1,12),mid:avg(12,90),high:avg(90,data.length)});
        let peak=0;for(let i=1;i<data.length;i++)if(data[i]>data[peak])peak=i;
        setDominantFrequency(Math.round(peak*ctx.sampleRate/analyser.fftSize));
        const rms=Math.sqrt(timeData.reduce((sum,v)=>sum+Math.pow((v-128)/128,2),0)/timeData.length);
        const level=Math.min(100,Math.round(rms*180));setAudioLevel(level);
        setSoundEvent(level>72?"Loud sound detected":level>32?"Moderate sound activity":"Quiet environment");
        audioFrame.current=requestAnimationFrame(tick);
      };tick();
    }catch(e){setMessage("Microphone unavailable. Allow microphone access and try again.");setSoundEvent("Microphone permission is required.");}
  };
  const stopSound=()=>{if(audioFrame.current)cancelAnimationFrame(audioFrame.current);audioRef.current?.getTracks().forEach(t=>t.stop());audioRef.current=null;audioContextRef.current?.close().catch(()=>{});audioContextRef.current=null;setMicActive(false);setAudioLevel(0);setSoundBands({low:0,mid:0,high:0});};
  const startRecording=()=>{if(!audioRef.current)return;try{const recorder=new MediaRecorder(audioRef.current);audioChunksRef.current=[];recorder.ondataavailable=e=>{if(e.data.size)audioChunksRef.current.push(e.data);};recorder.onstop=()=>{const blob=new Blob(audioChunksRef.current,{type:recorder.mimeType||"audio/webm"});setRecordedAudioUrl(URL.createObjectURL(blob));};recorder.start();mediaRecorderRef.current=recorder;setRecording(true);}catch(e){setSoundEvent("Audio recording is not supported by this browser.");}};
  const stopRecording=()=>{if(mediaRecorderRef.current?.state==="recording")mediaRecorderRef.current.stop();setRecording(false);};
  const [recognizedSong,setRecognizedSong]=useState(null);
  const [environmentTags,setEnvironmentTags]=useState([]);
  const [environmentBusy,setEnvironmentBusy]=useState(false);
  const [environmentStatus,setEnvironmentStatus]=useState("");
  const [soundBusy,setSoundBusy]=useState(false);
  const [catalogueTracks,setCatalogueTracks]=useState([]);
  const [soundProgress,setSoundProgress]=useState("");
  const audioRecognitionUrl=(import.meta.env.VITE_SUPABASE_URL||"").replace(/\/$/,"")+"/functions/v1/qscans-audio-recognition";
  const createQScansFingerprints=async(blob)=>{
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)throw new Error("Web Audio is not supported in this browser.");
    const ctx=new Ctx();
    try{
      const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());
      const channels=Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i));
      const source=new Float32Array(decoded.length);
      for(const channel of channels)for(let i=0;i<source.length;i++)source[i]+=channel[i]/channels.length;
      const rate=decoded.sampleRate,frame=512,hop=256,total=Math.floor((source.length-frame)/hop);
      const peaks=[],re=new Float64Array(frame),im=new Float64Array(frame);
      const reverseBits=(value,bits)=>{let out=0;for(let i=0;i<bits;i++){out=(out<<1)|(value&1);value>>=1;}return out;};
      const bits=Math.log2(frame),hann=Float64Array.from({length:frame},(_,i)=>0.5-0.5*Math.cos(2*Math.PI*i/(frame-1)));
      for(let n=0;n<total;n++){
        const start=n*hop;let mean=0;
        for(let i=0;i<frame;i++)mean+=source[start+i];
        mean/=frame;
        re.fill(0);im.fill(0);
        for(let i=0;i<frame;i++){const j=reverseBits(i,bits);re[j]=(source[start+i]-mean)*hann[i];}
        for(let size=2;size<=frame;size*=2){
          const half=size/2,angleStep=-2*Math.PI/size;
          for(let base=0;base<frame;base+=size)for(let j=0;j<half;j++){
            const angle=angleStep*j,wr=Math.cos(angle),wi=Math.sin(angle),even=base+j,odd=even+half;
            const tr=wr*re[odd]-wi*im[odd],ti=wr*im[odd]+wi*re[odd];
            re[odd]=re[even]-tr;im[odd]=im[even]-ti;re[even]+=tr;im[even]+=ti;
          }
        }
        const bins=[];
        for(let k=8;k<240;k++)bins.push({k,power:re[k]*re[k]+im[k]*im[k]});
        bins.sort((x,y)=>y.power-x.power);
        peaks.push(bins.slice(0,5).map(x=>x.k));
      }
      const found=new Map();
      for(let t=0;t<peaks.length-2;t+=2){
        const first=peaks[t],second=peaks[t+2];
        for(const f1 of first)for(const f2 of second){
          const hash=f1+"-"+f2+"-2";
          if(!found.has(hash))found.set(hash,Math.round((t*hop/rate)*1000));
        }
      }
      const fingerprints=[...found].slice(0,1200).map(([hash,offset_ms])=>({hash,offset_ms}));
      if(fingerprints.length<8)throw new Error("Audio sample is too short or too quiet to fingerprint.");
      return {fingerprints,duration_seconds:decoded.duration};
    }finally{await ctx.close();}
  };
  const callRecognition=async(body)=>{
    if(!supabase)throw new Error("QScans database connection is unavailable.");
    const {data:{session}}=await supabase.auth.getSession();
    if(!session?.access_token)throw new Error("Sign in to use QScans Sound Detector.");
    const response=await fetch(audioRecognitionUrl,{method:"POST",headers:{Authorization:"Bearer "+session.access_token,"Content-Type":"application/json",apikey:import.meta.env.VITE_SUPABASE_ANON_KEY||""},body:JSON.stringify(body)});
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||"QScans recognition request failed.");
    return result;
  };
  const processSoundBlob=async(blob)=>{
    setSoundBusy(true);setRecognizedSong(null);setSoundProgress("Creating QScans audio fingerprints…");setMessage("");
    try{
      const {fingerprints}=await createQScansFingerprints(blob);
      const offsets=Object.fromEntries(fingerprints.map(x=>[x.hash,x.offset_ms]));
      const result=await callRecognition({action:"match",fingerprints:fingerprints.map(x=>x.hash),offsets});
      if(result.match){setRecognizedSong(result.match);setSoundProgress("Match found in QScans catalogue.");}
      else setSoundProgress(result.reason||"No catalogue match was found.");
    }catch(error){setSoundProgress(error.message||"Audio recognition failed.");}
    finally{setSoundBusy(false);}
  };
  const [ingestStatus,setIngestStatus]=useState("");
  const [ingestBusy,setIngestBusy]=useState(false);
  const autoIngestPublicCatalogue=async()=>{
    if(ingestBusy)return;
    setIngestBusy(true);setIngestStatus("Searching public-domain audio references…");
    try{
      const searchUrl="https://archive.org/advancedsearch.php?q="+encodeURIComponent('mediatype:audio AND licenseurl:"https://creativecommons.org/publicdomain/zero/1.0/"')+"&fl[]=identifier&fl[]=title&fl[]=creator&rows=12&page=1&output=json";
      const searchResponse=await fetch(searchUrl);
      if(!searchResponse.ok)throw new Error("The public reference catalogue search is temporarily unavailable.");
      const searchData=await searchResponse.json();
      const docs=searchData?.response?.docs||[];
      let indexed=0,skipped=0;
      for(const doc of docs){
        if(indexed>=2)break;
        const metadataResponse=await fetch("https://archive.org/metadata/"+encodeURIComponent(doc.identifier));
        if(!metadataResponse.ok){skipped++;continue;}
        const metadata=await metadataResponse.json();
        const license=String(metadata?.metadata?.licenseurl||"").toLowerCase();
        const rights=String(metadata?.metadata?.rights||"").toLowerCase();
        const clear=license.includes("creativecommons.org/publicdomain/zero/1.0")||license.includes("creativecommons.org/publicdomain/mark/1.0")||rights.includes("public domain");
        if(!clear||metadata?.metadata?.mediatype!=="audio"){skipped++;continue;}
        const files=(metadata.files||[]).filter(f=>/^(mp3|wav|flac|ogg)$/i.test(f.format||"")&&!f.source?.includes("metadata")&&!f.name?.includes("__")&&Number(f.size||0)>100000&&Number(f.size||0)<30000000);
        const file=files.find(f=>/original|full|complete/i.test(f.name||""))||files[0];
        if(!file){skipped++;continue;}
        const title=String(metadata.metadata.title||doc.title||doc.identifier).slice(0,180);
        const artist=String(metadata.metadata.creator||doc.creator||"Public-domain recording").slice(0,180);
        if(catalogueTracks.some(t=>t.title?.toLowerCase()===title.toLowerCase())){skipped++;continue;}
        setIngestStatus("Fingerprinting public-domain reference: "+title);
        const audioUrl="https://archive.org/download/"+encodeURIComponent(doc.identifier)+"/"+file.name.split("/").map(encodeURIComponent).join("/");
        const audioResponse=await fetch(audioUrl);
        if(!audioResponse.ok){skipped++;continue;}
        const blob=await audioResponse.blob();
        if(!blob.size||blob.size>30000000){skipped++;continue;}
        const {fingerprints,duration_seconds}=await createQScansFingerprints(blob);
        await callRecognition({action:"index",title,artist,source_name:"Internet Archive · CC0/public domain · "+doc.identifier,duration_seconds,fingerprints});
        indexed++;
      }
      await loadSoundCatalogue();
      setIngestStatus(indexed?("Automatically indexed "+indexed+" rights-cleared public-domain reference recording(s). "+skipped+" candidates skipped."):("No new eligible recordings were indexed. "+skipped+" candidates skipped; source CORS or available public-domain files may limit ingestion."));
    }catch(error){setIngestStatus(error?.message||"Automatic public catalogue ingestion failed.");}
    finally{setIngestBusy(false);}
  };
  const loadSoundCatalogue=async()=>{
    try{const result=await callRecognition({action:"catalogue"});setCatalogueTracks(result.tracks||[]);}catch(error){setSoundProgress(error.message);}
  };
  const classifyEnvironment=async()=>{
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){setEnvironmentStatus("Microphone recording is not supported in this browser.");return;}
    setEnvironmentBusy(true);setEnvironmentTags([]);setEnvironmentStatus("Listening for 8 seconds. Loading the on-device YAMNet sound model if needed…");
    let stream,ctx;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      const recorder=new MediaRecorder(stream);const chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      const stopped=new Promise(resolve=>{recorder.onstop=resolve;});
      recorder.start();await new Promise(resolve=>setTimeout(resolve,8000));recorder.stop();await stopped;
      ctx=new (window.AudioContext||window.webkitAudioContext)();
      const decoded=await ctx.decodeAudioData(await new Blob(chunks,{type:recorder.mimeType||"audio/webm"}).arrayBuffer());
      const mono=new Float32Array(decoded.length);
      for(let c=0;c<decoded.numberOfChannels;c++){const channel=decoded.getChannelData(c);for(let i=0;i<mono.length;i++)mono[i]+=channel[i]/decoded.numberOfChannels;}
      const tags=await yamnetTag(mono,decoded.sampleRate,{top:8});
      setEnvironmentTags(tags||[]);
      setEnvironmentStatus(tags?.length?"Environmental sound analysis complete. The model runs locally in your browser after its first download.":"No clear sound event was identified.");
    }catch(error){setEnvironmentStatus(error?.message||"Environmental sound analysis failed.");}
    finally{await ctx?.close().catch(()=>{});stream?.getTracks().forEach(t=>t.stop());setEnvironmentBusy(false);}
  };
  const analyseMicrophone=async()=>{
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){setSoundProgress("Microphone recording is not supported in this browser.");return;}
    setSoundBusy(true);setSoundProgress("Listening for 8 seconds. Play the song or video soundtrack near your microphone.");
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      const recorder=new MediaRecorder(stream);const chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      const stopped=new Promise(resolve=>{recorder.onstop=resolve;});
      recorder.start();await new Promise(resolve=>setTimeout(resolve,8000));recorder.stop();await stopped;
      await processSoundBlob(new Blob(chunks,{type:recorder.mimeType||"audio/webm"}));
    }catch(error){setSoundProgress(error.message||"Microphone access failed.");setSoundBusy(false);}
    finally{stream?.getTracks().forEach(track=>track.stop());}
  };
  const uploadPhoto=e=>{const f=e.target.files?.[0];if(!f)return;const url=URL.createObjectURL(f);setPhotoUrl(url);};
  const drawPassport=()=>{const c=canvasRef.current;if(!c||!photoUrl)return;const img=new window.Image();img.onload=()=>{c.width=413;c.height=531;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);const scale=Math.max(c.width/img.width,c.height/img.height);const w=img.width*scale,h=img.height*scale;x.drawImage(img,(c.width-w)/2,(c.height-h)/2,w,h);};img.src=photoUrl;};
  useEffect(()=>{drawPassport();},[photoUrl]);
  useEffect(()=>{if(active==="Sound Detector"&&user?.email?.toLowerCase()==="pqhrlysterss766@gmail.com"){loadSoundCatalogue();autoIngestPublicCatalogue();}},[active,user?.email]);

  if(active==="Domains & Email") return <DomainStore supabase={supabase} user={user}/>;
  if(active==="Communications") return <QScansCommunications supabase={supabase} user={user}/>;
  if(["Business Services","Virtual Numbers","Global Virtual Office","Virtual Office Plan","Virtual Office Marketplace","Submit Office Documents"].includes(active)) return <VirtualOfficePortal supabase={supabase} user={user} legacyRole={legacyRole}/>;

  if(active==="QR & Barcode Studio") return <div className="feature-workspace">
    <div className="feature-hero"><div><span className="eyebrow">CREATE • CUSTOMISE • EXPORT</span><h1>QR & Barcode Creator</h1><p>Generate downloadable QR codes and common retail or logistics barcodes from links, text and identifiers.</p></div><QrCode size={42}/></div>
    <Panel title="Create a code" description="Choose a format and enter the content to encode.">
      <div className="feature-controls"><label className="feature-field"><span>Code type</span><select value={codeType} onChange={e=>{setCodeType(e.target.value);setGenerated("");}}><option value="qr">QR Code</option><option value="barcode">Barcode</option></select></label>{codeType==="barcode"&&<label className="feature-field"><span>Barcode format</span><select value={barcodeFormat} onChange={e=>setBarcodeFormat(e.target.value)}>{["CODE128","CODE39","EAN13","EAN8","UPC","ITF14","ITF"].map(x=><option key={x}>{x}</option>)}</select></label>}</div>
      <TextArea label="Website link, text, reference or product code" rows={4} value={payload} onChange={e=>setPayload(e.target.value)} placeholder="Enter the content to encode"/>
      <div className="feature-actions"><button className={btn} onClick={generate}><QrCode size={16}/> Generate {codeType==="qr"?"QR code":"barcode"}</button>{generated&&<button className={secondary} onClick={downloadGenerated}><Download size={16}/> Download PNG</button>}</div>
      {generated&&<div className="feature-preview"><img src={generated} alt={codeType==="qr"?"Generated QR code":"Generated barcode"}/>{codeType==="barcode"&&<small>Reference number: {referenceNumber}</small>}<small>{codeType==="barcode"?"The encoded content is only revealed when the barcode is scanned.":"QR code generated successfully."}</small></div>}
      {message&&<p className="feature-message">{message}</p>}
    </Panel>
    <div className="feature-info-grid"><div><QrCode/><b>QR codes</b><p>Encode website URLs, plain text, contact details and other text payloads.</p></div><div><Barcode/><b>Barcodes</b><p>Create supported Code 128, Code 39, EAN and ITF formats.</p></div><div><Download/><b>PNG export</b><p>Download generated codes for documents, labels and print layouts.</p></div></div>
  </div>;

  if(active==="Scan History") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">YOUR ACTIVITY</span><h1>Scan History</h1><p>Review scans recorded in your QScans account.</p></div><button className={secondary} onClick={loadHistory}><Search size={15}/> Refresh</button></div><Panel title="Recent scan events">{message&&<p className="feature-message">{message}</p>}{history.length?history.map(item=><div className="feature-list-row" key={item.id}><div><b>{item.event_type||"Scan event"}</b><p>{item.source||"Source not recorded"} · {JSON.stringify(item.metadata||{})}</p><small>{new Date(item.created_at).toLocaleString()}</small></div></div>):<div className="feature-empty">No scan events are currently available for this account.</div>}</Panel></div>;

  const runDocumentOcr=async()=>{
    const source=file?.rawFile;
    if(!source){setMessage("Choose a document image or PDF first.");return;}
    setOcrBusy(true);setOcrResult("");setMessage("Preparing OCR…");
    let worker;
    try{
      const {createWorker}=await import("tesseract.js");
      worker=await createWorker(ocrLanguage);
      const chunks=[];
      if(/\.pdf$/i.test(source.name)||source.type==="application/pdf"){
        const [pdfjs,workerAsset]=await Promise.all([import("pdfjs-dist"),import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
        pdfjs.GlobalWorkerOptions.workerSrc=workerAsset.default;
        const doc=await pdfjs.getDocument({data:await source.arrayBuffer()}).promise;
        for(let pageNumber=1;pageNumber<=doc.numPages;pageNumber++){
          setMessage("Recognising text on PDF page "+pageNumber+" of "+doc.numPages+"…");
          const page=await doc.getPage(pageNumber),viewport=page.getViewport({scale:2}),canvas=document.createElement("canvas");
          canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
          await page.render({canvasContext:canvas.getContext("2d"),viewport}).promise;
          const result=await worker.recognize(canvas);
          chunks.push("Page "+pageNumber+"\n"+result.data.text);
          canvas.width=0;canvas.height=0;
        }
      }else if(source.type.startsWith("image/")){
        const bitmap=await createImageBitmap(source),canvas=document.createElement("canvas");
        canvas.width=bitmap.width;canvas.height=bitmap.height;canvas.getContext("2d").drawImage(bitmap,0,0);bitmap.close?.();
        const result=await worker.recognize(canvas);chunks.push(result.data.text);canvas.width=0;canvas.height=0;
      }else throw new Error("Choose a PDF, JPG, PNG or WEBP image.");
      const extracted=chunks.join("\n\n").trim();
      if(!extracted)throw new Error("No readable text was detected. Try a clearer scan or another OCR language.");
      setOcrResult(extracted);setMessage("OCR completed. Text was extracted from "+chunks.length+" page(s).");
    }catch(error){setMessage(error.message||"OCR could not process this document.");}
    finally{if(worker)await worker.terminate();setOcrBusy(false);}
  };
  if(active==="Document Scanner") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">CAPTURE · OCR · EXPORT</span><h1>Document Scanner</h1><p>Capture a page with your camera or upload a PDF or image. Extract searchable text from every page and download the result.</p></div><Camera size={42}/></div><Panel title="Scan or upload a document"><label className="feature-upload"><Upload/><b>Select a PDF or take a document photo</b><span>PDF, JPG, PNG or WEBP · camera capture on supported phones</span><input type="file" accept="application/pdf,.pdf,image/*" capture="environment" onChange={e=>{const f=e.target.files?.[0];if(f){setFile({name:f.name,url:URL.createObjectURL(f),rawFile:f});setOcrResult("");setMessage("Document ready. Run OCR to extract text.");}}}/></label>{file&&<div className="feature-preview">{file.rawFile?.type?.startsWith("image/")?<img src={file.url} alt="Document preview"/>:<div className="feature-empty"><FileText size={28}/><b>{file.name}</b><span>PDF selected for page-by-page OCR</span></div>}<p>{file.name}</p><div className="feature-actions"><button className={btn} disabled={ocrBusy} onClick={runDocumentOcr}>{ocrBusy?"Extracting text…":"Extract text with OCR"}</button><button className={secondary} onClick={async()=>{const response=await fetch(file.url);const blob=await response.blob();downloadBlob(blob,file.name.replace(/\.[^.]+$/,"")+"-scan-copy");}}>Download original</button></div></div>}<label className="feature-field"><span>OCR language</span><select value={ocrLanguage} onChange={e=>setOcrLanguage(e.target.value)}><option value="eng">English</option><option value="fra">French</option><option value="por">Portuguese</option><option value="spa">Spanish</option></select></label>{message&&<p className="feature-message">{message}</p>}{ocrResult&&<div className="feature-panel"><div className="feature-panel-head"><h3>Extracted text</h3><div className="feature-actions"><button className={secondary} onClick={()=>navigator.clipboard?.writeText(ocrResult)}>Copy text</button><button className={btn} onClick={()=>downloadBlob(new Blob([ocrResult],{type:"text/plain;charset=utf-8"}),file.name.replace(/\.[^.]+$/,"")+"-ocr.txt")}>Download text</button></div></div><textarea rows={14} value={ocrResult} onChange={e=>setOcrResult(e.target.value)} aria-label="Extracted OCR text"/></div>}</Panel><p className="feature-message">OCR runs in your browser and processes every PDF page. Physical scanner drivers and automatic page-edge correction are not included in browser-based scanning.</p></div>;

  if(active==="Spreadsheet Studio") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">TABLES & DATA</span><h1>Spreadsheet Studio</h1><p>Edit cells, import CSV files and export your worksheet.</p></div><Sheet size={42}/></div><Panel title="Worksheet" action={<div className="feature-actions"><label className={secondary+" file-button"}>Import CSV<input type="file" accept=".csv,text/csv" onChange={importCsv}/></label><button className={btn} onClick={exportCsv}><Download size={15}/> Export CSV</button></div>}><div className="feature-table-wrap"><table className="feature-table"><tbody>{rows.map((row,r)=><tr key={r}>{row.map((cell,c)=><td key={c}><input aria-label={"Cell "+r+","+c} value={cell} onChange={e=>updateCell(r,c,e.target.value)}/></td>)}</tr>)}</tbody></table></div><button className={secondary} onClick={()=>setRows(p=>[...p,Array(p[0]?.length||3).fill("")])}><Plus size={15}/> Add row</button></Panel></div>;

  if(active==="Slide Studio") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">PRESENTATION WORKSPACE</span><h1>Slide Studio</h1><p>Create and organise presentation slide content.</p></div><Presentation size={42}/></div><Panel title={"Slide "+(slideIndex+1)+" of "+slides.length} action={<div className="feature-actions"><button className={secondary} onClick={()=>{setSlides(p=>[...p,{title:"New slide",body:"Add your content here."}]);setSlideIndex(slides.length);}}><Plus size={15}/> Add slide</button><button className={btn} onClick={()=>downloadBlob(new Blob([slides.map((s,i)=>"SLIDE "+(i+1)+"\n"+s.title+"\n"+s.body).join("\n\n")],{type:"text/plain"}),"qscans-presentation.txt")}><Download size={15}/> Export outline</button></div>}><div className="feature-slide-nav">{slides.map((s,i)=><button className={slideIndex===i?"selected":""} key={i} onClick={()=>setSlideIndex(i)}>Slide {i+1}</button>)}</div><Field label="Slide title" value={slides[slideIndex]?.title||""} onChange={e=>setSlides(p=>p.map((s,i)=>i===slideIndex?{...s,title:e.target.value}:s))}/><TextArea label="Slide content" rows={7} value={slides[slideIndex]?.body||""} onChange={e=>setSlides(p=>p.map((s,i)=>i===slideIndex?{...s,body:e.target.value}:s))}/></Panel><p className="feature-message">PPTX layout, themes, animations and speaker notes are not yet implemented.</p></div>;

  if(active==="Passport Photo Creator") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">IDENTITY PHOTO TOOL</span><h1>Passport Photo Creator</h1><p>Upload a portrait and prepare a standard 413 × 531 pixel photo.</p></div><Image size={42}/></div><Panel title="Prepare passport photo"><label className="feature-upload"><Upload/><b>Upload portrait photo</b><span>Choose a JPG or PNG image</span><input type="file" accept="image/*" onChange={uploadPhoto}/></label>{photoUrl&&<div className="feature-preview"><canvas ref={canvasRef}/><button className={btn} onClick={()=>{const quota=consumeFreeAction(isFreePlan,user?.id||"visitor");if(!quota.allowed){setMessage(freeLimitMessage());return;}const a=document.createElement("a");a.download="qscans-passport-photo.png";a.href=canvasRef.current.toDataURL("image/png");a.click();}}><Download size={15}/> Download photo</button></div>}</Panel><p className="feature-message">This tool does not certify compliance with any passport authority's biometric or photo rules. Check the destination authority's requirements.</p></div>;

  if(active==="Sound Detector") return <div className="feature-workspace">
    <div className="feature-hero"><div><span className="eyebrow">QSCANS FIRST-PARTY AUDIO ENGINE</span><h1>Sound Detector</h1><p>Identify nearby music and soundtracks through the microphone using QScans audio fingerprints and QScans' own reference catalogue.</p></div><Volume2 size={42}/></div>
    <Panel title="Identify a song or soundtrack" description="Record nearby audio for 8 seconds. No manual audio uploads, ShazamKit, Apple Music or external recognition API is used.">
      <div className="feature-actions"><button className={btn} disabled={soundBusy} onClick={analyseMicrophone}><Volume2 size={16}/> {soundBusy?"Processing…":"Listen with microphone (8 seconds)"}</button></div>
      {soundProgress&&<p className="feature-message" role="status">{soundProgress}</p>}
      {recognizedSong&&<div className="feature-preview sound-match-result"><div><small>QSCANS CATALOGUE MATCH</small><h2>{recognizedSong.title}</h2><b>{recognizedSong.artist||"Artist not supplied"}</b><p>Fingerprint matches: {recognizedSong.matched_fingerprints} · Match score: {Math.round((recognizedSong.confidence||0)*100)}%</p></div></div>}
    </Panel>
    <Panel title="Environmental sound classification" description="Classify surrounding sounds with QScans' embedded YAMNet model (521 AudioSet event labels). No recognition API key is required.">
      <div className="feature-actions"><button className={secondary} disabled={environmentBusy||soundBusy} onClick={classifyEnvironment}><Volume2 size={16}/> {environmentBusy?"Analysing…":"Classify surrounding sounds (8 seconds)"}</button></div>
      {environmentStatus&&<p className="feature-message" role="status">{environmentStatus}</p>}
      {environmentTags.length>0&&<div className="feature-list">{environmentTags.map(tag=><div className="feature-list-row" key={tag.index}><div><b>{tag.name}</b><p>Model score: {Math.round(tag.score*100)} / 100</p></div></div>)}</div>}
      <p className="feature-message">Scores rank the model's sound labels; they are not calibrated probabilities or guaranteed diagnoses. The model recognises only events represented in its 521-class training taxonomy.</p>
    </Panel>
    {user?.email?.toLowerCase()==="pqhrlysterss766@gmail.com"&&<Panel title="QScans reference catalogue" description="Private catalogue status. Manual uploads are disabled; only automatically ingested, rights-cleared reference recordings should be indexed.">
      <div className="feature-actions"><button className={secondary} onClick={loadSoundCatalogue}>Refresh catalogue</button><button className={btn} disabled={ingestBusy} onClick={autoIngestPublicCatalogue}>{ingestBusy?"Ingesting…":"Run automatic public catalogue ingestion"}</button><span>{catalogueTracks.length} indexed tracks</span></div>
      {ingestStatus&&<p className="feature-message" role="status">{ingestStatus}</p>}
      {catalogueTracks.length>0?<div className="feature-list">{catalogueTracks.map(track=><div className="feature-list-row" key={track.id}><div><b>{track.title}</b><p>{track.artist||"Unknown artist"} · {track.fingerprint_count} fingerprints</p></div></div>)}</div>:<p className="feature-message">The catalogue is empty until eligible reference audio is found and indexed. Automatic ingestion checks public-domain/CC0 sources; it does not provide a complete worldwide commercial catalogue.</p>}
    </Panel>}
    <p className="feature-message">QScans generates its own spectral landmark fingerprints in the browser and performs matching against its private database. Recognition is limited to indexed recordings; the initial automatic source is public-domain/CC0 audio and cannot identify every commercial release. Environmental classification uses the separate embedded YAMNet model.</p>
  </div>;

  if(active==="Creative Studio"||active==="Vecta Studio") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">DESIGN WORKSPACE</span><h1>{active==="Vecta Studio"?"Vecta Vector Studio":"Creative Studio"}</h1><p>{active==="Vecta Studio"?"Create vector-style artwork using drawing tools and export it.":"Create a freehand design, sketch or visual note and export it as an image."}</p></div><PenTool size={42}/></div><Panel title="Design canvas" description="Choose a colour and draw with your mouse, pen or touchscreen."><div className="feature-actions"><label className="feature-field"><span>Stroke colour</span><input type="color" value={artColor} onChange={e=>setArtColor(e.target.value)}/></label><button className={secondary} onClick={()=>{const c=artCanvasRef.current;c?.getContext("2d").clearRect(0,0,c.width,c.height);}}>Clear canvas</button><button className={btn} onClick={()=>{const quota=consumeFreeAction(isFreePlan,user?.id||"visitor");if(!quota.allowed){setMessage(freeLimitMessage());return;}const c=artCanvasRef.current;const a=document.createElement("a");a.download="qscans-design.png";a.href=c.toDataURL("image/png");a.click();}}><Download size={15}/> Export PNG</button></div><canvas ref={artCanvasRef} width={1000} height={600} className="feature-art-canvas" onPointerDown={e=>{const c=artCanvasRef.current;const r=c.getBoundingClientRect();const ctx=c.getContext("2d");ctx.beginPath();ctx.moveTo((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height);ctx.strokeStyle=artColor;ctx.lineWidth=5;ctx.lineCap="round";artDrawing.current=true;c.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(!artDrawing.current)return;const c=artCanvasRef.current;const r=c.getBoundingClientRect();const ctx=c.getContext("2d");ctx.lineTo((e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height);ctx.stroke();}} onPointerUp={()=>{artDrawing.current=false;}} onPointerCancel={()=>{artDrawing.current=false;}}/></Panel><p className="feature-message">This is a starter drawing canvas, not yet a professional vector editor with layers, bezier paths, typography, CMYK prepress or CorelDRAW compatibility.</p></div>;

  if(active==="Video Downloader") return <div className="feature-workspace media-download-page">
    <div className="feature-hero"><div><span className="eyebrow">MEDIA TOOLS • ORIGINAL-QUALITY FILES</span><h1>Video Downloader</h1><p>Save video or audio files from direct media links when the host permits browser access. Use only content you own or are authorised to download.</p></div><Download size={42}/></div>
    <Panel title="Download a video or audio file" description="Paste a direct media-file URL ending in a supported file type.">
      <TextArea label="Direct media URL" rows={3} value={mediaUrl} onChange={e=>{setMediaUrl(e.target.value);setMediaStatus("");}} placeholder="https://example.com/video.mp4"/>
      <div className="feature-info-grid"><div><Film/><b>Video files</b><p>MP4, WebM, MOV and M4V direct links.</p></div><div><Volume2/><b>Audio files</b><p>MP3, M4A, WAV and OGG direct links.</p></div><div><ShieldCheck/><b>Rights-respecting</b><p>Original file only. No DRM, access-control or login bypass.</p></div></div>
      <div className="feature-actions"><button className={btn} disabled={mediaBusy||!mediaUrl.trim()} onClick={downloadDirectMedia}><Download size={16}/>{mediaBusy?"Preparing download…":"Download original file"}</button></div>
      {mediaStatus&&<p className="feature-message" role="status">{mediaStatus}</p>}
    </Panel>
    <Panel title="Supported-source information" description="A Y2mate-style URL extractor requires a dedicated, authorised media-provider integration.">
      <p>Video-page URLs from YouTube and other streaming platforms are not direct media files. QScans will not scrape private content, bypass platform sign-in, defeat DRM or ignore a platform's download restrictions. A provider integration must be configured and approved before those links can be processed.</p>
    </Panel>
  </div>;

  if(active==="Social Media Downloader") return <div className="feature-workspace media-download-page">
    <div className="feature-hero"><div><span className="eyebrow">SOCIAL MEDIA • PHOTOS & VIDEOS</span><h1>Social Media Downloader</h1><p>Prepare downloads of public or user-authorised photos and videos. Direct media-file links can be saved when the source allows browser access.</p></div><Image size={42}/></div>
    <Panel title="Choose a social platform" description="Select the source and paste a public post link or a direct media-file URL.">
      <label className="feature-field"><span>Platform</span><select value={mediaPlatform} onChange={e=>{setMediaPlatform(e.target.value);setMediaStatus("");}}>{["Instagram","Facebook","TikTok","X (Twitter)","Pinterest","Reddit","Other website"].map(x=><option key={x}>{x}</option>)}</select></label>
      <TextArea label={mediaPlatform+" photo, reel or video URL"} rows={3} value={mediaUrl} onChange={e=>{setMediaUrl(e.target.value);setMediaStatus("");}} placeholder="Paste a public post URL or direct image/video file URL"/>
      <div className="feature-info-grid"><div><Image/><b>Photos</b><p>JPG, PNG and WebP direct files.</p></div><div><Film/><b>Videos</b><p>MP4, WebM, MOV and M4V direct files.</p></div><div><Globe/><b>More platforms</b><p>Platform-page extraction needs an approved provider connector.</p></div></div>
      <div className="feature-actions"><button className={btn} disabled={mediaBusy||!mediaUrl.trim()} onClick={downloadDirectMedia}><Download size={16}/>{mediaBusy?"Preparing download…":"Download media"}</button></div>
      {mediaStatus&&<p className="feature-message" role="status">{mediaStatus}</p>}
    </Panel>
    <Panel title="Privacy and permission" description="Only download media you own, have permission to save, or that the platform expressly makes downloadable.">
      <p>Instagram post, Story, Reel and other social-page URLs cannot be extracted by this browser-only page yet. Private accounts, login-only media, expired links and protected content are not accessed. A supported provider API or licensed extraction service must be connected before platform-page downloads can be enabled.</p>
    </Panel>
  </div>;

  const pageContent={
    "Business Services":{eyebrow:"BUSINESS SOLUTIONS",title:"Business Services",intro:"Discover practical services to help establish, operate and grow your business.",sections:[["Business formation","Company registration guidance, business-name preparation and incorporation document checklists."],["Finance & tax support","Bookkeeping, accounting preparation and tax-filing assistance through independent service providers."],["Legal & compliance","Document preparation, policy reviews and compliance support. Obtain qualified legal advice where required."],["Branding & digital presence","Logo design, business stationery, website planning and professional email setup."]],action:"Request a business service"},
    "Service Requests":{eyebrow:"CUSTOMER SERVICE",title:"My Service Requests",intro:"Prepare a clear request and keep the information you need to follow up with a service provider.",sections:[["Request details","Describe the service, expected outcome, location, preferred timeline and budget."],["Supporting documents","Prepare relevant files and remove information that the provider does not need."],["Provider response","A request is not a confirmed booking until the provider acknowledges it and agrees the terms."]],action:"Prepare a new request"},
    "Domains & Email":{eyebrow:"DIGITAL IDENTITY",title:"Domains & Business Email",intro:"Plan a professional web address and branded email identity for your organisation.",sections:[["Choose a domain","Use a short, memorable name that reflects your business and is easy to spell."],["Business mailboxes","Plan addresses such as info@yourdomain and accounts@yourdomain, with appropriate access controls."],["DNS & security","Configure domain verification, MX, SPF, DKIM and DMARC records with your registrar and mail provider."],["Before activation","Check renewal pricing, ownership, transfer rules, mailbox limits and provider support."]],action:"Prepare domain enquiry"},
    "Virtual Numbers":{eyebrow:"BUSINESS COMMUNICATIONS",title:"Virtual Business Numbers",intro:"Plan a business telephone presence for customer support and distributed teams.",sections:[["Number options","Compare local, national and toll-free availability by destination and provider."],["Call handling","Plan forwarding, business hours, voicemail, routing and team access."],["Compliance","Number allocation and use are subject to country rules and provider verification."]],action:"Prepare number enquiry"},
    "Global Virtual Office":{eyebrow:"REMOTE BUSINESS PRESENCE",title:"Global Virtual Office",intro:"Explore business-address and office-support services for organisations operating across locations.",sections:[["Business address","Review the address location, permitted use, mail handling and proof-of-address rules."],["Mail & reception","Confirm mail notifications, collection, forwarding, reception and meeting-room availability."],["Provider terms","Check contract duration, identity checks, prohibited uses, cancellation and additional charges."]],action:"Request virtual office information"},
    "Virtual Office Plan":{eyebrow:"PLANS & SERVICES",title:"Virtual Office Plans",intro:"Compare service inclusions before choosing a virtual office arrangement.",sections:[["Address-only","Business address service with the exact permitted uses and mail terms stated by the provider."],["Mail handling","Address service plus agreed mail receipt, notification and forwarding options."],["Office access","Where offered, meeting rooms or workspace access subject to availability and booking terms."],["Transparent pricing","Confirm setup fees, recurring charges, deposits, taxes and cancellation terms before payment."]],action:"Enquire about a plan"},
    "Virtual Office Marketplace":{eyebrow:"PROVIDER DIRECTORY",title:"Virtual Office Marketplace",intro:"A directory experience for comparing office and business-support providers.",sections:[["Compare locations","Review country, city, address area, service scope and availability."],["Review provider details","Check the legal provider name, contact information, service terms and independent credentials."],["Make an informed request","Ask about address use, mail handling, access, pricing and refunds before sharing documents."]],action:"Prepare provider enquiry"},
    "Submit Office Documents":{eyebrow:"SECURE DOCUMENT PREPARATION",title:"Submit Office Documents",intro:"Prepare documents requested by a virtual-office or business-service provider.",sections:[["Confirm the recipient","Verify the provider and the reason each document is requested before sharing."],["Prepare files","Use clear, current copies and submit only the pages required."],["Protect your information","Do not upload passwords, payment-card details or unrelated personal records."]],action:"Prepare document submission"},
    "Plans & Billing":{eyebrow:"ACCOUNT & SUBSCRIPTION",title:"Plans & Billing",intro:"Review your QScans account plan and understand how subscription access is managed.",sections:[["Free workspace","Access the features available on the free plan, subject to any published usage limits."],["Paid plans","Review the price, billing interval, included tools, renewal and cancellation terms before checkout."],["Payment confirmation","A paid feature should become available only after the payment provider confirms the transaction securely."],["Receipts & support","Keep your payment reference and contact support if a confirmed payment is not reflected."]],action:"Review account history"},
    "Compliance":{eyebrow:"TRUST & DATA PROTECTION",title:"Compliance Centre",intro:"Understand the safeguards and responsibilities that apply when using QScans.",sections:[["Privacy & data rights","Read the privacy notice and learn how to request access, correction, export or deletion where applicable."],["Security","Use a strong password, sign out on shared devices and share documents only with intended recipients."],["Third-party services","Payment, hosting, identity and provider services may have separate terms and privacy notices."],["Report a concern","Provide the affected page, approximate time and a description. Never include passwords or authentication codes."]],action:"Contact support"},
    "About Us":{eyebrow:"ABOUT QSCANS",title:"QR Code Intelligent Scanner",intro:"QScans brings QR and barcode creation, scanning and productivity tools together in one digital workspace.",sections:[["Create & scan","Generate QR codes and supported barcodes, then scan codes using supported devices and image uploads."],["Productivity","Prepare documents, spreadsheets, presentations and PDF files with the available QScans tools."],["Business workflows","Organise enquiries and explore business-service workflows as integrations become available."],["Our approach","We aim to make everyday digital tasks clearer, accessible and easier to manage."]],action:"Explore QR & Barcode Studio"},
    "FAQ":{eyebrow:"HELP CENTRE",title:"Frequently Asked Questions",intro:"Answers to common questions about using QScans.",sections:[["How do I create a QR code?","Open QR & Barcode Studio, enter a URL or text, choose QR Code and select Generate. Download the result as PNG."],["How do I scan a code?","Open Smart Scanner and allow camera access, or upload a supported image where image scanning is available."],["Can I edit Word documents?","Word Studio supports text editing and DOCX export. Advanced Word features such as tracked changes and macros are not currently supported."],["Can I open Excel and PowerPoint files?","Spreadsheet Studio supports XLSX import/export. Slide Studio supports PPTX creation/export. Feature compatibility is not identical to Microsoft Office."],["Why is a paid feature locked?","Check your account plan and payment status. Access should only change after verified payment confirmation."],["How do I report a problem?","Use Contact Us and include the page name, what you expected, what happened and any non-sensitive error text."]],action:"Contact support"},
    "Terms of Service":{eyebrow:"LEGAL INFORMATION",title:"Terms of Service",intro:"These terms describe the basic conditions for using QScans. Additional terms may apply to paid plans and third-party services.",sections:[["Acceptable use","Use QScans lawfully. Do not misuse the service, interfere with its operation, attempt unauthorised access or process content you have no right to use."],["Your content","You remain responsible for the files, text, links and data you upload or generate and for ensuring you have the necessary rights."],["Availability","Features may depend on device support, browser permissions, service availability and third-party providers. Do not rely on QScans as the sole copy of important records."],["Third-party services","External providers operate under their own terms. QScans does not guarantee their availability, approval decisions or delivery times."],["Payments & cancellation","Prices, billing intervals, renewal, cancellation and refunds must be shown before a purchase. Keep your receipt and payment reference."],["Changes & contact","Terms may be updated as the service develops. Contact QScans for questions about these terms."]],action:"Contact support"},
    "Refund Policy":{eyebrow:"PURCHASE INFORMATION",title:"Refund Policy",intro:"Review the applicable refund and cancellation conditions before completing a purchase.",sections:[["Before you pay","Check the product, plan, price, billing interval, taxes, renewal date and cancellation process."],["Digital subscriptions","Eligibility for refunds depends on the terms displayed at checkout and applicable consumer-protection law."],["Provider services","Third-party service fees, deposits and cancellation terms are governed by the provider's disclosed agreement."],["Request assistance","Include your order reference, date, amount and reason when contacting support. Never send full card numbers or security codes."]],action:"Contact support"},
    "Privacy Policy":{eyebrow:"PRIVACY & PERSONAL DATA",title:"Privacy Policy",intro:"This overview explains the types of information QScans may process to provide account, scanning and productivity features. The detailed policy should be read before submitting personal information.",sections:[["Account information","Account identifiers and profile details are used to authenticate you, manage your workspace and provide support."],["Files & content","Files and text you choose to upload or process may be handled by the services required to provide the requested feature. Avoid uploading unnecessary sensitive information."],["Usage & diagnostics","Technical events, device/browser information and feature activity may be processed to maintain security, troubleshoot issues and improve reliability."],["Payments","Payment details are handled by the selected payment provider. QScans should receive only the transaction information needed to manage billing and access."],["Service providers","Hosting, storage, authentication, analytics and payment providers may process data under their own contractual and privacy obligations."],["Your choices & rights","Depending on applicable law, you may request access, correction, portability, restriction or deletion. Identity verification may be needed to protect your account."],["Retention & security","Information should be retained only as needed for the stated purpose, legal obligations and dispute resolution. No online service can guarantee absolute security."],["Contact & updates","Contact QScans with privacy questions or a data-rights request. This notice should be updated to reflect the live production data flows and applicable jurisdictions."]],action:"Submit a privacy enquiry"},
    "Copyright & Trademark":{eyebrow:"INTELLECTUAL PROPERTY",title:"Copyright & Trademark",intro:"QScans respects intellectual property rights and identifies third-party materials used by the service.",sections:[["QScans identity","The QScans name, logo, original interface, text and original designs are owned by their respective rights holders and may not be reused without permission."],["Third-party rights","QR standards, open-source libraries, trademarks, product names and third-party materials remain with their respective owners."],["Open-source software","Components may be distributed under their respective open-source licences. Refer to each project licence and notices for applicable conditions."],["No affiliation","References to Microsoft, WPS Office or other products describe compatibility or feature comparisons only and do not imply endorsement or affiliation."],["Rights enquiries","If you believe content on QScans infringes your rights, identify the material, the relevant rights and your contact details so the report can be reviewed."]],action:"Contact support"},
    "Contact Us":{eyebrow:"QSCANS SUPPORT",title:"Contact Us",intro:"Send a clear support enquiry so the team can understand and investigate your question.",sections:[["Technical support","Include the page name, browser/device, steps to reproduce and the exact non-sensitive error message."],["Account & billing","Include your account email and transaction reference. Do not send passwords, one-time codes or complete card details."],["Business enquiries","Describe the service, location, timeline and the best way to respond."]],action:"Prepare support message"},
    "Data Subject Rights":{eyebrow:"PERSONAL DATA RIGHTS",title:"Data Subject Rights",intro:"Prepare a request to exercise privacy rights that may apply under the laws governing the processing of your personal information.",sections:[["Access and information","Ask whether QScans processes your personal data and request a copy with information about purposes, categories, recipients and retention where required."],["Correction and deletion","Request correction of inaccurate data or deletion where the applicable legal grounds permit. Some records may need to be retained for legal, security or dispute purposes."],["Restriction, objection and portability","Ask to restrict or object to processing, or request a portable copy where the relevant law provides those rights."],["Identity verification and response","The operator may need proportionate identity verification before responding. A live case-management endpoint and published privacy contact must be configured for online submission."]],action:"Submit a privacy enquiry"},
    "QR Docs Suite":{eyebrow:"QR DOCS · ADVANCED ONLINE WORKSPACE",title:"QR Docs Suite",intro:"A dedicated online productivity workspace for creating, managing and working with documents in your browser. Open the QR Intelligent Scanner web app directly; there is no installer or APK to download.",sections:[["Document creation & editing","Work with document content, Word-compatible files and PDF workflows in the browser. Availability of advanced editing depends on the tools enabled in the connected workspace."],["PDF & document operations","Access supported PDF reading, conversion, combining, resizing, extraction and document preparation tools from the web workspace."],["Office productivity","Explore spreadsheet and presentation workspaces for everyday business documents, data and slides. Format compatibility varies by feature and file."],["Signatures & sharing","Prepare supported documents for signature and sharing. Check access settings and recipient permissions before sending confidential files."],["Templates & business documents","Use available templates and document layouts to prepare proposals, reports, letters, forms and other business materials."],["Online access & account security","Open the web app using the button below and sign in with your QR Intelligent Scanner account. An internet connection is needed for account access and online services. Use only the official qr.mysoftr.app domain."]],action:"Contact support"},
    "Install App":{eyebrow:"OFFICIAL QR INTELLIGENT SCANNER",title:"Access QR Intelligent Scanner",intro:"Open the official QR Intelligent Scanner workspace at qr.mysoftr.app. You can use it directly in a browser or add it to your device home screen for app-like access. This is a web app; no APK download or App Store installation is required.",sections:[["Open the official app","Select “Open QR Intelligent Scanner” below or visit https://qr.mysoftr.app/ in your browser. Check that the address is exactly qr.mysoftr.app before signing in."],["Android phones and tablets","Open https://qr.mysoftr.app/install# in Chrome. Tap the three-dot menu, choose Install app or Add to Home screen (the wording depends on your device), then confirm Install or Add. Open the new QR Intelligent Scanner icon from your home screen or app list."],["iPhone and iPad","Open https://qr.mysoftr.app/install# in Safari. Tap the Share button, scroll to Add to Home Screen, choose Add, then open QR Intelligent Scanner from your home screen. If the option is missing, confirm you are using Safari."],["Windows and Mac computers","Open https://qr.mysoftr.app/ in Chrome or Microsoft Edge. Use the install icon in the address bar if shown, or open the browser menu and choose Install page as app / Install QR Intelligent Scanner. Confirm, then launch it from your desktop, Start menu, Dock or browser apps list."],["Sign in and get started","When the official workspace opens, sign in with your existing QR Intelligent Scanner account. If you are new, use the sign-up option shown on that official site. Follow the on-screen permissions when a feature needs camera, microphone or file access."],["Important access and security notes","QR Intelligent Scanner is accessed as a web-installed app, not an APK or native App Store package. Keep an internet connection available for sign-in and online services. Use only the official domain, sign out on shared devices, and never share your password or one-time codes."]],action:"Contact support"},
    "Qizmoney":{eyebrow:"QIZMONEY DIGITAL ASSETS",title:"Qizmoney",intro:"Explore Qizmoney project information and the official project website. Verify all token details and transaction risks independently before interacting with any digital-asset service.",sections:[["Official project website","Visit qizmoney.pw for the latest project announcements, documentation and official links. Check the domain carefully before connecting a wallet."],["Network information","The project information previously supplied references BNB Smart Chain (BSC), chain ID 56. Confirm the contract address and network details from official project channels before any transaction."],["Token access","A token purchase or presale link must be confirmed against the current official Qizmoney announcement. QScans does not initiate token purchases or hold customer crypto assets through this information page."],["Risk disclosure","Digital assets can be volatile and may result in total loss. Check local laws, wallet permissions, contract audits, liquidity, fees and tax obligations. Never share seed phrases or private keys."]],action:"Contact support"},
    "Settings":{eyebrow:"PERSONAL WORKSPACE",title:"Account Settings",intro:"Manage your sign-in, profile and security preferences.",sections:[["Profile","Keep your account details accurate and use an email address you can access."],["Password & sign-in","Use the account security controls provided by Supabase authentication. Never share sign-in codes."],["Session security","Sign out when using a shared computer and keep your browser up to date."],["Data requests","Use the Compliance Centre for privacy and data-rights information."]],action:"Open account history"},
    "Admin & Security":{eyebrow:"RESTRICTED ADMINISTRATION",title:"Admin & Security",intro:"Administrative access is limited to authorised QScans administrators.",sections:[["Access control","Grant administrative permissions only to trusted, authorised operators."],["Operational review","Review account access, service status, security events and configuration changes."],["Data handling","Use least-privilege access and avoid exposing customer documents or credentials."]],action:"Open account history"}
  };
  const basePage=pageContent[active]||{eyebrow:"QSCANS WORKSPACE",title:active,intro:"Use this workspace to access the tools and information available for this service.",sections:[["Getting started","Choose the relevant tool from the workspace navigation."],["Account access","Some actions require an authenticated account."],["Help","Contact QScans support if you encounter a problem."]],action:"Contact support"};
  const page=cmsPage?{...basePage,...cmsPage,action:basePage.action,sections:Array.isArray(cmsPage.sections)?cmsPage.sections:basePage.sections}:basePage;
  const serviceChecklist=[`Confirm that ${page.title.toLowerCase()} is the service you need.`,`Review the information and any provider terms before sharing documents or making a payment.`,`Keep a copy of your request and any confirmation reference for follow-up.`];
  const [formName,setFormName]=useState(user?.user_metadata?.full_name||"");
  const [formEmail,setFormEmail]=useState(user?.email||"");
  const [formDetails,setFormDetails]=useState("");
  const [formLocation,setFormLocation]=useState("");
  const [prepared,setPrepared]=useState(false);
  const actionClick=()=>{
    setPrepared(false);
    if(page.action==="Explore QR & Barcode Studio")setActive("QR & Barcode Studio");
    else if(page.action==="Review account history"||page.action==="Open account history")setActive("Account History");
    else if(page.action==="Contact support")setActive("Contact Us");
    else document.getElementById("qscans-request-form")?.scrollIntoView({behavior:"smooth",block:"center"});
  };
  const prepareRequest=()=>{
    const body=[`QScans enquiry: ${page.title}`,`Name: ${formName}`,`Email: ${formEmail}`,`Location: ${formLocation}`,`Details: ${formDetails}`].join("\\n");
    const blob=new Blob([body],{type:"text/plain;charset=utf-8"});
    downloadBlob(blob,"qscans-"+active.toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-enquiry.txt");
    setPrepared(true);
  };
  if(active==="Qizmoney") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">QIZMONEY DIGITAL ASSETS</span><h1>Qizmoney</h1><p>Official project information and links. Verify every token detail independently before interacting with a wallet or smart contract.</p><a className="primary-btn" href="https://qizmoney.pw" target="_blank" rel="noreferrer">Visit official Qizmoney website <Globe size={15}/></a></div><img src="https://images.unsplash.com/photo-1639762681485-074b7f938ba0?auto=format&fit=crop&w=900&q=85" alt="Abstract blockchain network visual" style={{width:"min(38%,360px)",borderRadius:18,objectFit:"cover"}}/></div><div className="feature-info-grid"><div><b>Network reference</b><p>Previously supplied project information references BNB Smart Chain (BSC), chain ID 56. Confirm the current official contract address and network details before any transaction.</p></div><div><b>Token access</b><p>The exact current presale or buy-token destination has not been verified in this workspace. Use only a purchase link published on the official Qizmoney site.</p></div><div><b>Risk notice</b><p>Digital assets can be volatile and may result in total loss. Never share wallet seed phrases or private keys. Check local laws, contract details, liquidity, fees and tax obligations.</p></div></div></div>;
  if(active==="Admin & Security"&&legacyRole.toLowerCase()!=="admin") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">ACCESS RESTRICTED</span><h1>Administrator access required</h1><p>This area is only available to authorised QScans administrators.</p></div><ShieldCheck size={42}/></div><Panel title="Permission required"><p className="feature-message">Your account does not currently have administrator privileges. Contact the account owner if you believe this is incorrect.</p></Panel></div>;
  if(active==="QR Docs Suite") return <div className="feature-workspace qrdocs-suite">
    <div className="feature-hero">
      <div><span className="eyebrow">QR DOCS · PROFESSIONAL PRODUCTIVITY SUITE</span><h1>QR Docs Suite</h1>
        <p>A connected workspace for creating, editing, converting, signing and organising business documents. Open the tools inside QScans without leaving this app.</p>
        <div className="feature-actions"><button className={btn} onClick={()=>setActive("Office Suite")}><FileText size={16}/> Open Office Suite <ArrowUpRight size={15}/></button><button className={secondary} onClick={()=>setActive("Documents")}><Save size={15}/> My Documents</button></div>
      </div><FileText size={48}/>
    </div>
    <div className="feature-info-grid">
      <div><b>Document creation</b><p>Write and format documents, build spreadsheets and prepare presentations in the Office workspaces.</p></div>
      <div><b>PDF & file operations</b><p>Scan, extract text, convert, combine, resize, read and prepare supported files for sharing.</p></div>
      <div><b>Business workflows</b><p>Organise templates, signatures, shared documents and team work from one account.</p></div>
    </div>
    <Panel title="Create and edit" description="Choose a workspace to start a new document or continue your productivity work.">
      <div className="feature-info-grid">
        <button className="home-tool-card" onClick={()=>setActive("Word Studio")}><FileText/><b>Word Studio</b><p>Create and edit Word-compatible documents, then export supported formats.</p><span className="home-tool-action">Open Word Studio <ArrowUpRight size={14}/></span></button>
        <button className="home-tool-card" onClick={()=>setActive("Excel Studio")}><Sheet/><b>Excel Studio</b><p>Work with worksheets, formulas, tables, charts and spreadsheet imports.</p><span className="home-tool-action">Open Excel Studio <ArrowUpRight size={14}/></span></button>
        <button className="home-tool-card" onClick={()=>setActive("PowerPoint Studio")}><Presentation/><b>PowerPoint Studio</b><p>Build slide decks, arrange slide content and export PowerPoint files.</p><span className="home-tool-action">Open PowerPoint Studio <ArrowUpRight size={14}/></span></button>
        <button className="home-tool-card" onClick={()=>setActive("PDF Studio")}><FileText/><b>PDF Studio</b><p>Review PDFs, manage pages, add form fields and prepare document exports.</p><span className="home-tool-action">Open PDF Studio <ArrowUpRight size={14}/></span></button>
        <button className="home-tool-card" onClick={()=>setActive("Creative Studio")}><Sparkles/><b>Creative Studio</b><p>Create visual assets and branded artwork in the design workspace.</p><span className="home-tool-action">Open Creative Studio <ArrowUpRight size={14}/></span></button>
        <button className="home-tool-card" onClick={()=>setActive("Template Library")}><Image/><b>Template Library</b><p>Browse available business and document templates.</p><span className="home-tool-action">Browse templates <ArrowUpRight size={14}/></span></button>
      </div>
    </Panel>
    <Panel title="Scan, convert and organise" description="Move files through common document workflows using the tools available in this workspace.">
      <div className="feature-info-grid">
        <button className="home-service-link" onClick={()=>setActive("Document Scanner")}><Camera size={18}/>Document Scanner <ArrowUpRight size={14}/></button>
        <button className="home-service-link" onClick={()=>setActive("Document Converter")}><FileText size={18}/>Document Converter <ArrowUpRight size={14}/></button>
        <button className="home-service-link" onClick={()=>setActive("Document Resizer")}><Image size={18}/>Document Resizer <ArrowUpRight size={14}/></button>
        <button className="home-service-link" onClick={()=>setActive("Document Combiner")}><FileText size={18}/>Document Combiner <ArrowUpRight size={14}/></button>
        <button className="home-service-link" onClick={()=>setActive("Document Reader")}><Search size={18}/>Document Reader <ArrowUpRight size={14}/></button>
        <button className="home-service-link" onClick={()=>setActive("Documents")}><Save size={18}/>My Documents <ArrowUpRight size={14}/></button>
      </div>
    </Panel>
    <Panel title="Sign, share and collaborate" description="Prepare documents for review and business use. Availability depends on your account access and configured services.">
      <div className="feature-info-grid">
        <button className="home-service-link" onClick={()=>setActive("Electronic Signature")}><PenTool size={18}/>Electronic Signature <ArrowUpRight size={14}/></button>
        <button className="home-service-link" onClick={()=>setActive("Document Sharing")}><Globe size={18}/>Document Sharing <ArrowUpRight size={14}/></button>
        <button className="home-service-link" onClick={()=>setActive("Business Workspaces")}><Building2 size={18}/>Business Workspaces <ArrowUpRight size={14}/></button>
        <button className="home-service-link" onClick={()=>setActive("Plans & Billing")}><CreditCard size={18}/>Plans & Billing <ArrowUpRight size={14}/></button>
      </div>
    </Panel>
    <p className="feature-message">Your files remain in the selected tool until you save or export them. Cloud storage, collaboration, signing delivery and other connected features depend on the relevant service being configured and available.</p>
  </div>;
  if(active==="Install App") return <div className="feature-workspace"><div className="feature-hero"><div><span className="eyebrow">OFFICIAL QR INTELLIGENT SCANNER</span><h1>Access QR Intelligent Scanner</h1><p>Open the official QR Intelligent Scanner workspace at qr.mysoftr.app. Use it directly in your browser or add it to your device home screen for app-like access.</p><div className="feature-actions"><a className="primary-btn" href="https://qr.mysoftr.app/" target="_blank" rel="noopener noreferrer">Open QR Intelligent Scanner <Globe size={16}/></a><a className="secondary-btn" href="https://qr.mysoftr.app/install#" target="_blank" rel="noopener noreferrer">View official install guide <Globe size={16}/></a></div></div><QrCode size={48}/></div><div className="feature-info-grid"><div><b>Android phones & tablets</b><p>Open the install guide in Chrome. Tap ⋮, choose Install app or Add to Home screen, then confirm. Launch it from your home screen or app list.</p></div><div><b>iPhone & iPad</b><p>Open the install guide in Safari. Tap Share, choose Add to Home Screen, then tap Add. Open the new icon from your home screen.</p></div><div><b>Windows & Mac</b><p>Open the official app in Chrome or Edge. Use the address-bar install icon or browser menu → Install page as app. Confirm and launch from your desktop, Start menu or Dock.</p></div></div><Panel title="How to access the official workspace" description="Follow these steps to open and use the separate QR Intelligent Scanner service."><div className="feature-detail-list"><div className="feature-list-row"><b>1. Open the official address</b><p>Visit <a href="https://qr.mysoftr.app/" target="_blank" rel="noopener noreferrer">https://qr.mysoftr.app/</a>. Check the domain spelling before entering account details.</p></div><div className="feature-list-row"><b>2. Sign in or create an account</b><p>Use your existing QR Intelligent Scanner login, or select the sign-up option on the official app if you are a new user. Complete any verification requested by that service.</p></div><div className="feature-list-row"><b>3. Grant feature permissions</b><p>Allow camera access when scanning, microphone access when using sound features, and file access when uploading or saving documents. You can manage these permissions in your browser or device settings.</p></div><div className="feature-list-row"><b>4. Add an app icon (optional)</b><p>Use the device-specific steps above or open the <a href="https://qr.mysoftr.app/install#" target="_blank" rel="noopener noreferrer">official installation guide</a>. This installs a web-app shortcut; it is not an APK or a native App Store download.</p></div></div><p className="feature-message">Security: use only qr.mysoftr.app, keep your sign-in details private, and sign out when using a shared device. Internet access is required for sign-in and online features.</p></Panel><Panel title="What is this connection?" description="QScans provides a direct access page to the official QR Intelligent Scanner service."><p>This page links to the separately hosted official workspace. It does not copy, embed, or change the service hosted at qr.mysoftr.app. The Open button takes you directly to that service in a new browser tab.</p></Panel></div>;
  return <div className="feature-workspace">
    <div className="feature-hero"><div><span className="eyebrow">{page.eyebrow}</span><h1>{page.title}</h1><p>{page.intro}</p></div><Sparkles size={42}/></div>
    <div className="feature-info-grid">{page.sections.slice(0,3).map(([heading,body],i)=><div key={heading}><ShieldCheck/><b>{heading}</b><p>{body}</p></div>)}</div>
    {page.sections.length>3&&<Panel title="More information" description="Guidance and important details"><div className="feature-detail-list">{page.sections.slice(3).map(([heading,body])=><div className="feature-list-row" key={heading}><b>{heading}</b><p>{body}</p></div>)}</div></Panel>}
    <Panel title="Before you continue" description={`A practical checklist for ${page.title.toLowerCase()}`}><div className="feature-detail-list">{serviceChecklist.map((item,i)=><div className="feature-list-row" key={i}><b>Step {i+1}</b><p>{item}</p></div>)}</div><p className="feature-message">This workspace prepares information and files. A request, booking or provider service is not submitted or confirmed unless a connected service explicitly confirms it.</p></Panel>
    <Panel title={page.action} description="Prepare an enquiry with the details needed for follow-up.">
      <div id="qscans-request-form" className="feature-request-form">
        <div className="feature-request-grid"><Field label="Your name" value={formName} onChange={e=>setFormName(e.target.value)} placeholder="Full name"/><Field label="Email address" type="email" value={formEmail} onChange={e=>setFormEmail(e.target.value)} placeholder="name@example.com"/><Field label="Location (optional)" value={formLocation} onChange={e=>setFormLocation(e.target.value)} placeholder="City, country"/></div>
        <TextArea label="Request details" rows={5} value={formDetails} onChange={e=>setFormDetails(e.target.value)} placeholder="Describe what you need, relevant dates and any questions. Do not include passwords or payment-card details."/>
        <div className="feature-actions"><button className={btn} onClick={actionClick}>{page.action}</button><button className={secondary} onClick={prepareRequest} disabled={!formEmail.trim()||!formDetails.trim()}><Download size={15}/> Prepare enquiry file</button></div>
        {prepared&&<p className="feature-message">Your enquiry file has been prepared. This does not submit it to a provider; a live submission endpoint must be connected before online requests can be received.</p>}
      </div>
    </Panel>
  </div>;
}
