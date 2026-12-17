import React,{useCallback,useEffect,useState} from "react";
import "./Qheystv.css";
const shelves=[
{id:"for-you",label:"For You"},{id:"nollywood",label:"Nollywood"},{id:"bollywood",label:"Bollywood"},{id:"series",label:"Series"},{id:"shows",label:"TV Shows"},{id:"documentaries",label:"Documentaries"},{id:"action",label:"Action Movies"},{id:"wwe",label:"WWE"},{id:"boxing",label:"Boxing"},{id:"live",label:"Live Events"},{id:"movies",label:"Film & Animation"},{id:"autos",label:"Autos & Vehicles"},{id:"music",label:"Music"},{id:"animals",label:"Pets & Animals"},{id:"sports",label:"Sports"},{id:"travel",label:"Travel & Events"},{id:"gaming",label:"Gaming"},{id:"people",label:"People & Blogs"},{id:"comedy",label:"Comedy"},{id:"entertainment",label:"Entertainment"},{id:"news",label:"News & Politics"},{id:"howto",label:"Howto & Style"},{id:"education",label:"Education"},{id:"science",label:"Science & Technology"},{id:"nonprofits",label:"Nonprofits & Activism"},{id:"trailers",label:"Trailers"}
];
function Qheystv(){
const [category,setCategory]=useState("for-you"),[items,setItems]=useState([]),[selected,setSelected]=useState(null),[query,setQuery]=useState(""),[search,setSearch]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState(""),[nextPage,setNextPage]=useState(""),[source,setSource]=useState("youtube");
const activeShelf=shelves.find(s=>s.id===category)||shelves[0];
const load=useCallback(async({reset=true,term=search,tab=category,token=""}={})=>{
setLoading(true);setError("");
try{const params=new URLSearchParams({category:tab});if(term.trim())params.set("q",term.trim());if(token)params.set("pageToken",token);
const endpoint=source==="youtube"?"/api/youtube?"+params.toString():"/api/cloudflare-stream?"+new URLSearchParams(term.trim()?{q:term.trim()}:{}).toString();
const response=await fetch(endpoint,{headers:{Accept:"application/json"}});const data=await response.json().catch(()=>({}));
if(!response.ok)throw new Error(data.error||"Qheystv could not load videos right now.");
const found=Array.isArray(data.items)?data.items:[];setItems(old=>reset?found:[...old,...found]);setNextPage(source==="youtube"?(data.nextPageToken||""):"");if(reset)setSelected(found[0]||null);
}catch(e){setError(e.message||"Unable to connect to YouTube.");if(reset){setItems([]);setSelected(null);}}finally{setLoading(false);}
},[category,search,source]);
useEffect(()=>{load({reset:true,term:search,tab:category,token:""});},[category,search,source]);
const chooseShelf=id=>{setCategory(id);setSearch("");setQuery("");};
const submitSearch=e=>{e.preventDefault();setCategory("for-you");setSearch(query.trim());};
const play=item=>{setSelected(item);window.scrollTo({top:0,behavior:"smooth"});};
return <main className="qheystv-page">
<header className="qheystv-header"><div className="qheystv-brand"><span className="qheystv-mark">Q</span><span><b>Qheystv</b><small>Entertainment, all in one place</small></span></div>
<form className="qheystv-search" onSubmit={submitSearch}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search movies, shows, sports, music…"/><button type="submit" aria-label="Search">⌕</button></form><span className="qheystv-powered">QHEYSTV STREAMING</span></header>
<section className="qheystv-hero qheystv-theater"><div className="qheystv-hero-screen" aria-label="Qheystv video viewing screen">{selected?(selected.source==="cloudflare"?<iframe key={selected.id} src={selected.playerUrl} title={selected.title} allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen/>:<iframe key={selected.id} src={"https://www.youtube-nocookie.com/embed/"+encodeURIComponent(selected.id)+"?autoplay=0&rel=0&modestbranding=1"} title={selected.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>):<div className="qheystv-screen-placeholder"><span>▶</span><b>Qheystv</b><small>Your entertainment plays here</small></div>}</div></section>
<div className="qheystv-source-switch" role="group" aria-label="Video source"><button className={source==="youtube"?"active":""} onClick={()=>setSource("youtube")}>YouTube catalogue</button><button className={source==="cloudflare"?"active":""} onClick={()=>setSource("cloudflare")}>Qheystv video library</button></div>
<nav className="qheystv-tabs" aria-label="Entertainment categories">{shelves.map(s=><button key={s.id} className={category===s.id?"active":""} onClick={()=>chooseShelf(s.id)}>{s.label}</button>)}</nav>
{selected&&<div className="qheystv-now qheystv-now-under-hero"><div><span className="qheystv-eyebrow">NOW SELECTED</span><h2>{selected.title}</h2><p>{selected.publishedAt?new Date(selected.publishedAt).toLocaleDateString():""} · Qheystv</p></div><span className="qheystv-in-app-label">Playing inside Qheystv</span></div>}
<section id="qheystv-library" className="qheystv-library"><div className="qheystv-section-head"><div><span className="qheystv-eyebrow">DISCOVER</span><h2>{search?"Results for “"+search+"”":activeShelf.label}</h2><p>Browse entertainment in a dedicated streaming experience. Select a title to watch it in the Qheystv viewing area. {source==="cloudflare"?"This shelf lists videos hosted in your Cloudflare Stream account.":"Browse the existing YouTube catalogue; playback follows the publisher’s embed permissions."}</p></div><button className="qheystv-refresh" onClick={()=>load({reset:true,term:search,tab:category,token:""})}>↻ Refresh</button></div>
{error&&<div className="qheystv-error" role="alert">{error}</div>}{loading&&!items.length&&<div className="qheystv-loading">Loading entertainment…</div>}{!loading&&!error&&!items.length&&<div className="qheystv-empty">No videos found for this section. Try another category or search.</div>}
<div className="qheystv-grid">{items.map(item=><button className={"qheystv-card "+(selected?.id===item.id?"chosen":"")} key={item.id} onClick={()=>play(item)}><span className="qheystv-thumb"><img src={item.thumbnail} alt="" loading="lazy"/><i>▶</i>{item.live&&<b>LIVE</b>}</span><span className="qheystv-card-copy"><strong>{item.title}</strong><small>{item.source==="cloudflare"?"Qheystv Library":"Qheystv"}</small></span></button>)}</div>
{loading&&items.length>0&&<div className="qheystv-loading">Loading more…</div>}{nextPage&&<div className="qheystv-more"><button disabled={loading} onClick={()=>load({reset:false,term:search,tab:category,token:nextPage})}>Load more videos</button></div>}</section>
<footer className="qheystv-footer"><b>Qheystv</b><span>Qheystv brings together the existing YouTube catalogue and your separately hosted Cloudflare Stream library. Availability and playback depend on source permissions and configuration.</span></footer></main>;
}
export default Qheystv;
