import React,{useCallback,useEffect,useState} from "react";
import "./Qheystv.css";
const shelves=[
{id:"for-you",label:"For You"},{id:"movies",label:"Film & Animation"},{id:"autos",label:"Autos & Vehicles"},{id:"music",label:"Music"},{id:"animals",label:"Pets & Animals"},{id:"sports",label:"Sports"},{id:"travel",label:"Travel & Events"},{id:"gaming",label:"Gaming"},{id:"people",label:"People & Blogs"},{id:"comedy",label:"Comedy"},{id:"entertainment",label:"Entertainment"},{id:"news",label:"News & Politics"},{id:"howto",label:"Howto & Style"},{id:"education",label:"Education"},{id:"science",label:"Science & Technology"},{id:"nonprofits",label:"Nonprofits & Activism"},{id:"shows",label:"TV Shows"},{id:"trailers",label:"Trailers"}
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
useEffect(()=>{load({reset:true,term:search,tab:category,token:""});},[category,search]);
const chooseShelf=id=>{setCategory(id);setSearch("");setQuery("");};
const submitSearch=e=>{e.preventDefault();setCategory("for-you");setSearch(query.trim());};
const play=item=>{setSelected(item);window.scrollTo({top:0,behavior:"smooth"});};
return <main className="qheystv-page">
<header className="qheystv-header"><div className="qheystv-brand"><span className="qheystv-mark">Q</span><span><b>Qheystv</b><small>Entertainment, all in one place</small></span></div>
<form className="qheystv-search" onSubmit={submitSearch}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search movies, shows, sports, music…"/><button type="submit" aria-label="Search">⌕</button></form><span className="qheystv-powered">QHEYSTV STREAMING</span></header>
<section className="qheystv-hero"><div><span className="qheystv-eyebrow">YOUR ENTERTAINMENT DESTINATION</span><h1>Watch what<br/><em>moves you.</em></h1><p>Explore every major YouTube category—from film and animation to gaming, education, sports, music, news and more. Choose a title and watch it on the Qheystv screen.</p><button onClick={()=>document.getElementById("qheystv-library")?.scrollIntoView({behavior:"smooth"})}>Explore entertainment <span>→</span></button></div><div className="qheystv-hero-screen">{selected?<iframe key={selected.id} src={"https://www.youtube-nocookie.com/embed/"+encodeURIComponent(selected.id)+"?autoplay=0&rel=0"} title={selected.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>:<div className="qheystv-screen-placeholder"><span>▶</span><b>Your Qheystv screen</b><small>Choose a title below to start watching here</small></div>}<div className="qheystv-screen-caption"><span>QHEYSTV PLAYER</span><span>{selected?"READY TO PLAY":"YOUR ENTERTAINMENT DESTINATION"}</span></div></div></section>
<nav className="qheystv-tabs" aria-label="Entertainment categories">{shelves.map(s=><button key={s.id} className={category===s.id?"active":""} onClick={()=>chooseShelf(s.id)}>{s.label}</button>)}</nav>
{selected&&<div className="qheystv-now qheystv-now-under-hero"><div><span className="qheystv-eyebrow">NOW SELECTED</span><h2>{selected.title}</h2><p>{selected.channelTitle} · {selected.publishedAt?new Date(selected.publishedAt).toLocaleDateString():""}</p></div><span className="qheystv-in-app-label">Playing inside Qheystv</span></div>}
<section id="qheystv-library" className="qheystv-library"><div className="qheystv-section-head"><div><span className="qheystv-eyebrow">DISCOVER</span><h2>{search?"Results for “"+search+"”":activeShelf.label}</h2><p>Browse entertainment in a dedicated streaming experience. Select a title to watch it in the Qheystv player.</p></div><button className="qheystv-refresh" onClick={()=>load({reset:true,term:search,tab:category,token:""})}>↻ Refresh</button></div>
{error&&<div className="qheystv-error" role="alert">{error}</div>}{loading&&!items.length&&<div className="qheystv-loading">Loading entertainment…</div>}{!loading&&!error&&!items.length&&<div className="qheystv-empty">No videos found for this section. Try another category or search.</div>}
<div className="qheystv-grid">{items.map(item=><button className={"qheystv-card "+(selected?.id===item.id?"chosen":"")} key={item.id} onClick={()=>play(item)}><span className="qheystv-thumb"><img src={item.thumbnail} alt="" loading="lazy"/><i>▶</i>{item.live&&<b>LIVE</b>}</span><span className="qheystv-card-copy"><strong>{item.title}</strong><small>{item.channelTitle}</small></span></button>)}</div>
{loading&&items.length>0&&<div className="qheystv-loading">Loading more…</div>}{nextPage&&<div className="qheystv-more"><button disabled={loading} onClick={()=>load({reset:false,term:search,tab:category,token:nextPage})}>Load more videos</button></div>}</section>
<footer className="qheystv-footer"><b>Qheystv</b><span>Qheystv is your in-page entertainment experience. Videos play in the Qheystv player when embedding is permitted by the publisher.</span></footer></main>;
}
export default Qheystv;
