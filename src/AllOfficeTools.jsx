import React,{useEffect,useMemo,useState} from "react";
import {BookOpen,FileText,Table2,Presentation,FileSearch,ClipboardList,GitBranch,Users,MessageSquare,History,ShieldCheck,BrainCircuit,Code2,Monitor,RefreshCw,LoaderCircle,ArrowRight,CheckCircle2,LockKeyhole} from "lucide-react";

const groups=[
 {category:"Documents",icon:FileText,tools:[
  ["Word document editor","Create, format and export DOCX documents.","Word Studio","Available"],
  ["Document templates","Start from business letters, reports, proposals, CVs and invoices.","Word Studio","Available"],
  ["Document review and comments","Review document text and collaborate through available workspace tools.","Word Studio","Available"],
  ["Document conversion","Convert supported office and PDF formats.","Document Converter","Available"],
  ["Document builder","Generate structured DOCX documents from templates and content.","Word Studio","Available"]
 ]},
 {category:"Spreadsheets",icon:Table2,tools:[
  ["Spreadsheet editor","Edit workbooks, formulas, tables, filters and charts.","Spreadsheet Studio","Available"],
  ["Workbook import and export","Import and export supported XLSX and CSV workbooks.","Spreadsheet Studio","Available"],
  ["Pivot summaries and charts","Summarise grouped data and visualise selected values.","Spreadsheet Studio","Available"]
 ]},
 {category:"Presentations",icon:Presentation,tools:[
  ["Presentation editor","Create, import and export editable PPTX presentations.","Slide Studio","Available"],
  ["Slide layouts and templates","Build slides with text, shapes, images and speaker notes.","Slide Studio","Available"],
  ["Presentation export","Export supported presentations as PowerPoint files.","Slide Studio","Available"]
 ]},
 {category:"PDF & Forms",icon:FileSearch,tools:[
  ["PDF editor and organiser","Open, reorder, rotate, combine and annotate supported PDFs.","PDF Studio","Available"],
  ["Fillable PDF forms","Add and manage supported fillable PDF fields.","PDF Studio","Available"],
  ["PDF signatures","Add visual signatures and supported certificate signatures.","PDF Studio","Available"],
  ["PDF conversion and OCR","Convert supported files and extract text from scanned pages.","Document Scanner","Available"]
 ]},
 {category:"Collaboration",icon:Users,tools:[
  ["Document sharing","Manage supported document sharing workflows.","Document Sharing","Available"],
  ["Version and activity history","Review available document and account history.","Documents","Available"],
  ["Comments and review workflow","Use available document review and comment features.","Word Studio","Available"]
 ]},
 {category:"AI & Automation",icon:BrainCircuit,tools:[
  ["AI writing assistant","Draft, rewrite, proofread, summarise, translate and expand content.","Word Studio","Available"],
  ["AI presentation and spreadsheet assistance","Generate structured content for office workflows.","Office Suite","Available"],
  ["Document automation","Create repeatable office documents from templates and structured content.","Word Studio","Available"]
 ]},
 {category:"Developer APIs",icon:Code2,tools:[
  ["Document editor integration API","ONLYOFFICE Docs API can initialise an editor when a compatible Docs server is configured.","Office Suite","Server required"],
  ["Conversion API","ONLYOFFICE conversion service requires a configured Docs server endpoint.","Document Converter","Server required"],
  ["Document Builder API","ONLYOFFICE Document Builder requires its service/runtime to be deployed.","Word Studio","Server required"]
 ]}
];

export default function AllOfficeTools({onNavigate=()=>{}}){
 const [status,setStatus]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const load=async()=>{
  setLoading(true);setError("");
  try{
   const response=await fetch("/api/office-tools",{headers:{Accept:"application/json"},cache:"no-store"});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error||"Office integration status could not be loaded.");
   setStatus(data);
  }catch(e){setError(e.message||"Unable to check the office API integration.");}
  finally{setLoading(false);}
 };
 useEffect(()=>{load();},[]);
 const count=useMemo(()=>groups.reduce((n,g)=>n+g.tools.length,0),[]);
 return <div className="feature-workspace">
  <section className="feature-hero"><div><span className="eyebrow">QSCANS · OFFICE PRODUCTIVITY</span><h1>All Office Tools</h1><p>Explore office capabilities in one QScans workspace. Open the native QScans editors and tools directly without being redirected to an external office website.</p><div className="feature-actions"><button className="primary-btn" onClick={()=>onNavigate("Office Suite")}>Open QScans Office Suite <ArrowRight size={15}/></button><button className="secondary-btn" onClick={load} disabled={loading}><RefreshCw size={15}/> Check API connection</button></div></div><BookOpen size={42}/></section>
  <section className="feature-panel" style={{marginTop:18}}>
   <div className="feature-panel-head"><div><h2>Office capability catalogue</h2><p>{count} tools and integration capabilities organised inside QScans.</p></div><span className="preview-label">QSCANS WORKSPACE</span></div>
   <div className="notice"><ShieldCheck size={16}/> Tool cards open QScans pages. No ONLYOFFICE website redirects or external office-platform embeds are used on this page.</div>
   <div className="feature-panel-head" style={{marginTop:18}}><div><h3>ONLYOFFICE API connection</h3><p>Connection status for optional server-side Docs API services.</p></div>{loading?<LoaderCircle size={18}/>:status?.configured?<CheckCircle2 color="#23834d" size={20}/>:<LockKeyhole size={20}/>}</div>
   {error?<div className="feature-message" role="alert">{error}</div>:<div className="feature-message">{status?.configured?(status?.reachable?"ONLYOFFICE Docs server is reachable.":"ONLYOFFICE Docs is configured but its health check did not succeed."):"No ONLYOFFICE Docs API server has been configured for this QScans project yet."}{status?.serverVersion?" · Version "+status.serverVersion:""}</div>}
   <p className="history-footnote">Important: the official Docs API is an integration interface for a separately hosted ONLYOFFICE Docs server; it is not a public endpoint that returns every product feature as a ready-made catalogue. Editing and conversion API operations require that server and its applicable licence.</p>
   {groups.map(group=>{const Icon=group.icon;return <section key={group.category} style={{marginTop:24}}><div className="feature-panel-head"><div><h3>{group.category}</h3><p>{group.tools.length} capabilities</p></div><Icon size={20}/></div><div className="feature-info-grid">{group.tools.map(([name,description,route,state])=><article key={name} className="feature-card"><h3>{name}</h3><p>{description}</p><div className="feature-actions"><button type="button" className="secondary-btn" onClick={()=>onNavigate(route)}>Open in QScans <ArrowRight size={14}/></button>{state==="Available"?<span className="qscans-tool-status"><CheckCircle2 size={13}/> QScans tool</span>:<span className="qscans-tool-status pending"><LockKeyhole size={13}/> Docs server required</span>}</div></article>)}</div></section>;})}
  </section>
 </div>;
}
