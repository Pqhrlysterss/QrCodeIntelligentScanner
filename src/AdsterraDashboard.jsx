import React,{useCallback,useEffect,useState} from "react";
import {Activity,RefreshCw,Globe2,Layers,ChartNoAxesCombined,ExternalLink,ShieldCheck,AlertCircle} from "lucide-react";

const today=()=>new Date().toISOString().slice(0,10);
const daysAgo=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.toISOString().slice(0,10)};
const asRows=value=>Array.isArray(value)?value:(Array.isArray(value?.items)?value.items:(Array.isArray(value?.data?.items)?value.data.items:(Array.isArray(value?.data)?value.data:(Array.isArray(value?.results)?value.results:[]))));
const money=value=>{const n=Number(value);return Number.isFinite(n)?n.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:4}):"—"};
const cell=value=>value==null||value===""?"—":typeof value==="object"?JSON.stringify(value):String(value);
export default function AdsterraDashboard({supabase}){
 const [resource,setResource]=useState("domains"),[domains,setDomains]=useState([]),[placements,setPlacements]=useState([]),[smartlinks,setSmartlinks]=useState([]),[stats,setStats]=useState([]);
 const [start,setStart]=useState(daysAgo(6)),[finish,setFinish]=useState(today()),[domain,setDomain]=useState(""),[placement,setPlacement]=useState("");
 const [loading,setLoading]=useState(false),[error,setError]=useState(""),[status,setStatus]=useState("Not checked"),[lastUpdated,setLastUpdated]=useState("");
 const request=useCallback(async(name,extra={})=>{
   const {data:{session}}=await supabase.auth.getSession();
   if(!session?.access_token)throw new Error("Your QScans session expired. Sign in again.");
   const query=new URLSearchParams({resource:name,...extra});
   const response=await fetch("/api/adsterra?"+query.toString(),{headers:{Authorization:"Bearer "+session.access_token,Accept:"application/json"}});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"Adsterra request failed.");
   return result.data;
 },[supabase]);
 const load=useCallback(async()=>{
   setLoading(true);setError("");
   try{
     if(resource==="domains"){
       const [d,p,s]=await Promise.all([request("domains"),request("placements"),request("smartlinks")]);setDomains(asRows(d));setPlacements(asRows(p));setSmartlinks(asRows(s));setStatus("Connected");
     }else if(resource==="placements"){
       const p=await request("placements");setPlacements(asRows(p));setStatus("Connected");
     }else if(resource==="smartlinks"){
       const s=await request("smartlinks");setSmartlinks(asRows(s));setStatus("Connected");
     }else{
       const s=await request("stats",{start_date:start,finish_date:finish,...(domain?{domain}:{}),...(placement?{placement}:{})});
       setStats(asRows(s));setStatus("Connected");
     }
     setLastUpdated(new Date().toLocaleString());
   }catch(e){setError(e.message);setStatus("Needs attention");}
   finally{setLoading(false);}
 },[resource,request,start,finish,domain,placement]);
 useEffect(()=>{load()},[load]);
 const currentRows=resource==="domains"?domains:resource==="placements"?placements:resource==="smartlinks"?smartlinks:stats;
 const title={domains:"Websites",placements:"Ad placements",smartlinks:"Smartlinks",stats:"Performance reports"}[resource];
 const columns=Array.from(new Set(currentRows.flatMap(row=>row&&typeof row==="object"?Object.keys(row):[]))).slice(0,8);
 return <div className="panel module-panel adsterra-dashboard">
   <div className="panel-heading"><div><h2>Adsterra Publisher</h2><p>Secure account connection, active inventory and earnings reporting.</p></div><span className={"preview-label "+(status==="Connected"?"status-connected":"")}>{status}</span></div>
   <div className="stats adsterra-stats">
    <div className="stat-card"><span className="stat-icon purple"><ShieldCheck/></span><div><small>API CONNECTION</small><b>{status}</b><em>Publisher API · server-side token</em></div></div>
    <div className="stat-card"><span className="stat-icon blue"><Globe2/></span><div><small>WEBSITES</small><b>{domains.length}</b><em>Returned by Adsterra</em></div></div>
    <div className="stat-card"><span className="stat-icon green"><Layers/></span><div><small>AD PLACEMENTS</small><b>{placements.length}</b><em>Returned by Adsterra</em></div></div>
   </div>
   <div className="mode-tabs adsterra-tabs">
    {[[ "domains","Websites",Globe2 ],[ "placements","Placements",Layers ],[ "smartlinks","Smartlinks",ExternalLink ],[ "stats","Statistics",ChartNoAxesCombined ]].map(([id,label,Icon])=><button key={id} className={resource===id?"active":""} onClick={()=>setResource(id)}><Icon size={15}/>{label}</button>)}
   </div>
   {resource==="stats"&&<div className="field-row adsterra-filters">
    <label className="field-label">FROM<input type="date" value={start} max={finish} onChange={e=>setStart(e.target.value)}/></label>
    <label className="field-label">TO<input type="date" value={finish} min={start} max={today()} onChange={e=>setFinish(e.target.value)}/></label>
    <label className="field-label">WEBSITE ID<input value={domain} onChange={e=>setDomain(e.target.value)} placeholder="Optional domain ID"/></label>
    <label className="field-label">PLACEMENT ID<input value={placement} onChange={e=>setPlacement(e.target.value)} placeholder="Optional placement ID"/></label>
   </div>}
   <div className="action-row"><button className="primary-btn" onClick={load} disabled={loading}><RefreshCw size={15}/>{loading?"Connecting…":"Refresh "+title}</button><span className="history-footnote">{lastUpdated?"Updated "+lastUpdated:"Connect to load live account data."}</span></div>
   {error&&<div className="notice error-notice"><AlertCircle size={16}/>{error}</div>}
   {!error&&!loading&&currentRows.length===0&&<div className="history-empty">No {title.toLowerCase()} were returned for this account and date range. Check that your QScans domain and ad units are active in Adsterra.</div>}
   {currentRows.length>0&&<div className="history-list adsterra-table"><div className="adsterra-table-title"><b>{title}</b><span>{currentRows.length} records</span></div><div className="adsterra-scroll"><table><thead><tr>{columns.map(k=><th key={k}>{k.replaceAll("_"," ")}</th>)}</tr></thead><tbody>{currentRows.map((row,i)=><tr key={row.id||row.placement_id||row.domain_id||i}>{columns.map(k=><td key={k}>{cell(row[k])}</td>)}</tr>)}</tbody></table></div></div>}
   <p className="history-footnote">Adsterra Publisher API is read-only: it reports websites, placements, Smartlinks and performance. Ad code activation and ad inventory approval remain managed in your Adsterra Publisher account.</p>
 </div>;
}
