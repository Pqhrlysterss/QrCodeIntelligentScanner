import React,{useEffect,useMemo,useRef,useState} from "react";
import {Edit3,MousePointer2,Save,Undo2,X,Image as ImageIcon,Palette,Type,Move,Check} from "lucide-react";

const ROOT=".app-shell";
const KEY="visual_native_overrides";
const cssProps={background:"backgroundColor",color:"color",fontSize:"fontSize",fontWeight:"fontWeight",textAlign:"textAlign",padding:"padding",radius:"borderRadius",width:"width",margin:"margin"};
const getSelector=(node,root,rootSelector)=>{
 if(node.id)return "#"+CSS.escape(node.id);
 const parts=[];let current=node;
 while(current&&current!==root){
  const tag=current.tagName?.toLowerCase();if(!tag)break;
  let index=1,peer=current;
  while((peer=peer.previousElementSibling))if(peer.tagName===current.tagName)index++;
  parts.unshift(tag+":nth-of-type("+index+")");current=current.parentElement;
 }
 return rootSelector+" "+parts.join(" > ");
};
const safeStyle=value=>String(value||"").slice(0,80);

export default function NativeVisualEditor({supabase,user,page,isOwner,onManagePages}){
 const [enabled,setEnabled]=useState(()=>new URLSearchParams(window.location.search).get("visual-edit")==="1"),[selected,setSelected]=useState(null),[values,setValues]=useState({}),[overrides,setOverrides]=useState({}),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(false),[notice,setNotice]=useState("");
 const selectedNode=useRef(null),initialStyle=useRef(null);
 const rootSelector=page==="home"?".qscans-site":ROOT;
 const slug=String(page||"home").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,120)||"home";
 const pageOverrides=useMemo(()=>overrides?.pages?.[slug]||[],[overrides,slug]);

 useEffect(()=>{
  if(!supabase)return;
  let alive=true;
  supabase.from("qscans_site_settings").select("setting_value").eq("setting_key",KEY).maybeSingle().then(({data,error})=>{
   if(alive&&!error&&data?.setting_value)setOverrides(data.setting_value);
  });
  return()=>{alive=false;};
 },[supabase]);

 useEffect(()=>{
  const root=document.querySelector(rootSelector);if(!root)return;
  for(const item of pageOverrides){
   try{
    const node=root.querySelector(item.selector?.replace(rootSelector+" ",""));
    if(!node)continue;
    Object.entries(item.styles||{}).forEach(([key,value])=>{const prop=cssProps[key];if(prop&&value)node.style[prop]=value;});
    if(typeof item.text==="string"&&node.children.length===0)node.textContent=item.text;
    if(node.tagName==="IMG"&&item.imageSrc)node.src=item.imageSrc;
    if(node.tagName==="IMG"&&item.alt)node.alt=item.alt;
    if(node.tagName==="A"&&item.href)node.href=item.href;
   }catch{}
  }
 },[pageOverrides,page]);

 useEffect(()=>{
  if(!enabled)return;
  const selectorList="h1,h2,h3,h4,h5,h6,p,a,button,img,article,section,li,label,input,textarea,select,b,strong,span,div";
  const onSelect=event=>{
   const path=typeof event.composedPath==="function"?event.composedPath():[];
   const target=event.target instanceof Element?event.target:null;
   if(target?.closest(".qscans-native-editor-panel, .qscans-native-edit-launch"))return;
   const root=document.querySelector(rootSelector);
   if(!root)return;
   let node=path.find(item=>item instanceof Element&&item.matches(selectorList)&&root.contains(item));
   if(!node&&target)node=target.closest(selectorList);
   if(!node||!root.contains(node)||node.closest(".qscans-native-editor-panel, .qscans-native-edit-launch"))return;
   if(node===root)return;
   event.preventDefault();
   event.stopPropagation();
   if(typeof event.stopImmediatePropagation==="function")event.stopImmediatePropagation();
   const selector=getSelector(node,root,rootSelector),computed=window.getComputedStyle(node);
   selectedNode.current=node;
   initialStyle.current={style:node.getAttribute("style"),text:node.children.length===0?node.textContent:null,src:node.tagName==="IMG"?node.getAttribute("src"):null,alt:node.tagName==="IMG"?node.alt:null,href:node.tagName==="A"?node.getAttribute("href"):null};
   const leaf=node.children.length===0&&!["INPUT","TEXTAREA","SELECT","BUTTON"].includes(node.tagName);
   const found=pageOverrides.find(x=>x.selector===selector)||{};
   const next={
    selector,tag:node.tagName.toLowerCase(),text:leaf?(found.text??node.innerText??""):"",
    imageSrc:node.tagName==="IMG"?(found.imageSrc||node.src||""):"",
    alt:node.tagName==="IMG"?(found.alt||node.alt||""):"",
    href:node.tagName==="A"?(found.href||node.getAttribute("href")||""):"",
    styles:found.styles||{},
    currentStyles:{background:computed.backgroundColor,color:computed.color,fontSize:computed.fontSize,fontWeight:computed.fontWeight,textAlign:computed.textAlign,padding:computed.padding,borderRadius:computed.borderRadius,width:computed.width,margin:computed.margin}
   };
   setSelected(next);
   setValues(next);
   setNotice("Selected "+next.tag+" element. Edit it in this panel, then choose Save changes.");
  };
  document.addEventListener("click",onSelect,true);
  return()=>document.removeEventListener("click",onSelect,true);
 },[enabled,pageOverrides,rootSelector]);

 useEffect(()=>{
  if(!enabled)return;
  const root=document.querySelector(rootSelector);
  if(root)root.style.outline="2px dashed #7c6df0";
  return()=>{if(root)root.style.outline="";};
 },[enabled,rootSelector]);

 const update=(key,value)=>{
  setValues(old=>{
   const next={...old,[key]:value};
   const node=selectedNode.current;
   if(node){
    if(key==="text"&&node.children.length===0)node.textContent=value;
    else if(key==="imageSrc"&&node.tagName==="IMG")node.src=value;
    else if(key==="alt"&&node.tagName==="IMG")node.alt=value;
    else if(key==="href"&&node.tagName==="A")node.href=value;
    else if(cssProps[key])node.style[cssProps[key]]=value;
   }
   return next;
  });
 };
 const updateStyle=(key,value)=>{const clean=safeStyle(value);setValues(old=>({...old,styles:{...old.styles,[key]:clean}}));const node=selectedNode.current;if(node&&cssProps[key])node.style[cssProps[key]]=clean;};
 const uploadImage=async event=>{const file=event.target.files?.[0];if(!file)return;if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>10*1024*1024){setNotice("Choose a PNG, JPEG, WebP or GIF image up to 10 MB.");return;}setUploading(true);const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");const path="visual-editor/"+slug+"/"+Date.now()+"-"+safeName;const {error}=await supabase.storage.from("qscans-site-media").upload(path,file,{upsert:false,contentType:file.type,cacheControl:"3600"});if(error)setNotice("Image upload failed: "+error.message);else{const {data}=supabase.storage.from("qscans-site-media").getPublicUrl(path);update("imageSrc",data.publicUrl);setNotice("Image uploaded. Save changes to publish it.");}setUploading(false);event.target.value="";};
 const save=async()=>{
  if(!selected||!supabase||!user?.id)return;
  setBusy(true);setNotice("");
  const saved={selector:selected.selector,styles:values.styles||{}};
  if(values.text!==selected.text)saved.text=values.text;
  else if(values.text)saved.text=values.text;
  if(values.imageSrc)saved.imageSrc=values.imageSrc;
  if(values.alt)saved.alt=values.alt;
  if(values.href)saved.href=values.href;
  const next={...overrides,pages:{...(overrides.pages||{}),[slug]:[...(overrides.pages?.[slug]||[]).filter(x=>x.selector!==saved.selector),saved]}};
  const {error}=await supabase.from("qscans_site_settings").upsert({setting_key:KEY,setting_value:next,updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:"setting_key"});
  if(error)setNotice("Could not save this design change: "+error.message);
  else{setOverrides(next);setSelected(null);selectedNode.current=null;setNotice("Design change saved for this page.");}
  setBusy(false);
 };
 const reset=()=>{
  const node=selectedNode.current,snapshot=initialStyle.current;
  if(node&&snapshot){if(snapshot.style===null)node.removeAttribute("style");else node.setAttribute("style",snapshot.style);if(snapshot.text!==null)node.textContent=snapshot.text;if(node.tagName==="IMG"){if(snapshot.src===null)node.removeAttribute("src");else node.setAttribute("src",snapshot.src);node.alt=snapshot.alt||"";}if(node.tagName==="A"){if(snapshot.href===null)node.removeAttribute("href");else node.setAttribute("href",snapshot.href);}}
  setSelected(null);selectedNode.current=null;initialStyle.current=null;setNotice("Unsaved changes to this selection were reverted.");
 };
 if(!isOwner||!user)return null;
 return <>
  <button type="button" className="qscans-native-edit-launch" onClick={()=>{setEnabled(v=>!v);setSelected(null);setNotice("");}}><Edit3 size={16}/>{enabled?"Exit visual edit":"Edit this page"}</button>
  {enabled&&<aside className="qscans-native-editor-panel" aria-label="Native page visual editor">
   <header><div><b><MousePointer2 size={16}/> Visual editor</b><small>Click any item on this page to select it.</small></div><button type="button" onClick={()=>{setEnabled(false);setSelected(null);}} aria-label="Close editor"><X size={17}/></button></header>
   <div className="qscans-native-editor-page"><span>PAGE</span><b>{page||"Homepage"}</b><small>Edits apply to this page only.</small><button type="button" className="qscans-native-manage-pages" onClick={onManagePages}>Manage pages, content & publishing ↗</button></div>
   {notice&&<p className="qscans-native-editor-notice">{notice}</p>}
   {!selected?<div className="qscans-native-editor-empty"><MousePointer2 size={24}/><b>Select an element</b><p>Choose a heading, paragraph, image, card, link or other visible component in the page.</p></div>:<>
    <div className="qscans-native-editor-selected"><b>{selected.tag.toUpperCase()}</b><small>{selected.selector}</small></div>
    {selected.text!==""&&<label><span><Type size={14}/> Text content</span><textarea rows={3} value={values.text||""} onChange={e=>update("text",e.target.value)}/></label>}
    {selected.tag==="img"&&<><label><span><ImageIcon size={14}/> Image URL</span><input value={values.imageSrc||""} onChange={e=>update("imageSrc",e.target.value)}/></label><label><span>Upload replacement image</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploading} onChange={uploadImage}/></label><label><span>Image alt text</span><input value={values.alt||""} onChange={e=>update("alt",e.target.value)}/></label></>}
    {selected.tag==="a"&&<label><span>Link destination</span><input value={values.href||""} onChange={e=>update("href",e.target.value)}/></label>}
    <div className="qscans-native-editor-section"><b><Palette size={14}/> Design</b>
     {Object.keys(cssProps).map(key=><label key={key}><span>{key==="radius"?"Corner radius":key==="fontSize"?"Font size":key==="fontWeight"?"Font weight":key==="textAlign"?"Text alignment":key[0].toUpperCase()+key.slice(1)}</span><input value={values.styles?.[key]||""} onChange={e=>updateStyle(key,e.target.value)} placeholder={selected.currentStyles?.[key]||"e.g. 16px, #ffffff, 100%"}/></label>)}
    </div>
    <div className="qscans-native-editor-actions"><button type="button" className="qscans-native-save" onClick={save} disabled={busy}><Save size={15}/>{busy?"Saving…":"Save changes"}</button><button type="button" onClick={reset}><Undo2 size={15}/>Clear selection</button></div>
   </>}
   <p className="qscans-native-editor-foot">Visual edits change text, images, links and styling. They do not replace the underlying scanner logic, form validation, payment code or database workflows.</p>
  </aside>}
  <style>{`
   .qscans-native-edit-launch{position:fixed;right:22px;bottom:22px;z-index:10020;border:0;border-radius:999px;background:#29224f;color:#fff;padding:12px 17px;display:flex;align-items:center;gap:8px;font-weight:700;box-shadow:0 8px 30px #1113;cursor:pointer}
   .qscans-native-editor-panel{position:fixed;z-index:10030;right:16px;top:76px;bottom:16px;width:min(500px,calc(100vw - 32px));overflow:auto;background:#fff;color:#1d2940;border:1px solid #dce2ed;border-radius:16px;box-shadow:0 18px 55px #1114;padding:20px;font:14px/1.5 Inter,Arial,sans-serif}
   .qscans-native-editor-panel header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;background:#fff;color:#1d2940;padding:0 0 12px;border-bottom:1px solid #e8ebf2}
   .qscans-native-editor-panel header b,.qscans-native-editor-panel header small{display:flex;align-items:center;gap:7px}.qscans-native-editor-panel header small{display:block;color:#6c7890;margin-top:4px}.qscans-native-editor-panel button{cursor:pointer}
   .qscans-native-editor-panel header button{border:0;background:#f1f3f8;border-radius:8px;padding:7px}
   .qscans-native-editor-page{display:grid;grid-template-columns:1fr auto;gap:3px;margin:12px 0;padding:10px;background:#f5f6fb;border-radius:9px}.qscans-native-editor-page span,.qscans-native-editor-page small{grid-column:1/-1;color:#737f96;font-size:11px}.qscans-native-editor-notice{padding:8px;background:#f4f2ff;border-radius:8px;font-size:12px}
   .qscans-native-editor-empty{text-align:center;padding:24px 8px;color:#65718a}.qscans-native-editor-empty b{display:block;color:#24334b;margin-top:8px}.qscans-native-editor-empty p{font-size:12px}
   .qscans-native-editor-selected{display:grid;gap:4px;padding:9px;border:1px solid #dfe4ef;border-radius:8px;margin:12px 0}.qscans-native-editor-selected small{font-size:10px;color:#77839a;overflow-wrap:anywhere}
   .qscans-native-editor-panel label{display:grid;gap:5px;margin:10px 0}.qscans-native-editor-panel label span{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:650}.qscans-native-editor-panel input,.qscans-native-editor-panel textarea{width:100%;min-width:0;border:1px solid #dce2ed;border-radius:8px;padding:9px;font:13px Inter,Arial,sans-serif;color:#1d2940;background:#fff}
   .qscans-native-editor-section{border-top:1px solid #e8ebf2;margin-top:14px;padding-top:12px}.qscans-native-editor-section>b{display:flex;align-items:center;gap:7px}
   .qscans-native-editor-actions{display:flex;gap:8px;margin-top:14px}.qscans-native-editor-actions button{border:0;border-radius:8px;padding:10px;display:flex;align-items:center;gap:6px}.qscans-native-save{background:#29224f;color:#fff}.qscans-native-editor-foot{font-size:11px;color:#6f7c92;border-top:1px solid #e8ebf2;padding-top:12px;margin-top:16px}
   body:has(.qscans-native-editor-panel) ${rootSelector}{outline:2px dashed #7c6df0;outline-offset:-4px}.qscans-native-manage-pages{grid-column:1/-1;border:1px solid #d9dff0;background:#fff;color:#40368c;border-radius:7px;padding:8px;font-weight:650;text-align:left}
  `}</style>
 </>;
}
