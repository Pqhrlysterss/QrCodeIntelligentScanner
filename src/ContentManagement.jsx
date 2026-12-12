import React,{useEffect,useMemo,useState} from "react";
import {Save,RefreshCw,Eye,EyeOff,FileText,ShieldCheck,Search} from "lucide-react";

const slugify=value=>String(value||"").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,120);
const toSections=value=>Array.isArray(value)?value:[];
export default function ContentManagement({supabase,user,pages=[]}) {
  const [records,setRecords]=useState([]);
  const [selected,setSelected]=useState("home");
  const [title,setTitle]=useState("");
  const [eyebrow,setEyebrow]=useState("");
  const [intro,setIntro]=useState("");
  const [sectionsText,setSectionsText]=useState("[]");
  const [published,setPublished]=useState(true);
  const [search,setSearch]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [loadError,setLoadError]=useState("");
  const pageOptions=useMemo(()=>[{name:"Public Homepage",slug:"home"},...pages.filter(x=>x!=="Content Management"&&x!=="Overview").map(name=>({name,slug:slugify(name)}))],[pages]);
  const load=async()=>{
    if(!supabase)return;
    setBusy(true);setLoadError("");setNotice("");
    const {data,error}=await supabase.from("qscans_site_content").select("id,page_slug,title,eyebrow,intro,sections,published,updated_at").order("page_slug");
    if(error)setLoadError(error.message);else setRecords(data||[]);
    setBusy(false);
  };
  useEffect(()=>{load();},[supabase]);
  useEffect(()=>{
    const row=records.find(x=>x.page_slug===selected);
    const page=pageOptions.find(x=>x.slug===selected);
    setTitle(row?.title||page?.name||"New page");
    setEyebrow(row?.eyebrow||"");
    setIntro(row?.intro||"");
    setSectionsText(JSON.stringify(toSections(row?.sections),null,2));
    setPublished(row?.published??true);
    setNotice("");
  },[selected,records,pageOptions]);
  const filtered=pageOptions.filter(x=>(x.name+" "+x.slug).toLowerCase().includes(search.toLowerCase()));
  const save=async()=>{
    if(!supabase||!user?.id)return;
    let sections;
    try{sections=JSON.parse(sectionsText);if(!Array.isArray(sections)||sections.some(x=>!Array.isArray(x)||x.length<2||typeof x[0]!=="string"||typeof x[1]!=="string"))throw new Error("Sections must be a JSON array of [heading, body] pairs.");}
    catch(e){setNotice(e.message||"Sections JSON is invalid.");return;}
    if(!title.trim()||!intro.trim()){setNotice("Enter a page title and introduction before saving.");return;}
    setBusy(true);setNotice("");
    const payload={page_slug:selected,title:title.trim(),eyebrow:eyebrow.trim(),intro:intro.trim(),sections,published,updated_by:user.id,updated_at:new Date().toISOString()};
    const {data,error}=await supabase.from("qscans_site_content").upsert(payload,{onConflict:"page_slug"}).select("id,page_slug,title,eyebrow,intro,sections,published,updated_at").single();
    if(error)setNotice("Save failed: "+error.message);
    else{setRecords(old=>[...old.filter(x=>x.page_slug!==selected),data]);setNotice("Page content saved. Published content is now available to visitors.");}
    setBusy(false);
  };
  const existing=records.find(x=>x.page_slug===selected);
  const previewSections=(()=>{try{const x=JSON.parse(sectionsText);return Array.isArray(x)?x:[];}catch{return[];}})();
  return <div className="feature-workspace">
    <div className="feature-hero"><div><span className="eyebrow">OWNER-ONLY CONTROL CENTRE</span><h1>Content Management</h1><p>Edit page titles, section headings, page copy and publication status across the QScans website. Changes are stored in Supabase and applied to compatible content pages.</p></div><ShieldCheck size={42}/></div>
    <div className="feature-info-grid"><div><FileText/><b>{pageOptions.length} editable page records</b><p>Homepage plus every workspace and information route.</p></div><div><ShieldCheck/><b>Owner-only editing</b><p>Database policies restrict all writes to the authorised owner account.</p></div><div><Eye/><b>Publish control</b><p>Unpublished records are hidden from public readers.</p></div></div>
    {loadError&&<p className="feature-message" role="alert">Could not load saved content: {loadError}</p>}
    <section className="feature-panel">
      <div className="feature-panel-head"><div><h2>Pages and content</h2><p>Select a page to edit its content fields.</p></div><button className="secondary-btn" onClick={load} disabled={busy}><RefreshCw size={15}/> Refresh</button></div>
      <label className="feature-field"><span>Find a page</span><div className="content-cms-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search page names…"/></div></label>
      <div className="content-cms-layout">
        <div className="content-cms-list">{filtered.map(page=>{const row=records.find(x=>x.page_slug===page.slug);return <button key={page.slug} className={selected===page.slug?"selected":""} onClick={()=>setSelected(page.slug)}><span><b>{page.name}</b><small>/{page.slug}</small></span>{row?<span className={"content-cms-status "+(row.published?"live":"draft")}>{row.published?"Published":"Draft"}</span>:<span className="content-cms-status draft">Default</span>}</button>;})}</div>
        <div className="content-cms-editor">
          <div className="content-cms-editor-top"><div><b>{pageOptions.find(x=>x.slug===selected)?.name||selected}</b><small>{existing?"Saved record · "+new Date(existing.updated_at).toLocaleString():"Using built-in page copy until first save"}</small></div><span className="content-cms-status live">Owner access</span></div>
          <label className="feature-field"><span>Page title</span><input value={title} onChange={e=>setTitle(e.target.value)} maxLength={180}/></label>
          <label className="feature-field"><span>Eyebrow / category label</span><input value={eyebrow} onChange={e=>setEyebrow(e.target.value)} maxLength={180} placeholder="e.g. QSCANS WORKSPACE"/></label>
          <label className="feature-field"><span>Introduction / main description</span><textarea rows={4} value={intro} onChange={e=>setIntro(e.target.value)} maxLength={5000}/></label>
          <label className="feature-field"><span>Page sections (JSON heading/body pairs)</span><textarea className="content-cms-json" rows={12} spellCheck="false" value={sectionsText} onChange={e=>setSectionsText(e.target.value)}/><small>Format: [["Section heading","Section copy"],["Another heading","Another description"]]</small></label>
          <label className="content-cms-publish"><input type="checkbox" checked={published} onChange={e=>setPublished(e.target.checked)}/><span>{published?<Eye size={15}/>:<EyeOff size={15}/>} Publish this page content for visitors</span></label>
          <div className="feature-actions"><button className="primary-btn" onClick={save} disabled={busy}><Save size={15}/>{busy?"Saving…":"Save page content"}</button><button className="secondary-btn" onClick={()=>{const row=records.find(x=>x.page_slug===selected);setTitle(row?.title||pageOptions.find(x=>x.slug===selected)?.name||"");setEyebrow(row?.eyebrow||"");setIntro(row?.intro||"");setSectionsText(JSON.stringify(toSections(row?.sections),null,2));setPublished(row?.published??true);setNotice("Editor reset to the last saved version.");}}>Reset editor</button></div>
          {notice&&<p className="feature-message" role="status">{notice}</p>}
        </div>
      </div>
    </section>
    <section className="feature-panel"><div className="feature-panel-head"><div><h2>Content preview</h2><p>Preview of the current editor fields.</p></div></div><div className="content-cms-preview"><small>{eyebrow||"QSCANS WORKSPACE"}</small><h2>{title||"Page title"}</h2><p>{intro||"Your page introduction will appear here."}</p>{previewSections.map((s,i)=><article key={i}><b>{s[0]}</b><p>{s[1]}</p></article>)}</div></section>
    <p className="feature-message">This console edits the shared page-copy fields (title, eyebrow, introduction and section blocks). Interactive tool interfaces, payment settings, navigation structure and legal/transaction logic remain code-controlled so content edits cannot accidentally disable app functionality.</p>
  </div>;
}
