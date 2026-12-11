const ALLOWED_HOSTS = new Set([
  "instagram.com","www.instagram.com","m.instagram.com",
  "tiktok.com","www.tiktok.com","vm.tiktok.com",
  "facebook.com","www.facebook.com","m.facebook.com","fb.watch",
  "x.com","www.x.com","twitter.com","www.twitter.com",
  "pinterest.com","www.pinterest.com","pin.it",
  "reddit.com","www.reddit.com","old.reddit.com","redd.it","v.redd.it",
  "youtube.com","www.youtube.com","m.youtube.com","youtu.be"
]);
const isPrivateHost = host => !host || host==="localhost" || host.endsWith(".localhost") ||
  host==="::1" || /^127\./.test(host) || /^10\./.test(host) ||
  /^192\.168\./.test(host) || /^169\.254\./.test(host) ||
  /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host) || /^\[?(fc|fd|fe80):/i.test(host);
const safeUrl = value => {
  try {
    const u=new URL(value);
    if(!["http:","https:"].includes(u.protocol) || u.username || u.password || isPrivateHost(u.hostname)) return null;
    return u;
  } catch { return null; }
};
const decode = value => value.replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">");
const attr = (tag,name) => {
  const m=tag.match(new RegExp(name+"\\s*=\\s*(['\\"])(.*?)\\1","i"));
  return m?decode(m[2]):"";
};
const metadata = html => {
  const values={title:"",description:"",image:"",video:"",audio:""};
  const tags=html.match(/<meta\\b[^>]*>/gi)||[];
  for(const tag of tags){
    const key=(attr(tag,"property")||attr(tag,"name")||"").toLowerCase();
    const content=attr(tag,"content");
    if(!content) continue;
    if(["og:title","twitter:title"].includes(key)&&!values.title) values.title=content;
    if(["og:description","description","twitter:description"].includes(key)&&!values.description) values.description=content;
    if(["og:image","og:image:url","twitter:image"].includes(key)&&!values.image) values.image=content;
    if(["og:video","og:video:url","og:video:secure_url","twitter:player:stream"].includes(key)&&!values.video) values.video=content;
    if(["og:audio","og:audio:secure_url"].includes(key)&&!values.audio) values.audio=content;
  }
  const candidates=[];
  for(const value of [values.video,values.audio,values.image]){
    const u=safeUrl(value); if(u&&!candidates.includes(u.href)) candidates.push(u.href);
  }
  const scripts=html.match(/<script[^>]+type=["']application\\/ld\\+json["'][^>]*>[\\s\\S]*?<\\/script>/gi)||[];
  for(const script of scripts.slice(0,8)){
    const raw=script.replace(/^.*?>/s,"").replace(/<\\/script>$/i,"");
    try{
      const parsed=JSON.parse(raw);
      const stack=Array.isArray(parsed)?[...parsed]:[parsed];
      while(stack.length){
        const item=stack.pop(); if(!item||typeof item!=="object") continue;
        for(const key of ["contentUrl","embedUrl","thumbnailUrl"]){
          const entries=Array.isArray(item[key])?item[key]:[item[key]];
          for(const entry of entries){const u=safeUrl(typeof entry==="string"?entry:entry?.url);if(u&&!candidates.includes(u.href))candidates.push(u.href);}
        }
        for(const v of Object.values(item)) if(v&&typeof v==="object") stack.push(v);
        if(candidates.length>=8) break;
      }
    }catch{}
  }
  return {title:values.title,description:values.description,media:candidates.slice(0,8)};
};
export default async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed"});}
  const origin=req.headers.origin;
  if(origin){try{if(new URL(origin).host!==req.headers.host)return res.status(403).json({error:"Cross-origin requests are not allowed"});}catch{return res.status(403).json({error:"Invalid origin"});}}
  const input=typeof req.body==="string"?(()=>{try{return JSON.parse(req.body)}catch{return {}}})():req.body||{};
  const target=safeUrl(input.url);
  if(!target)return res.status(400).json({error:"Enter a valid public HTTP or HTTPS URL."});
  if(!ALLOWED_HOSTS.has(target.hostname.toLowerCase()))return res.status(400).json({error:"This source domain is not supported by the built-in extractor."});
  const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),8000);
  try{
    const response=await fetch(target.href,{method:"GET",redirect:"manual",signal:controller.signal,headers:{"User-Agent":"QScansMedia/1.0 (+https://www.qscans.top)","Accept":"text/html,application/xhtml+xml"}});
    if(response.status>=300&&response.status<400){
      const next=safeUrl(response.headers.get("location")?new URL(response.headers.get("location"),target).href:"");
      if(!next||!ALLOWED_HOSTS.has(next.hostname.toLowerCase()))return res.status(422).json({error:"The source redirected to an unsupported domain."});
      return res.status(422).json({error:"The source redirected. Open the canonical post URL and try again."});
    }
    if(!response.ok)return res.status(422).json({error:"The source did not provide a public page (HTTP "+response.status+")."});
    const type=(response.headers.get("content-type")||"").toLowerCase();
    if(!type.includes("text/html")&&!type.includes("application/xhtml"))return res.status(415).json({error:"The source did not return a public HTML page."});
    const size=Number(response.headers.get("content-length")||0);
    if(size>2*1024*1024)return res.status(413).json({error:"The source page is too large to inspect."});
    const reader=response.body?.getReader(); let html="",total=0;
    if(reader){while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2*1024*1024){await reader.cancel();return res.status(413).json({error:"The source page is too large to inspect."});}html+=new TextDecoder().decode(value,{stream:true});}}
    const result=metadata(html);
    if(!result.media.length)return res.status(422).json({error:"No public direct media links were exposed in this page. This platform may load media dynamically or require an authorised session; QScans will not bypass those restrictions.",title:result.title,description:result.description,media:[]});
    return res.status(200).json({...result,source:target.hostname});
  }catch(error){return res.status(504).json({error:error?.name==="AbortError"?"The source took too long to respond.":"Could not inspect this public page."});}
  finally{clearTimeout(timer);}
}