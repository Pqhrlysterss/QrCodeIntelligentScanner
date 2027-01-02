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
async function fetchCatalogue(endpoint,{force=false}={}){
  const cached=catalogueCache.get(endpoint);
  if(!force&&cached&&cached.expiresAt>Date.now())return cached.data;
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
const formatViews=value=>{const n=Number(value)||0;if(n>=1e9)return (n/1e9).toFixed(1).replace(/\.0$/,"")+"B";if(n>=1e6)return (n/1e6).toFixed(1).replace(/\.0$/,"")+"M";if(n>=1e3)return (n/1e3).toFixed(1).replace(/\.0$/,"")+"K";return String(n);};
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
const cacheKey="qheystv:v3:"+source+":"+tab+":"+String(term||"").trim().toLowerCase();
const legacyKey="qheystv:v2:"+source+":"+tab+":"+String(term||"").trim().toLowerCase();
const saved=reset?(readSavedCatalogue(cacheKey)||readSavedCatalogue(legacyKey)):null;
if(saved){setItems(saved.items);setNextPage(source==="youtube"?(saved.nextPageToken||""):"");if(saved.items.length)setSelected(previous=>previous&&previous._catalogSource===source&&saved.items.some(item=>item.id===previous.id)?previous:{...saved.items[0],_catalogSource:source});}
if(saved&&!force&&reset){setError("");setLoading(false);return;}
setLoading(true);setError("");
try{const params=new URLSearchParams({category:tab});if(term.trim())params.set("q",term.trim());if(token)params.set("pageToken",token);
const endpoint=source==="youtube"?"/api/document-ai?action=youtube&"+params.toString():"/api/document-ai?action=cloudflare-stream&"+new URLSearchParams({category:tab,...(term.trim()?{q:term.trim()}:{})}).toString();
const data=await fetchCatalogue(endpoint,{force});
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
  load({reset:true,term:search,tab:category,token:"",force:true});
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
{selected&&<div className="qheystv-now qheystv-now-under-hero"><div><span className="qheystv-eyebrow">NOW SELECTED</span><h2>{selected.title}</h2><p>{selected.channelTitle||"YouTube"}{Number(selected.viewCount)>0?" · "+formatViews(selected.viewCount)+" views":""}{selected.publishedAt?" · "+new Date(selected.publishedAt).toLocaleDateString():""}</p></div><span className="qheystv-in-app-label">{youtubeCatalogOnly?"This item has no valid playback ID":"Playing inside QheysTV"}</span></div>}
<section id="qheystv-library" ref={libraryRef} className="qheystv-library"><div className="qheystv-section-head"><div><span className="qheystv-eyebrow">DISCOVER</span><h2>{search?"Results for “"+search+"”":activeShelf.label}</h2><p>Search YouTube or browse this shelf. Each shelf refreshes when opened, and Load more retrieves additional pages. Live Events includes broadcast results with live and upcoming labels. Select a result to play it in the large-screen player. {source==="cloudflare"?"This shelf lists ready-to-stream media hosted in your Cloudflare Stream account.":"Use the player controls to adjust volume and seek backward or forward. Sound autoplay is attempted; your browser may require one tap to enable audio."}</p></div><button className="qheystv-refresh" onClick={()=>load({reset:true,term:search,tab:category,token:"",force:true})}>↻ Refresh</button></div>
{error&&<div className="qheystv-error" role="alert">{error}</div>}{loading&&!items.length&&<div className="qheystv-loading">Retrieving the latest QheysTV posts and events…</div>}{!loading&&!error&&!items.length&&<div className="qheystv-empty">No catalogue items are available right now. Please try again later.</div>}
<div className="qheystv-grid">{items.map(item=><button className={"qheystv-card "+(selected?.id===item.id?"chosen":"")} key={item.id} onClick={()=>play(item)}><span className="qheystv-thumb"><img src={item.thumbnail} alt="" loading="lazy"/><i>{String(item.type||item.mediaType||"").toLowerCase().includes("audio")?"♫":"▶"}</i>{item.live&&<b>LIVE</b>}{item.upcoming&&<b className="qheystv-upcoming">UPCOMING</b>}{mediaDuration(item)&&<em className="qheystv-duration">{mediaDuration(item)}</em>}</span><span className="qheystv-card-copy"><strong>{item.title}</strong><small>{item.channelTitle||"YouTube"}{Number(item.viewCount)>0?" · "+formatViews(item.viewCount)+" views":""}</small></span></button>)}</div>
{loading&&items.length>0&&<div className="qheystv-loading">Loading more…</div>}{nextPage&&<div className="qheystv-more"><button disabled={loading} onClick={()=>load({reset:false,term:search,tab:category,token:nextPage})}>Load more</button></div>}</section>

<footer className="qheystv-footer"><b>QheysTV</b><span>QheysTV provides a unified catalogue and an in-app player for authorised direct video and audio sources. Playback availability depends on the media being licensed and configured for streaming.</span></footer></main>;
}
export default Qheystv;
