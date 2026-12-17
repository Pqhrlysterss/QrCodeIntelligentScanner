import React,{useCallback,useEffect,useState} from "react";
import "./Qheystv.css";
const shelves=[
{id:"for-you",label:"For You"},{id:"movies",label:"Movies"},{id:"shows",label:"TV Shows"},{id:"sports",label:"Live Sports"},{id:"music",label:"Music"},{id:"news",label:"News & Events"}
];
function Qheystv(){
const [category,setCategory]=useState("for-you"),[items,setItems]=useState([]),[selected,setSelected]=useState(null),[query,setQuery]=useState(""),[search,setSearch]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState(""),[nextPage,setNextPage]=useState("");
const activeShelf=shelves.find(s=>s.id===category)||shelves[0];
const load=useCallback(async({reset=true,term=search,tab=category,token=""}={})=>{
setLoading(true);setError("");
try{const params=new URLSearchParams({category:tab});if(term.trim())params.set("q",term.trim());if(token)params.set("pageToken",token);
const response=await fetch("/api/youtube?"+params.toString(),{headers:{Accept:"application/json"}});const data=await response.json().catch(()=>({}));
if(!response.ok)throw new Error(data.error||"Qheystv could not load videos right now.");
const found=Array.isArray(data.items)?data.items:[];setItems(old=>reset?found:[...old,...found]);setNextPage(data.nextPageToken||"");if(reset)setSelected(found[0]||null);
}catch(e){setError(e.message||"Unable to connect to YouTube.");if(reset){setItems([]);setSelected(null);}}finally{setLoading(false);}
},[category,search]);
useEffect(()=>{load({reset:true,term:"",tab:category,token:""});},[category]);
const chooseShelf=id=>{setCategory(id);setSearch("");setQuery("");};
const submitSearch=e=>{e.preventDefault();setCategory("for-you");setSearch(query);load({reset:true,term:query,tab:"for-you",token:""});};
const play=item=>{setSelected(item);window.scrollTo({top:0,behavior:"smooth"});};
return <main className="qheystv-page">
<header className="qheystv-header"><div className="qheystv-brand"><span className="qheystv-mark">Q</span><span><b>Qheystv</b><small>Entertainment, all in one place</small></span></div>
<form className="qheystv-search" onSubmit={submitSearch}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search movies, shows, sports, music…"/><button type="submit" aria-label="Search">⌕</button></form><span className="qheystv-powered">POWERED BY YOUTUBE</span></header>
<section className="qheystv-hero"><div><span className="qheystv-eyebrow">YOUR ENTERTAINMENT DESTINATION</span><h1>Watch what<br/><em>moves you.</em></h1><p>Discover movies, series, live sports, music, news and more from creators and channels across YouTube.</p><button onClick={()=>document.getElementById("qheystv-library")?.scrollIntoView({behavior:"smooth"})}>Explore entertainment <span>→</span></button></div><div className="qheystv-hero-art"><div className="qheystv-play-orb">▶</div><span className="qheystv-orbit q-one"/><span className="qheystv-orbit q-two"/><b>QHEYSTV</b></div></section>
<nav className="qheystv-tabs" aria-label="Entertainment categories">{shelves.map(s=><button key={s.id} className={category===s.id?"active":""} onClick={()=>chooseShelf(s.id)}>{s.label}</button>)}</nav>
{selected&&<section className="qheystv-player-wrap"><div className="qheystv-player"><iframe key={selected.id} src={"https://www.youtube-nocookie.com/embed/"+encodeURIComponent(selected.id)+"?autoplay=0&rel=0"} title={selected.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div><div className="qheystv-now"><div><span className="qheystv-eyebrow">NOW SELECTED</span><h2>{selected.title}</h2><p>{selected.channelTitle} · {selected.publishedAt?new Date(selected.publishedAt).toLocaleDateString():""}</p></div><a href={"https://www.youtube.com/watch?v="+encodeURIComponent(selected.id)} target="_blank" rel="noreferrer">Open on YouTube ↗</a></div></section>}
<section id="qheystv-library" className="qheystv-library"><div className="qheystv-section-head"><div><span className="qheystv-eyebrow">DISCOVER</span><h2>{search?"Results for “"+search+"”":activeShelf.label}</h2><p>Fresh selections from YouTube. Availability and playback are controlled by each publisher.</p></div><button className="qheystv-refresh" onClick={()=>load({reset:true,term:search,tab:category,token:""})}>↻ Refresh</button></div>
{error&&<div className="qheystv-error" role="alert">{error}</div>}{loading&&!items.length&&<div className="qheystv-loading">Loading entertainment…</div>}{!loading&&!error&&!items.length&&<div className="qheystv-empty">No videos found for this section. Try another category or search.</div>}
<div className="qheystv-grid">{items.map(item=><button className={"qheystv-card "+(selected?.id===item.id?"chosen":"")} key={item.id} onClick={()=>play(item)}><span className="qheystv-thumb"><img src={item.thumbnail} alt="" loading="lazy"/><i>▶</i>{item.live&&<b>LIVE</b>}</span><span className="qheystv-card-copy"><strong>{item.title}</strong><small>{item.channelTitle}</small></span></button>)}</div>
{loading&&items.length>0&&<div className="qheystv-loading">Loading more…</div>}{nextPage&&<div className="qheystv-more"><button disabled={loading} onClick={()=>load({reset:false,term:search,tab:category,token:nextPage})}>Load more videos</button></div>}</section>
<footer className="qheystv-footer"><b>Qheystv</b><span>Video discovery and playback are provided by YouTube. Qheystv does not host or rebroadcast third-party streams.</span></footer></main>;
}
export default Qheystv;
