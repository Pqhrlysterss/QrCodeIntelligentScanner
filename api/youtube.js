export default async function handler(req,res){
res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=600");
if(req.method!=="GET")return res.status(405).json({error:"Method not allowed."});
const key=process.env.YOUTUBE_API_KEY;if(!key)return res.status(503).json({error:"YouTube API is not configured on the QScans production server."});
const allowed=new Set(["for-you","movies","shows","sports","music","news"]);const category=String(req.query?.category||"for-you").toLowerCase();
if(!allowed.has(category))return res.status(400).json({error:"Unknown entertainment category."});
const q=String(req.query?.q||"").trim().slice(0,100),pageToken=String(req.query?.pageToken||"").slice(0,300);
const defaults={"for-you":"popular entertainment videos",movies:"full movie official",shows:"TV series full episodes official",sports:"live sports",music:"official music videos",news:"live news events"};
const params=new URLSearchParams({key,part:"snippet",type:"video",maxResults:"18",q:q||defaults[category],regionCode:"ZM",relevanceLanguage:"en",safeSearch:"moderate",videoEmbeddable:"true",videoSyndicated:"true",order:category==="sports"||category==="news"?"viewCount":"relevance"});
if(category==="sports"||category==="news")params.set("eventType","live");if(pageToken)params.set("pageToken",pageToken);
try{const upstream=await fetch("https://www.googleapis.com/youtube/v3/search?"+params.toString(),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});const body=await upstream.json();
if(!upstream.ok)return res.status(upstream.status===403?503:502).json({error:body?.error?.message||"YouTube could not complete the video search."});
const items=(body.items||[]).filter(x=>x.id?.videoId).map(x=>({id:x.id.videoId,title:x.snippet?.title||"Untitled video",description:x.snippet?.description||"",channelTitle:x.snippet?.channelTitle||"",publishedAt:x.snippet?.publishedAt||"",live:x.snippet?.liveBroadcastContent==="live",thumbnail:x.snippet?.thumbnails?.high?.url||x.snippet?.thumbnails?.medium?.url||x.snippet?.thumbnails?.default?.url||""}));
return res.status(200).json({items,nextPageToken:body.nextPageToken||null});
}catch(error){return res.status(502).json({error:error?.name==="TimeoutError"?"YouTube search timed out. Please try again.":"Could not connect to YouTube right now."});}
}