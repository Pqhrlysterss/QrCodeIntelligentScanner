import React,{useCallback,useEffect,useRef,useState} from "react";
import "./Qheystv.css";
import AdSlot from "./AdSlot";
const shelves=[
{id:"for-you",label:"For You"},{id:"nollywood",label:"Nollywood"},{id:"bollywood",label:"Bollywood"},{id:"series",label:"Series"},{id:"shows",label:"TV Shows"},{id:"documentaries",label:"Documentaries"},{id:"action",label:"Action Movies"},{id:"wwe",label:"WWE"},{id:"boxing",label:"Boxing"},{id:"live",label:"Live Events"},{id:"movies",label:"Film & Animation"},{id:"autos",label:"Autos & Vehicles"},{id:"music",label:"Music"},{id:"animals",label:"Pets & Animals"},{id:"sports",label:"Sports"},{id:"travel",label:"Travel & Events"},{id:"gaming",label:"Gaming"},{id:"people",label:"People & Blogs"},{id:"comedy",label:"Comedy"},{id:"entertainment",label:"Entertainment"},{id:"news",label:"News & Politics"},{id:"howto",label:"Howto & Style"},{id:"education",label:"Education"},{id:"science",label:"Science & Technology"},{id:"nonprofits",label:"Nonprofits & Activism"},{id:"cartoons",label:"Cartoons"},{id:"nickelodeon",label:"Nickelodeon & Kids"},{id:"football",label:"Football"},{id:"netball",label:"Netball"},{id:"basketball",label:"Basketball"},{id:"rugby",label:"Rugby"},{id:"cricket",label:"Cricket"},{id:"tennis",label:"Tennis"},{id:"athletics",label:"Athletics"},{id:"motorsports",label:"Motorsports"},{id:"trailers",label:"Trailers"}
];
const directMedia=item=>item?.mediaUrl||item?.audioUrl||item?.playbackUrl||item?.streamUrl||item?.media_url||item?.playback_url||"";
const youtubeVideoId=item=>{
  const raw=String(item?.videoId||item?.youtubeId||item?.youtube_id||item?.id||item?.url||item?.watchUrl||"").trim();
  if(/^[A-Za-z0-9_-]{11}$/.test(raw))return raw;
  const match=raw.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|live\/|watch\\?(?:.*&)?v=))([A-Za-z0-9_-]{11})/i);
  return match?.[1]||"";
};
const isAudio=item=>String(item?.mediaType||item?.type||item?.mimeType||"").toLowerCase().startsWith("audio")||!!item?.audioUrl;
const catalogueCache=new Map();
const catalogueInflight=new Map();
async function fetchCatalogue(endpoint){
  const cached=catalogueCache.get(endpoint);
  if(cached&&cached.expiresAt>Date.now())return cached.data;
  if(catalogueInflight.has(endpoint))return catalogueInflight.get(endpoint);
  const task=(async()=>{
    try{
      const response=await fetch(endpoint,{headers:{Accept:"application/json"}});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"QheysTV could not load its catalogue right now.");
      catalogueCache.set(endpoint,{data,expiresAt:Date.now()+60000});
      if(catalogueCache.size>100)catalogueCache.delete(catalogueCache.keys().next().value);
      return data;
    }catch(error){
      if(cached)return cached.data;
      throw error;
    }
  })().finally(()=>catalogueInflight.delete(endpoint));
  catalogueInflight.set(endpoint,task);
  return task;
}
const displayDuration=seconds=>{
  const value=Number(seconds);
  if(!Number.isFinite(value)||value<=0)return "";
  const total=Math.floor(value),hours=Math.floor(total/3600),minutes=Math.floor((total%3600)/60),secs=total%60;
  return hours?hours+":"+String(minutes).padStart(2,"0")+":"+String(secs).padStart(2,"0"):minutes+":"+String(secs).padStart(2,"0");
};
const mediaDuration=item=>item?.eventDurationLabel||displayDuration(item?.eventDurationSeconds)||item?.durationLabel||displayDuration(item?.durationSeconds);
const readSavedCatalogue=key=>{try{const raw=window.localStorage.getItem(key);if(!raw)return null;const saved=JSON.parse(raw);return Array.isArray(saved?.items)?saved:null;}catch{return null;}};
const saveCatalogue=(key,data)=>{try{window.localStorage.setItem(key,JSON.stringify({...data,savedAt:Date.now()}));}catch{}};
function Qheystv(){
const [category,setCategory]=useState("for-you"),[items,setItems]=useState([]),[selected,setSelected]=useState(null),[query,setQuery]=useState(""),[search,setSearch]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState(""),[nextPage,setNextPage]=useState(""),[source,setSource]=useState("youtube");
const hasRequestedCatalogue=useRef(false);
const libraryRef=useRef(null);
const playerRef=useRef(null);
const videoRef=useRef(null);
const audioRef=useRef(null);
const activeShelf=shelves.find(s=>s.id===category)||shelves[0];
const load=useCallback(async({reset=true,term=search,tab=category,token="",force=false}={})=>{
const cacheKey="qheystv:v2:"+source+":"+tab+":"+String(term||"").trim().toLowerCase();
const saved=reset?readSavedCatalogue(cacheKey):null;
if(saved){setItems(saved.items);setNextPage(source==="youtube"?(saved.nextPageToken||""):"");if(saved.items.length)setSelected(previous=>previous&&previous._catalogSource===source&&saved.items.some(item=>item.id===previous.id)?previous:{...saved.items[0],_catalogSource:source});}
if(saved&&!force&&reset){setError("");setLoading(false);return;}
setLoading(true);setError("");
try{const params=new URLSearchParams({category:tab});if(term.trim())params.set("q",term.trim());if(token)params.set("pageToken",token);
const endpoint=source==="youtube"?"/api/document-ai?action=youtube&"+params.toString():"/api/document-ai?action=cloudflare-stream&"+new URLSearchParams({category:tab,...(term.trim()?{q:term.trim()}:{})}).toString();
const data=await fetchCatalogue(endpoint);
const found=Array.isArray(data.items)?data.items:[];
const merged=reset?found:[...items,...found];
setItems(merged);setNextPage(source==="youtube"?(data.nextPageToken||""):"");
if(reset){saveCatalogue(cacheKey,{items:found,nextPageToken:data.nextPageToken||""});setSelected(previous=>{if(previous&&previous._catalogSource===source&&found.some(item=>item.id===previous.id))return previous;return found.length?{...found[0],_catalogSource:source}:null;});}
}catch(e){setError(saved?.items?.length?"Showing previously searched videos. The saved catalogue is available; refresh failed.":(e.message||"Unable to load QheysTV catalogue."));if(reset&&!saved?.items?.length){setItems([]);setSelected(null);}}finally{setLoading(false);}
},[category,search,source,items]);
useEffect(()=>{
  // Load the first catalogue page once on entry, then on deliberate
  // category/search/source changes. The API performs one search per load.
  hasRequestedCatalogue.current=true;
  load({reset:true,term:search,tab:category,token:""});
},[category,search,source]);
const chooseShelf=id=>{setCategory(id);setSearch("");setQuery("");};

const submitSearch=e=>{e.preventDefault();setCategory("for-you");setSearch(query.trim());libraryRef.current?.scrollIntoView({behavior:"smooth",block:"start"});};
// Do not poll YouTube automatically: a saved catalogue is reused without spending
// another Search Queries request. Users can explicitly request a refresh.

const play=item=>{setSelected({...item,_catalogSource:source});playerRef.current?.scrollIntoView({behavior:"smooth",block:"start"});};
useEffect(()=>{if(videoRef.current)videoRef.current.volume=1;if(audioRef.current)audioRef.current.volume=1;},[selected]);
const selectedSource=selected?._catalogSource||source;
const mediaUrl=selected?directMedia(selected):"";
const cloudflarePlayer=selectedSource==="cloudflare"&&selected?.playerUrl;
const youtubeId=selectedSource==="youtube"?youtubeVideoId(selected):"";
const youtubeCatalogOnly=selectedSource==="youtube"&&!mediaUrl&&!youtubeId;
return <main className="qheystv-page">
<header className="qheystv-header"><div className="qheystv-brand"><span className="qheystv-mark">Q</span><span><b>QheysTV</b><small>Entertainment, all in one place</small></span></div>
<form className="qheystv-search" onSubmit={submitSearch}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search movies, shows, sports, music…"/><button type="submit" aria-label="Search">⌕</button></form><span className="qheystv-powered">QHEYSTV STREAMING</span></header>
<div className="qheystv-player-ad-wrap"><AdSlot format="banner" className="qheystv-player-ad"/></div>
<section className="qheystv-hero qheystv-theater"><div ref={playerRef} className="qheystv-hero-screen" aria-label="QheysTV large-screen media player">
{selected&&mediaUrl?(isAudio(selected)?<div className="qheystv-audio-stage"><div className="qheystv-audio-art">♫</div><b>{selected.title}</b><audio key={selected.id} src={mediaUrl} controls autoPlay preload="auto" muted={false} ref={audioRef} onLoadedMetadata={e=>{e.currentTarget.muted=false;e.currentTarget.volume=1;}} onPlay={e=>{e.currentTarget.muted=false;e.currentTarget.volume=1;}}/></div>:<video key={selected.id} src={mediaUrl} controls autoPlay playsInline preload="auto" muted={false} poster={selected.thumbnail||undefined} ref={videoRef} onLoadedMetadata={e=>{e.currentTarget.muted=false;e.currentTarget.volume=1;}} onPlay={e=>{e.currentTarget.muted=false;e.currentTarget.volume=1;}}/>)
:selected&&selectedSource==="cloudflare"&&selected.playerUrl?<iframe key={selected.id} src={selected.playerUrl+(selected.playerUrl.includes("?")?"&":"?")+"autoplay=true&muted=false&preload=true"} title={"QheysTV · "+(selected.title||"Video")} allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>
:selected&&selectedSource==="youtube"&&youtubeId?<iframe key={youtubeId} src={"https://www.youtube.com/embed/"+encodeURIComponent(youtubeId)+"?autoplay=1&mute=0&playsinline=1&controls=1&rel=0&modestbranding=1&enablejsapi=1"} title={"QheysTV · "+(selected.title||"Video")} allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="eager" referrerPolicy="strict-origin-when-cross-origin"/>
:<div className="qheystv-screen-placeholder"><span>Q</span><b>QheysTV</b><small>Select a video or audio title to start playback in this screen.</small></div>}
</div></section>
<div className="qheystv-source-switch" role="group" aria-label="QheysTV catalogues"><button className={source==="youtube"?"active":""} onClick={()=>setSource("youtube")}>QheysTV Catalog</button><button className={source==="cloudflare"?"active":""} onClick={()=>setSource("cloudflare")}>QheysTV Video Library</button></div>
<nav className="qheystv-tabs" aria-label="Entertainment categories">{shelves.map(s=><button key={s.id} className={category===s.id?"active":""} onClick={()=>chooseShelf(s.id)}>{s.label}</button>)}</nav>
{selected&&<div className="qheystv-now qheystv-now-under-hero"><div><span className="qheystv-eyebrow">NOW SELECTED</span><h2>{selected.title}</h2><p>{selected.publishedAt?new Date(selected.publishedAt).toLocaleDateString():""} · QheysTV</p></div><span className="qheystv-in-app-label">{youtubeCatalogOnly?"This item has no valid playback ID":"Playing inside QheysTV"}</span></div>}
<section id="qheystv-library" ref={libraryRef} className="qheystv-library"><div className="qheystv-section-head"><div><span className="qheystv-eyebrow">DISCOVER</span><h2>{search?"Results for “"+search+"”":activeShelf.label}</h2><p>Enter your search and press the search button to retrieve matching videos. New catalogue posts refresh automatically, and Live Events checks current and scheduled broadcasts. Select a result to play an authorised source in the large-screen player. {source==="cloudflare"?"This shelf lists ready-to-stream media hosted in your Cloudflare Stream account.":"Use the player controls to adjust volume and seek backward or forward. Sound autoplay is attempted; your browser may require one tap to enable audio."}</p></div><button className="qheystv-refresh" onClick={()=>load({reset:true,term:search,tab:category,token:"",force:true})}>↻ Refresh</button></div>
{error&&<div className="qheystv-error" role="alert">{error}</div>}{loading&&!items.length&&<div className="qheystv-loading">Retrieving the latest QheysTV posts and events…</div>}{!loading&&!error&&!items.length&&<div className="qheystv-empty">No catalogue items are available right now. Please try again later.</div>}
<div className="qheystv-grid">{items.map(item=><button className={"qheystv-card "+(selected?.id===item.id?"chosen":"")} key={item.id} onClick={()=>play(item)}><span className="qheystv-thumb"><img src={item.thumbnail} alt="" loading="lazy"/><i>{String(item.type||item.mediaType||"").toLowerCase().includes("audio")?"♫":"▶"}</i>{item.live&&<b>LIVE</b>}{item.upcoming&&<b className="qheystv-upcoming">UPCOMING</b>}{mediaDuration(item)&&<em className="qheystv-duration">{mediaDuration(item)}</em>}</span><span className="qheystv-card-copy"><strong>{item.title}</strong><small>QheysTV</small></span></button>)}</div>
{loading&&items.length>0&&<div className="qheystv-loading">Loading more…</div>}{nextPage&&<div className="qheystv-more"><button disabled={loading} onClick={()=>load({reset:false,term:search,tab:category,token:nextPage})}>Load more</button></div>}</section>
<section className="qscans-integrations-footer" aria-label="Platform partners and API integrations" style={{padding:"28px 20px",margin:"24px auto",maxWidth:1180,borderTop:"1px solid #26344b",borderBottom:"1px solid #26344b",textAlign:"center"}}>
  <div style={{fontSize:11,fontWeight:800,letterSpacing:"2px",color:"#94a3b8",marginBottom:8}}>PLATFORM PARTNERS & API INTEGRATIONS</div>
  <h2 style={{fontSize:20,margin:"0 0 8px",color:"inherit"}}>Technology powering QScans</h2>
  <p style={{fontSize:13,opacity:.75,margin:"0 auto 20px",maxWidth:680}}>Connected services and developer platforms used across QScans and QHeystv.</p>
  <div style={{display:"flex",flexWrap:"wrap",justifyContent:"center",alignItems:"center",gap:12}}>
    {[{name:"YouTube",logo:"https://cdn.simpleicons.org/youtube/FF0033"},{name:"Vercel",logo:"https://cdn.simpleicons.org/vercel/000000"},{name:"GitHub",logo:"https://cdn.simpleicons.org/github/181717"},{name:"Meta",logo:"https://cdn.simpleicons.org/meta/0866FF"},{name:"LinkedIn",logo:"https://cdn.simpleicons.org/linkedin/0A66C2"},{name:"Google",logo:"https://cdn.simpleicons.org/google/4285F4"},{name:"Cloudflare",logo:"https://cdn.simpleicons.org/cloudflare/F38020"},{name:"Supabase",logo:"https://cdn.simpleicons.org/supabase/3FCF8E"},{name:"Stripe",logo:"https://cdn.simpleicons.org/stripe/635BFF"},{name:"AudD",logo:"https://www.google.com/s2/favicons?domain=audd.io&sz=64"},{name:"Lenco",logo:"https://www.google.com/s2/favicons?domain=lenco.co&sz=64"},{name:"PawaPay",logo:"https://www.google.com/s2/favicons?domain=pawapay.io&sz=64"}].map(brand=><div key={brand.name} style={{display:"flex",alignItems:"center",gap:11,minWidth:148,padding:"13px 16px",border:"1px solid #cbd5e1",borderRadius:13,background:"#fff",boxShadow:"0 2px 8px rgba(0,0,0,.12)"}}><span style={{width:44,height:44,flex:"0 0 44px",display:"grid",placeItems:"center",background:"#fff",border:"1px solid #e2e8f0",borderRadius:10}}><img src={brand.logo} alt={brand.name+" official brand logo"} loading="lazy" style={{width:36,height:36,objectFit:"contain"}} onError={e=>{e.currentTarget.style.display="none";const f=e.currentTarget.nextElementSibling;if(f)f.style.display="grid";}}/><span aria-hidden="true" style={{display:"none",width:34,height:34,placeItems:"center",borderRadius:7,background:brand.name==="LinkedIn"?"#0A66C2":"#334155",color:"#fff",fontWeight:800,fontSize:brand.name==="LinkedIn"?20:14}}>{brand.name==="LinkedIn"?"in":brand.name.slice(0,1)}</span></span><span style={{fontSize:14,fontWeight:800,color:"#17243b"}}>{brand.name}</span></div>)}
  </div>
  <small style={{display:"block",marginTop:16,fontSize:11,opacity:.65}}>Brand names and logos belong to their respective owners. Their appearance identifies technology integrations and payment services; it does not imply sponsorship or endorsement.</small>
</section>
<footer className="qheystv-footer"><b>QheysTV</b><span>QheysTV provides a unified catalogue and an in-app player for authorised direct video and audio sources. Playback availability depends on the media being licensed and configured for streaming.</span></footer></main>;
}
export default Qheystv;
