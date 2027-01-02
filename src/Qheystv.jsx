import React,{useCallback,useEffect,useRef,useState} from "react";
import "./Qheystv.css";
import AdSlot from "./AdSlot";
const shelves=[
{id:"for-you",label:"For You"},{id:"nollywood",label:"Nollywood"},{id:"bollywood",label:"Bollywood"},{id:"series",label:"Series"},{id:"shows",label:"TV Shows"},{id:"documentaries",label:"Documentaries"},{id:"action",label:"Action Movies"},{id:"wwe",label:"WWE"},{id:"boxing",label:"Boxing"},{id:"live",label:"Live Events"},{id:"movies",label:"Film & Animation"},{id:"autos",label:"Autos & Vehicles"},{id:"music",label:"Music"},{id:"animals",label:"Pets & Animals"},{id:"sports",label:"Sports"},{id:"travel",label:"Travel & Events"},{id:"gaming",label:"Gaming"},{id:"people",label:"People & Blogs"},{id:"comedy",label:"Comedy"},{id:"entertainment",label:"Entertainment"},{id:"news",label:"News & Politics"},{id:"howto",label:"Howto & Style"},{id:"education",label:"Education"},{id:"science",label:"Science & Technology"},{id:"nonprofits",label:"Nonprofits & Activism"},{id:"cartoons",label:"Cartoons"},{id:"nickelodeon",label:"Nickelodeon & Kids"},{id:"football",label:"Football"},{id:"netball",label:"Netball"},{id:"basketball",label:"Basketball"},{id:"rugby",label:"Rugby"},{id:"cricket",label:"Cricket"},{id:"tennis",label:"Tennis"},{id:"athletics",label:"Athletics"},{id:"motorsports",label:"Motorsports"},{id:"trailers",label:"Trailers"},{id:"shorts",label:"Shorts"}
];
const directMedia=item=>item?.mediaUrl||item?.audioUrl||item?.playbackUrl||item?.streamUrl||item?.media_url||item?.playback_url||"";
const youtubeVideoId=item=>{
  const raw=String(item?.videoId||item?.youtubeId||item?.youtube_id||item?.id||item?.url||item?.watchUrl||"").trim();
  if(/^[A-Za-z0-9_-]{11}$/.test(raw))return raw;
  const match=raw.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|live\/|watch\\?(?:.*&)?v=))([A-Za-z0-9_-]{11})/i);
  return match?.[1]||"";
};
const isAudio=item=>String(item?.mediaType||item?.type||item?.mimeType||"").toLowerCase().startsWith("audio")||!!item?.audioUrl;
const mediaDuration=item=>{
  if(item?.durationLabel)return String(item.durationLabel);
  const raw=item?.durationSeconds??item?.duration_seconds??item?.duration??item?.contentDetails?.duration??item?.lengthSeconds??item?.videoDuration??item?.durationMs;
  if(raw==null||raw==="")return "";
  let seconds=0;
  if(typeof raw==="number")seconds=item?.durationMs===raw?raw/1000:raw;
  else if(/^P/i.test(String(raw))){const m=String(raw).match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i);if(m)seconds=Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0);}
  else if(/^\d+(?::\d{1,2}){1,2}$/.test(String(raw))){seconds=String(raw).split(":").map(Number).reduce((a,v)=>a*60+v,0);}
  else seconds=Number(raw);
  if(!Number.isFinite(seconds)||seconds<=0)return "";
  const t=Math.floor(seconds),d=Math.floor(t/86400),w=Math.floor(d/7),h=Math.floor((t%86400)/3600),m=Math.floor((t%3600)/60),s=t%60;
  if(w)return w+"w "+(d%7)+"d";if(d)return d+"d "+h+"h";if(h)return h+"h "+m+"m";if(m)return m+"m "+s+"s";return s+"s";
};
function Qheystv(){
const [category,setCategory]=useState("for-you"),[items,setItems]=useState([]),[selected,setSelected]=useState(null),[query,setQuery]=useState(""),[search,setSearch]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState(""),[nextPage,setNextPage]=useState(""),[source,setSource]=useState("youtube");
const libraryRef=useRef(null);
const moreRef=useRef(null);
const playerRef=useRef(null);
const videoRef=useRef(null);
const audioRef=useRef(null);
const activeShelf=shelves.find(s=>s.id===category)||shelves[0];
const load=useCallback(async({reset=true,term=search,tab=category,token=""}={})=>{
setLoading(true);setError("");
try{const params=new URLSearchParams({category:tab});if(term.trim())params.set("q",term.trim());if(token)params.set("pageToken",token);
const endpoint=source==="youtube"?"/api/document-ai?action=youtube&"+params.toString():"/api/document-ai?action=cloudflare-stream&"+new URLSearchParams({category:tab,...(term.trim()?{q:term.trim()}:{})}).toString();
const response=await fetch(endpoint,{headers:{Accept:"application/json"}});const data=await response.json().catch(()=>({}));
if(!response.ok)throw new Error(data.error||"QheysTV could not load its catalogue right now.");
const found=Array.isArray(data.items)?data.items:[];setItems(old=>{if(reset)return found;const seen=new Set(old.map(item=>item.id));return [...old,...found.filter(item=>item?.id&&!seen.has(item.id)&&seen.add(item.id))];});setNextPage(source==="youtube"?(data.nextPageToken||""):"");if(reset)setSelected(previous=>{if(previous&&previous._catalogSource===source&&found.some(item=>item.id===previous.id))return previous;return found.length?{...found[0],_catalogSource:source}:null;});
}catch(e){setError(e.message||"Unable to load QheysTV catalogue.");if(reset){setItems([]);setSelected(null);}}finally{setLoading(false);}
},[category,search,source]);
useEffect(()=>{load({reset:true,term:search,tab:category,token:""});},[category,search,source]);
useEffect(()=>{if(!moreRef.current||!nextPage)return;const observer=new IntersectionObserver(entries=>{if(entries[0]?.isIntersecting&&!loading)load({reset:false,term:search,tab:category,token:nextPage});},{rootMargin:"900px 0px"});observer.observe(moreRef.current);return ()=>observer.disconnect();},[nextPage,loading,load,search,category]);
useEffect(()=>{const timer=setInterval(()=>load({reset:false,term:search,tab:category,token:""}),1800000);return ()=>clearInterval(timer);},[load,search,category,source]);
const chooseShelf=id=>{setCategory(id);setSearch("");setQuery("");};

const submitSearch=e=>{e.preventDefault();const term=query.trim();const wantsShorts=/(^|\s)#?shorts?(\s|$)/i.test(term);setCategory(wantsShorts?"shorts":"for-you");setSearch(term);libraryRef.current?.scrollIntoView({behavior:"smooth",block:"start"});};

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
<nav className="qheystv-tabs" aria-label="Entertainment categories">{shelves.filter(s=>s.id!=="shorts").map(s=><button key={s.id} className={category===s.id?"active":""} onClick={()=>chooseShelf(s.id)}>{s.label}</button>)}</nav>
{selected&&<div className="qheystv-now qheystv-now-under-hero"><div><span className="qheystv-eyebrow">NOW SELECTED</span><h2>{selected.title}</h2><p>{selected.publishedAt?new Date(selected.publishedAt).toLocaleDateString():""} · QheysTV</p></div><span className="qheystv-in-app-label">{youtubeCatalogOnly?"This item has no valid playback ID":"Playing inside QheysTV"}</span></div>}
<section id="qheystv-library" ref={libraryRef} className="qheystv-library"><div className="qheystv-section-head"><div><span className="qheystv-eyebrow">DISCOVER</span><h2>{search?"Results for “"+search+"”":activeShelf.label}</h2><p>Enter your search and press the search button to retrieve matching videos. New catalogue posts refresh automatically, and Live Events checks current and scheduled broadcasts. Select a result to play an authorised source in the large-screen player. {source==="cloudflare"?"This shelf lists ready-to-stream media hosted in your Cloudflare Stream account.":"Use the player controls to adjust volume and seek backward or forward. Sound autoplay is attempted; your browser may require one tap to enable audio."}</p></div><button className="qheystv-refresh" onClick={()=>load({reset:true,term:search,tab:category,token:""})}>↻ Refresh</button></div>
{error&&<div className="qheystv-error" role="alert">{error}</div>}{loading&&!items.length&&<div className="qheystv-loading">Retrieving the latest QheysTV posts and events…</div>}{!loading&&!error&&!items.length&&<div className="qheystv-empty">No media found for this section. Try another category or search.</div>}
<div className="qheystv-grid">{items.map(item=><button className={"qheystv-card "+(selected?.id===item.id?"chosen":"")} key={item.id} onClick={()=>play(item)}><span className="qheystv-thumb"><img src={item.thumbnail} alt="" loading="lazy"/><i>{String(item.type||item.mediaType||"").toLowerCase().includes("audio")?"♫":"▶"}</i>{item.live&&<b>LIVE</b>}{item.upcoming&&<b className="qheystv-upcoming">UPCOMING</b>}{mediaDuration(item)&&<em className="qheystv-duration" aria-label={"Video duration "+mediaDuration(item)}>{mediaDuration(item)}</em>}</span><span className="qheystv-card-copy"><strong>{item.title}</strong><small>QheysTV</small></span></button>)}</div>
{loading&&items.length>0&&<div className="qheystv-loading">Loading more…</div>}{nextPage&&<div className="qheystv-more" ref={moreRef}><button disabled={loading} onClick={()=>load({reset:false,term:search,tab:category,token:nextPage})}>{loading?"Discovering more…":"Load more videos & events"}</button></div>}{!nextPage&&items.length>0&&<div className="qheystv-more"><button disabled={loading} onClick={()=>load({reset:true,term:search,tab:category,token:""})}>{loading?"Refreshing catalogue…":"Discover more videos & events"}</button></div>}</section>
<footer className="qheystv-footer"><b>QheysTV</b><span>QheysTV provides a unified catalogue and an in-app player for authorised direct video and audio sources. Playback availability depends on the media being licensed and configured for streaming.</span></footer></main>;
}
export default Qheystv;
