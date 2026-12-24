import React,{useEffect,useState} from "react";
import {FileText,Table2,Presentation,FileSearch,FileImage,PenTool,Download,RefreshCw,ArrowUpRight,LoaderCircle} from "lucide-react";

const icons={word:FileText,spreadsheet:Table2,presentation:Presentation,pdf:FileSearch,document:FileText,creative:PenTool,scan:FileImage,export:Download};
export default function OfficeSuites({onNavigate=()=>{}}){
 const [tools,setTools]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const load=async()=>{setLoading(true);setError("");try{const response=await fetch("/api/office-tools",{headers:{Accept:"application/json"},cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Office tools catalogue could not be loaded.");setTools(Array.isArray(data.tools)?data.tools:[]);}catch(e){setError(e.message||"Unable to load the Office tools catalogue.");}finally{setLoading(false);}};
 useEffect(()=>{load();},[]);
 const groups=[...new Set(tools.map(x=>x.category||"Office"))];
 return <div className="feature-workspace">
  <section className="feature-hero"><div><span className="eyebrow">QSCANS PRODUCTIVITY PLATFORM</span><h1>Office suites</h1><p>One connected workspace for documents, spreadsheets, presentations, PDFs and creative production. This catalogue is loaded from the QScans tools API.</p><button className="primary-btn" onClick={()=>onNavigate("Office Suite")}><ArrowUpRight size={16}/>Open complete Office Suite</button></div><FileText size={42}/></section>
  <div className="feature-panel" style={{marginTop:18}}><div className="feature-panel-head"><div><h2>Available tools</h2><p>{loading?"Retrieving tools from the application API…":tools.length+" tools returned by the API."}</p></div><button className="secondary-btn" onClick={load} disabled={loading}><RefreshCw size={15}/>Refresh API</button></div>
  {loading?<div className="feature-message"><LoaderCircle size={16}/> Loading tool catalogue…</div>:error?<div className="feature-message" role="alert">{error} <button className="secondary-btn" onClick={load}>Try again</button></div>:tools.length===0?<div className="feature-message">The API returned no available tools.</div>:groups.map(group=><section key={group} style={{marginTop:22}}><h3>{group}</h3><div className="feature-info-grid">{tools.filter(x=>(x.category||"Office")===group).map(tool=>{const Icon=icons[tool.icon]||FileText;return <article key={tool.id} className="feature-card"><span className="stat-icon purple"><Icon size={20}/></span><h3>{tool.name}</h3><p>{tool.description}</p><button className="secondary-btn" onClick={()=>onNavigate(tool.route)}>{tool.actionLabel||"Open tool"} <ArrowUpRight size={14}/></button></article>;})}</div></section>)}
  </div>
 </div>;
}
