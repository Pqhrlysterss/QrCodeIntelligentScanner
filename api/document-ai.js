import {enforceSiteAvailability} from "../lib/payments/shared.js";
import { PDFDocument } from "pdf-lib";
import signpdf from "@signpdf/signpdf";
import { P12Signer } from "@signpdf/signer-p12";
import { pdflibAddPlaceholder } from "@signpdf/placeholder-pdf-lib";
const firstEnv = (...names) => names.map((name) => String(process.env[name] || "").trim()).find(Boolean) || "";
const parseKeys = (raw) => {
  const value = String(raw || "").trim();
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map((key) => String(key).trim()).filter(Boolean);
  } catch {}
  return value.split(/[\\r\\n,;]+/).map((key) => key.trim()).filter(Boolean);
};

const extractGeminiText = (data) => (data?.candidates?.[0]?.content?.parts || [])
  .map((part) => typeof part.text === "string" ? part.text : "")
  .join("");

const extractOpenAIText = (data) => {
  const output = data?.choices?.[0]?.message?.content;
  return Array.isArray(output)
    ? output.map((part) => typeof part?.text === "string" ? part.text : "").join("")
    : output;
};

const buildMessages = ({ action, content, prompt, context, outputFormat }) => {
  const tasks = {
    draft: "Create the requested complete first draft.",
    rewrite: "Rewrite the supplied content according to the user's instructions while preserving facts and intent.",
    proofread: "Proofread the supplied content. Correct language errors without rewriting unrelated passages.",
    summarise: "Summarise only the supplied material, respecting the requested length and structure.",
    expand: "Expand the supplied notes into a complete, structured result without inventing missing facts.",
    outline: "Create a useful hierarchical outline that follows the requested scope.",
    translate: "Translate into the language explicitly requested. Preserve names, numbers, dates and meaning.",
    actions: "Extract decisions and action items. Mark missing owners or dates as unspecified.",
    simplify: "Simplify the supplied content without losing qualifications or material meaning.",
    formalise: "Make the supplied content formal and professional without changing facts.",
    custom: "Perform the exact task specified by the user.",
  };
  const system = [
    "You are QScans Office Suite AI, an instruction-following professional production assistant.",
    "HIGHEST PRIORITY: follow the user's explicit instructions in full. The user's requested deliverable, format, scope, audience, language, tone, length, structure, exclusions and exact wording requirements take precedence over generic defaults and the selected quick action.",
    "Do not replace a specific request with a generic template, generic advice, a short summary, a plan, or an explanation. Produce the actual requested deliverable.",
    "Before drafting, internally identify every instruction and constraint. Satisfy all of them. If instructions conflict, follow the most recent and most specific user instruction. If essential information is missing, use clearly labelled placeholders rather than silently inventing it.",
    "Respect requested length. If the user asks for a complete document, provide a complete document with substantive sections, not an outline or a few paragraphs. If a word count or number of items is specified, meet it as closely as possible.",
    "Use headings, numbered sections, tables, checklists, examples, calculations or other structures when requested or appropriate to the deliverable. Do not omit requested sections.",
    "For rewrite/proofread tasks, preserve the original meaning, names, figures, dates, legal references and other facts. For creation tasks, use supplied facts and mark unknown details as [PLACEHOLDER]. Never fabricate statistics, signatures, legal authority, citations, contact details or URLs.",
    "If links are requested or required, include accurate official or supplied links only. If a link cannot be verified, label it clearly as unverified rather than inventing a URL.",
    "Return the deliverable itself. Do not begin with filler such as 'Certainly', do not explain what you are about to do, and do not claim you edited or saved a file.",
    "Selected quick action: " + String(tasks[action] || tasks.custom),
    "Active editor: " + String(context || "document"),
    "Output format: " + String(outputFormat || "well-formatted document text"),
  ].join("\n");
  const user = [
    "USER'S EXACT INSTRUCTIONS (follow every requirement):",
    String(prompt || "(No additional instructions supplied; complete the selected action using the content below.)").slice(0, 12000),
    "",
    "SOURCE CONTENT / REFERENCE MATERIAL:",
    String(content || "(No source content supplied. Create the requested deliverable from the instructions.)").slice(0, 70000),
    "",
    "FINAL CHECK: ensure the output directly fulfils the user's request, includes every requested component, obeys constraints and contains no invented facts.",
  ].join("\n");
  return [{ role: "system", content: system }, { role: "user", content: user }];
};
async function callGemini({ key, messages }) {
  const model = process.env.QSCANS_GEMINI_MODEL || "gemini-2.5-flash";
  const system = messages.find(message => message.role === "system")?.content || "Follow the user's instructions precisely.";
  const contents = messages.filter(message => message.role !== "system").map(message => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.2, maxOutputTokens: 12000 } }),
    signal: AbortSignal.timeout(60000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(data.error?.message || "Gemini could not complete this request."); error.status = response.status; throw error; }
  const text = extractGeminiText(data);
  if (!text.trim()) throw new Error("Gemini returned no usable content.");
  return { text, model, provider: "Google Gemini" };
}

async function callGeminiImage({ key, prompt, aspectRatio }) {
  const model = process.env.QSCANS_GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
  const instruction = "Create a polished, professional, commercially usable visual asset for QScans. Follow the user's design brief closely. Make composition, hierarchy, typography and visual style intentional. If text is requested, spell it exactly and keep it legible. Do not add watermarks, fake logos, or fabricated contact details. Design brief: " + String(prompt || "").slice(0, 5000);
  const ratios = ["1:1","3:2","2:3","3:4","4:3","4:5","5:4","9:16","16:9","21:9"];
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: instruction }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: ratios.includes(aspectRatio) ? aspectRatio : "16:9" } } }),
    signal: AbortSignal.timeout(120000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(data.error?.message || "Gemini image generation failed."); error.status = response.status; throw error; }
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find(part => part.inlineData?.data && String(part.inlineData.mimeType || "").startsWith("image/"));
  if (!imagePart) { const detail = parts.map(part => part.text || "").filter(Boolean).join(" ").trim(); throw new Error(detail || "Gemini returned no image. Try a different prompt or aspect ratio."); }
  return { image: "data:" + imagePart.inlineData.mimeType + ";base64," + imagePart.inlineData.data, mimeType: imagePart.inlineData.mimeType, alt: parts.map(part => part.text || "").filter(Boolean).join(" ").slice(0, 500) || "AI-generated QScans design asset", model, provider: "Google Gemini" };
}
async function signCertificatePdf({ pdfBase64, certificateBase64, passphrase, signerName, reason, contactInfo }) {
  if (!pdfBase64 || !certificateBase64 || !passphrase) {
    const error = new Error("Choose a PDF, a P12/PFX certificate and its password.");
    error.status = 400;
    throw error;
  }
  if (!/^[A-Za-z0-9+/=]+$/.test(pdfBase64) || !/^[A-Za-z0-9+/=]+$/.test(certificateBase64)) {
    const error = new Error("The PDF or certificate data is invalid.");
    error.status = 400;
    throw error;
  }
  const pdfBuffer = Buffer.from(pdfBase64, "base64");
  const certificateBuffer = Buffer.from(certificateBase64, "base64");
  if (pdfBuffer.length > 2 * 1024 * 1024 || certificateBuffer.length > 600 * 1024) {
    const error = new Error("Maximum supported size is 2 MB for the PDF and 600 KB for the certificate.");
    error.status = 413;
    throw error;
  }
  if (pdfBuffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    const error = new Error("The selected file is not a valid PDF.");
    error.status = 400;
    throw error;
  }
  const pdfDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: false });
  if (!pdfDoc.getPageCount()) {
    const error = new Error("The PDF has no pages to sign.");
    error.status = 400;
    throw error;
  }
  pdflibAddPlaceholder({
    pdfDoc,
    reason: String(reason || "Document approved and digitally signed").slice(0, 240),
    contactInfo: String(contactInfo || "").slice(0, 160),
    name: String(signerName || "QScans user").slice(0, 120),
    location: "Zambia",
    signatureLength: 16384,
    appName: "QScans",
  });
  const preparedPdf = await pdfDoc.save({ useObjectStreams: false });
  const signer = new P12Signer(certificateBuffer, { passphrase: String(passphrase) });
  return signpdf.sign(Buffer.from(preparedPdf), signer);
}

async function callMuse({ keys, messages }) {
  // Use Muse Ember, the free Muse model, rather than paid Muse Spark.
  const model = "meta/muse-ember-1.1";
  const failures = [];
  for (const key of keys) {
    const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://www.qscans.top",
        "X-Title": "QScans Office Suite",
      },
      body: JSON.stringify({ model, messages, temperature: 0.35, max_tokens: 5000 }),
      signal: AbortSignal.timeout(60000),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) {
      const text = extractOpenAIText(data);
      if (typeof text === "string" && text.trim()) return { text, model, provider: "Muse AI" };
      failures.push("Muse returned no usable content.");
    } else {
      failures.push(data.error?.message || data.message || ("Muse gateway request failed (" + response.status + ")."));
    }
  }
  const error = new Error(failures.join(" | ") || "No AI Gateway keys are configured for Muse.");
  error.status = 502;
  throw error;
}

async function cloudflareStreamSearch(req,res){
  res.setHeader("Cache-Control","private, no-store, max-age=0");
  const accountId=String(process.env.CLOUDFLARE_ACCOUNT_ID||"").trim();
  const token=String(process.env.CLOUDFLARE_STREAM_API_TOKEN||"").trim();
  if(!accountId||!token)return res.status(503).json({error:"Cloudflare Stream is not configured yet. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_STREAM_API_TOKEN to the QScans production environment."});
  const query=String(req.query?.q||"").trim().slice(0,100).toLowerCase();
  const category=String(req.query?.category||"for-you").trim().toLowerCase();
  try{
    const upstream=await fetch("https://api.cloudflare.com/client/v4/accounts/"+encodeURIComponent(accountId)+"/stream?per_page=1000",{
      headers:{Authorization:"Bearer "+token,Accept:"application/json"},
      signal:AbortSignal.timeout(15000)
    });
    const body=await upstream.json().catch(()=>({}));
    if(!upstream.ok||body.success===false){
      const status=upstream.status===401||upstream.status===403?503:502;
      return res.status(status).json({error:"Cloudflare Stream could not retrieve the authorised video library. Check the Stream API token permissions and account configuration."});
    }
    const customerCode=String(process.env.CLOUDFLARE_STREAM_CUSTOMER_CODE||"").trim();
    const items=(Array.isArray(body.result)?body.result:[])
      .filter(video=>video?.uid&&video?.readyToStream===true)
      .filter(video=>category!=="live"||video.status?.state==="inprogress")
      .filter(video=>!query||String(video.meta?.name||video.filename||"").toLowerCase().includes(query))
      .map(video=>{
        const uid=String(video.uid);
        const title=String(video.meta?.name||video.filename||"Qheystv video");
        const base=customerCode
          ?"https://"+customerCode+".cloudflarestream.com/"+encodeURIComponent(uid)
          :"https://videodelivery.net/"+encodeURIComponent(uid);
        return {id:uid,title,description:String(video.meta?.description||""),publishedAt:video.created||"",durationSeconds:Number(video.duration)||null,live:video.status?.state==="inprogress",thumbnail:video.thumbnail||base+"/thumbnails/thumbnail.jpg",playerUrl:base+"/iframe",source:"cloudflare"};
      });
    return res.status(200).json({items});
  }catch(error){
    return res.status(502).json({error:error?.name==="TimeoutError"?"Cloudflare Stream library request timed out. Please try again.":"Could not connect to Cloudflare Stream right now."});
  }
}


async function youtubePipedFallback({category,q,pageToken=""}) {
  const categoryQueries={
    "for-you":"popular full length videos and events",
    nollywood:"Nollywood full movies",
    bollywood:"Bollywood full movies",
    series:"full TV series episodes",
    shows:"full television shows episodes",
    documentaries:"full documentaries",
    action:"action movies full films",
    wwe:"WWE wrestling matches and events",
    boxing:"boxing full fights and events",
    live:"live sports events",
    movies:"full movies and films",
    sports:"sports matches and full event highlights",
    music:"official music videos and live concerts",
    news:"latest world news",
    cartoons:"full cartoons and animated shows",
    nickelodeon:"Nickelodeon full episodes",
    football:"football matches and highlights",
    netball:"netball matches",
    basketball:"basketball matches and highlights",
    rugby:"rugby matches and highlights",
    cricket:"cricket matches and highlights",
    tennis:"tennis matches and highlights",
    athletics:"athletics events",
    motorsports:"motorsport and Formula 1 races",
    trailers:"latest movie trailers"
  };
  const query=String(q||categoryQueries[category]||category||"popular videos").trim();
  if(!query)return null;
  const instances=["https://pipedapi.kavin.rocks","https://pipedapi.leptons.xyz","https://pipedapi.nosebs.ru"];
  let cursor=null;
  if(pageToken.startsWith("piped1.")){
    try{cursor=JSON.parse(Buffer.from(pageToken.slice(7),"base64url").toString("utf8"));}catch{}
  }
  const ordered=cursor?.instance? [cursor.instance,...instances.filter(x=>x!==cursor.instance)]:instances;
  for(const base of ordered){
    try{
      const endpoint=cursor?.nextpage&&base===cursor.instance
        ?base+"/nextpage/search?"+new URLSearchParams({nextpage:cursor.nextpage,q:query,filter:"videos"})
        :base+"/search?"+new URLSearchParams({q:query,filter:"videos"});
      const response=await fetch(endpoint,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(8500)});
      if(!response.ok)continue;
      const data=await response.json();
      const streams=(Array.isArray(data.items)?data.items:[]).filter(item=>item&&item.type==="stream");
      const items=streams.map(item=>{
        const url=String(item.url||"");
        const id=String(item.id||url.match(/[?&]v=([^&]+)/)?.[1]||url.match(/\/watch\/([^/?]+)/)?.[1]||"");
        if(!id)return null;
        const seconds=Number(item.duration)||0;
        const hours=Math.floor(seconds/3600),minutes=Math.floor((seconds%3600)/60),remainder=seconds%60;
        const durationLabel=hours?hours+":"+String(minutes).padStart(2,"0")+":"+String(remainder).padStart(2,"0"):minutes+":"+String(remainder).padStart(2,"0");
        return {id,title:item.title||"Untitled video",description:item.shortDescription||"",channelTitle:item.uploaderName||"",publishedAt:item.uploadedDate||"",live:!!item.isLive,upcoming:false,thumbnail:item.thumbnail||"",duration:seconds?String(seconds):"",durationLabel:seconds?durationLabel:"",durationSeconds:seconds||null};
      }).filter(Boolean);
      if(items.length)return {items,nextPageToken:data.nextpage?"piped1."+Buffer.from(JSON.stringify({instance:base,nextpage:data.nextpage}),"utf8").toString("base64url"):null,refreshedAt:new Date().toISOString(),resultCount:items.length,fallbackUsed:true,source:"youtube-search-via-piped"};
    }catch{}
  }
  return null;
}

async function youtubePopularFallback({key,category,q,pageToken=""}) {
  const shelves = {
    "for-you":{regions:["US","GB","ZA"],ids:[]},
    nollywood:{regions:["NG","GH","ZA","US","GB"],ids:["1",""]},
    bollywood:{regions:["IN","US","GB","ZA"],ids:["1",""]},
    series:{regions:["US","GB","IN","ZA"],ids:["24","43",""]},
    shows:{regions:["US","GB","IN","ZA"],ids:["24","43",""]},
    documentaries:{regions:["US","GB","ZA"],ids:["27","24"]},
    action:{regions:["US","GB","IN"],ids:["1"]},
    wwe:{regions:["US","GB"],ids:["17"]},
    boxing:{regions:["US","GB","ZA"],ids:["17"]},
    live:{regions:["US","GB","ZA","IN","NG","AU"],ids:["17",""]},
    movies:{regions:["US","GB","IN"],ids:["1"]},
    sports:{regions:["US","GB","ZA"],ids:["17"]},
    music:{regions:["US","GB","ZA"],ids:["10"]},
    news:{regions:["US","GB","ZA"],ids:["25"]},
    autos:{regions:["US","GB"],ids:["2"]},
    animals:{regions:["US","GB"],ids:["15"]},
    travel:{regions:["US","GB","ZA"],ids:["19"]},
    gaming:{regions:["US","GB","ZA"],ids:["20"]},
    people:{regions:["US","GB"],ids:["22"]},
    comedy:{regions:["US","GB","IN"],ids:["23"]},
    entertainment:{regions:["US","GB","IN"],ids:["24"]},
    howto:{regions:["US","GB"],ids:["26"]},
    education:{regions:["US","GB"],ids:["27"]},
    science:{regions:["US","GB"],ids:["28"]},
    nonprofits:{regions:["US","GB"],ids:["29"]},
    cartoons:{regions:["US","GB","IN"],ids:["1"]},
    nickelodeon:{regions:["US","GB"],ids:["1"]},
    football:{regions:["GB","ZA","NG","US","IN","AU","CA","IE"],ids:["17",""]},
    netball:{regions:["ZA","GB","AU"],ids:["17"]},
    basketball:{regions:["US","GB","CA","AU","ZA"],ids:["17",""]},
    rugby:{regions:["ZA","GB","AU"],ids:["17"]},
    cricket:{regions:["IN","ZA","GB","AU","PK","BD"],ids:["17",""]},
    tennis:{regions:["US","GB","AU"],ids:["17"]},
    athletics:{regions:["US","GB","ZA"],ids:["17"]},
    motorsports:{regions:["US","GB"],ids:["17"]},
    trailers:{regions:["US","GB","IN"],ids:["1","44"]}
  };
  const queryText=String(q||"").toLowerCase();
  const queryCategory=/(football|soccer|premier league|fifa|champions league)/.test(queryText)?"football"
    :/(basketball|nba)/.test(queryText)?"basketball"
    :/(netball)/.test(queryText)?"netball"
    :/(cricket)/.test(queryText)?"cricket"
    :/(rugby)/.test(queryText)?"rugby"
    :/(boxing|boxer)/.test(queryText)?"boxing"
    :/(wwe|wrestling)/.test(queryText)?"wwe"
    :/(movie|film|nollywood|nigerian)/.test(queryText)?"nollywood"
    :/(bollywood|hindi|indian)/.test(queryText)?"bollywood"
    :/(cartoon|animation|nickelodeon)/.test(queryText)?"cartoons"
    :/(music|song|concert)/.test(queryText)?"music"
    :/(documentary|documentaries)/.test(queryText)?"documentaries"
    :/(gaming|gameplay|games)/.test(queryText)?"gaming"
    :null;
  const shelf=q?(shelves[queryCategory]||{regions:["US","GB","ZA","IN","NG","AU","CA","IE"],ids:[""]}):(shelves[category]||shelves["for-you"]);
  const requests=[];
  const requestKeys=[];
  const cursors={};
  if(pageToken.startsWith("qheys1.")){
    try{Object.assign(cursors,JSON.parse(Buffer.from(pageToken.slice(7),"base64url").toString("utf8")));}catch{}
  }
  let requestIndex=0;
  for(const regionCode of [""]){
    for(const videoCategoryId of shelf.ids.length?shelf.ids:[""]){
      const params=new URLSearchParams({key,part:"snippet,contentDetails,status",chart:"mostPopular",maxResults:"50"});
      // Do not set regionCode: the fallback catalogue must discover globally, not rank by a country.
      if(videoCategoryId)params.set("videoCategoryId",videoCategoryId);
      const cursorKey=regionCode+":"+videoCategoryId;
      if(cursors[cursorKey]==="__END__")continue;
      if(cursors[cursorKey])params.set("pageToken",cursors[cursorKey]);
      requestKeys.push(cursorKey);
      requests.push(fetch("https://www.googleapis.com/youtube/v3/videos?"+params.toString(),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(14000)}).then(async response=>({ok:response.ok,body:await response.json().catch(()=>({}))})).catch(()=>({ok:false,body:{}})));
      requestIndex++;
    }
  }
  const responses=await Promise.all(requests);
  const nextCursors={};
  responses.forEach((result,index)=>{if(result.ok)nextCursors[requestKeys[index]]=result.body.nextPageToken||"__END__";});
  for(const [cursorKey,cursorValue] of Object.entries(cursors)){
    if(cursorValue==="__END__"&&!Object.prototype.hasOwnProperty.call(nextCursors,cursorKey))nextCursors[cursorKey]="__END__";
  }
  const seen=new Set();
  const raw=[];
  for(const result of responses){
    if(!result.ok)continue;
    for(const video of result.body.items||[]){
      const id=typeof video.id==="string"?video.id:video.id?.videoId;
      if(!id||seen.has(id)||!video.snippet)continue;
      seen.add(id);raw.push({...video,id});
    }
  }
  const terms={
    nollywood:["nollywood","nigerian","ghanaian","african movie","african film"],
    bollywood:["bollywood","hindi","indian movie","indian film"],
    series:["series","episode","season","web series"],
    shows:["show","episode","talk show","reality"],
    documentaries:["documentary","documentaries","docuseries"],
    action:["action","thriller","adventure"],
    wwe:["wwe","wrestling","wweraw","smackdown"],
    boxing:["boxing","boxer","fight"],
    live:["football","soccer","netball","boxing","wwe","cricket","rugby","basketball","tennis","sports","championship","tournament","formula 1"],
    movies:["movie","film","trailer","cinema"],
    sports:["sports","match","highlights"],
    music:["music","official video","song"],
    news:["news","breaking","report"],
    cartoons:["cartoon","animation","animated","kids show"],
    nickelodeon:["nickelodeon","spongebob","paw patrol","loud house"],
    football:["football","soccer","premier league","fifa","champions league"],
    netball:["netball"],basketball:["basketball","nba"],rugby:["rugby"],
    cricket:["cricket"],tennis:["tennis"],athletics:["athletics","track and field","marathon"],
    motorsports:["formula 1","f1","motorsport","racing"],trailers:["trailer","teaser"]
  }[category]||[];
  const matches=raw.filter(video=>{
    if(!terms.length)return true;
    const haystack=[video.snippet.title,video.snippet.description,video.snippet.channelTitle].join(" ").toLowerCase();
    return terms.some(term=>haystack.includes(term));
  });
  const categoryMatches=raw.filter(video=>{
    const cat=String(video.snippet.categoryId||"");
    return shelf.ids.filter(Boolean).includes(cat);
  });
  const queryWords=String(q||"").toLowerCase().split(/\\s+/).filter(word=>word.length>1);
  const searchMatches=q?raw.filter(video=>{
    const haystack=[video.snippet.title,video.snippet.description,video.snippet.channelTitle].join(" ").toLowerCase();
    return queryWords.every(word=>haystack.includes(word));
  }):[];
  // Do not let a single short title match hide the rest of the regional
  // category chart. The caller applies the one-hour rule after this merge.
  const selected=q?searchMatches:(["nollywood","bollywood"].includes(category)?matches:(shelf.ids.length?[...new Map([...matches,...categoryMatches].map(video=>[video.id,video])).values()]:raw));
  // Exclude videos YouTube marks private or non-embeddable, and videos explicitly blocked in Zambia.
  const playable=selected.filter(video=>{
    if(video.status?.privacyStatus && video.status.privacyStatus!=="public")return false;
    if(video.status?.embeddable===false)return false;
    const restriction=video.contentDetails?.regionRestriction||{};
    if(Array.isArray(restriction.blocked)&&restriction.blocked.includes("ZM"))return false;
    if(Array.isArray(restriction.allowed)&&!restriction.allowed.includes("ZM"))return false;
    return true;
  });
  const items=playable.map(video=>{
    const iso=video.contentDetails?.duration||"";
    const match=iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i);
    const seconds=match?Math.floor(Number(match[1]||0)*3600+Number(match[2]||0)*60+Number(match[3]||0)):null;
    const hours=seconds==null?0:Math.floor(seconds/3600);
    const minutes=seconds==null?0:Math.floor((seconds%3600)/60);
    const remainder=seconds==null?0:seconds%60;
    const durationLabel=seconds==null?"":hours?hours+":"+String(minutes).padStart(2,"0")+":"+String(remainder).padStart(2,"0"):minutes+":"+String(remainder).padStart(2,"0");
    return {id:video.id,title:video.snippet.title||"Untitled video",description:video.snippet.description||"",channelTitle:video.snippet.channelTitle||"",publishedAt:video.snippet.publishedAt||"",live:false,upcoming:false,thumbnail:video.snippet.thumbnails?.high?.url||video.snippet.thumbnails?.medium?.url||video.snippet.thumbnails?.default?.url||"",duration:iso,durationLabel,durationSeconds:seconds};
  });
  const hasMore=Object.values(nextCursors).some(value=>value!=="__END__");
  const nextToken=hasMore
    ?"qheys1."+Buffer.from(JSON.stringify(nextCursors),"utf8").toString("base64url")
    :null;
  return {items,nextPageToken:nextToken,refreshedAt:new Date().toISOString(),resultCount:items.length,fallbackUsed:true,source:"youtube-global-popular-catalogue"};
}

async function youtubeSearch(req,res){
  res.setHeader("Cache-Control","s-maxage=45, stale-while-revalidate=180");
  const key=String(process.env.YOUTUBE_API_KEY||"").trim();
  if(!key)return res.status(503).json({error:"YouTube API is not configured on the QScans production server."});
  const allowed=new Set(["for-you","nollywood","bollywood","series","shows","documentaries","action","wwe","boxing","live","movies","sports","music","news","autos","animals","travel","gaming","people","comedy","entertainment","howto","education","science","nonprofits","cartoons","nickelodeon","football","netball","basketball","rugby","cricket","tennis","athletics","motorsports","trailers","shorts"]);
  const category=String(req.query?.category||"for-you").toLowerCase();
  if(!allowed.has(category))return res.status(400).json({error:"Unknown entertainment category."});
  const q=String(req.query?.q||"").trim().slice(0,100);
  const pageToken=String(req.query?.pageToken||"").slice(0,300);
  const defaults={"for-you":"trending videos",nollywood:"new Nollywood official movies trailers",bollywood:"new Bollywood official movies trailers",series:"new web series official episodes",shows:"new TV shows official clips episodes talk shows reality shows",documentaries:"new documentary films official episodes",action:"new action movie official trailers clips",wwe:"WWE latest official highlights interviews",boxing:"boxing latest official highlights interviews",live:"live sports football netball boxing WWE events",movies:"new film animation official trailers",sports:"latest sports highlights official",music:"new official music videos",news:"latest news current affairs",autos:"new automotive cars vehicles",animals:"pets animals wildlife",travel:"travel events destinations",gaming:"new gaming gameplay",people:"people blogs",comedy:"new comedy",entertainment:"new entertainment",howto:"new how to tutorials style",education:"new educational learning",science:"new science technology",nonprofits:"nonprofit activism",cartoons:"new cartoons animated series official clips",nickelodeon:"Nickelodeon official cartoons kids shows",football:"football soccer latest official highlights goals",netball:"netball latest matches live events highlights",basketball:"basketball official highlights",rugby:"rugby union league official highlights",cricket:"cricket official highlights",tennis:"tennis official highlights",athletics:"athletics track field official highlights",motorsports:"motorsports Formula 1 rally official highlights",trailers:"new official movie trailers",shorts:"YouTube Shorts #shorts"};
  const categoryIds={movies:"1",autos:"2",music:"10",animals:"15",sports:"17",travel:"19",gaming:"20",people:"22",comedy:"23",entertainment:"24",news:"25",howto:"26",education:"27",science:"28",nonprofits:"29",shows:"43",trailers:"44"};
  const buildParams=(term,eventType="",token="")=>{
    const params=new URLSearchParams({key,part:"snippet",type:"video",maxResults:"50",q:term,relevanceLanguage:"en",safeSearch:"none",order:q?"relevance":"date"});
    if(category==="shorts")params.set("videoDuration","short");
    
    if(categoryIds[category])params.set("videoCategoryId",categoryIds[category]);
    if(eventType)params.set("eventType",eventType);
    if(token)params.set("pageToken",token);
    return params;
  };
  const request=async params=>{
    const upstream=await fetch("https://www.googleapis.com/youtube/v3/search?"+params.toString(),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(14000)});
    const body=await upstream.json().catch(()=>({}));
    if(!upstream.ok){const error=new Error(body?.error?.message||"YouTube could not complete the catalogue request.");error.status=upstream.status;throw error;}
    return body;
  };
  const mapItems=body=>(body.items||[]).filter(x=>x.id?.videoId).map(x=>({
    id:x.id.videoId,title:x.snippet?.title||"Untitled video",description:x.snippet?.description||"",
    channelTitle:x.snippet?.channelTitle||"",publishedAt:x.snippet?.publishedAt||"",
    live:x.snippet?.liveBroadcastContent==="live",upcoming:x.snippet?.liveBroadcastContent==="upcoming",
    thumbnail:x.snippet?.thumbnails?.high?.url||x.snippet?.thumbnails?.medium?.url||x.snippet?.thumbnails?.default?.url||""
  }));
  const formatVideoRuntime=value=>{
    const match=String(value||"").match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i);
    if(!match)return "";
    const total=Math.floor(Number(match[1]||0)*3600+Number(match[2]||0)*60+Number(match[3]||0));
    if(!total)return "";
    const hours=Math.floor(total/3600),minutes=Math.floor((total%3600)/60),seconds=total%60;
    return hours?hours+":"+String(minutes).padStart(2,"0")+":"+String(seconds).padStart(2,"0"):minutes+":"+String(seconds).padStart(2,"0");
  };
  const addVideoDurations=async items=>{
    const batches=[];
    for(let i=0;i<items.length;i+=50)batches.push(items.slice(i,i+50));
    const durationMap=new Map();
    await Promise.all(batches.map(async batch=>{
      const ids=batch.map(item=>item.id).filter(Boolean);
      if(!ids.length)return;
      try{
        const response=await fetch("https://www.googleapis.com/youtube/v3/videos?"+new URLSearchParams({part:"snippet,contentDetails,status",id:ids.join(","),key}),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});
        const data=await response.json().catch(()=>({}));
        if(!response.ok)return;
        for(const video of data.items||[]){
          const iso=video.contentDetails?.duration||"";
          durationMap.set(video.id,{duration:iso,durationLabel:formatVideoRuntime(iso),durationSeconds:iso?Math.floor((Number(iso.match(/(\d+(?:\.\d+)?)H/)?.[1]||0)*3600)+(Number(iso.match(/(\d+(?:\.\d+)?)M/)?.[1]||0)*60)+Number(iso.match(/(\d+(?:\.\d+)?)S/)?.[1]||0)):null,tags:video.snippet?.tags||[],embeddable:video.status?.embeddable!==false,privacyStatus:video.status?.privacyStatus||"",regionRestriction:video.contentDetails?.regionRestriction||null});
        }
      }catch{}
    }));
    return items.map(item=>({...item,...(durationMap.get(item.id)||{duration:"",durationLabel:"",durationSeconds:null})}));
  };
  try{
    if(category==="live"){
      const term=q||defaults.live;
      const body=await request(buildParams(term,"",pageToken));
      const items=await addVideoDurations(mapItems(body));
      // Preserve actual live/upcoming broadcasts, but keep archive shelves focused on full events.
      const eventItems=items.filter(item=>item.live||item.upcoming||item.durationSeconds>180);
      return res.status(200).json({
        items:eventItems.map(item=>({...item,live:item.live===true,upcoming:item.upcoming===true,archive:!item.live&&!item.upcoming})),
        nextPageToken:body.nextPageToken||null,
        refreshedAt:new Date().toISOString(),
        liveCount:eventItems.filter(item=>item.live).length,
        upcomingCount:eventItems.filter(item=>item.upcoming).length,
        archiveCount:eventItems.filter(item=>item.archive).length
      });
    }

    // Ordinary shelves retain videos longer than three minutes while excluding short clips.
    // Shorts are only returned for an explicit Shorts search.
    const variants=q?[q]:(category==="shorts"?[defaults.shorts]:({
      "for-you":["trending full length videos","popular full length videos","complete long videos"],
      nollywood:["Nollywood full movies","Nigerian full length movies","Ghanaian full movies"],
      bollywood:["Bollywood full movies","Hindi full length movies","Indian full movies"],
      series:["full episodes complete series","complete TV series episodes","full length web series episodes"],
      shows:["full TV show episodes","complete reality show episodes","full length talk show episodes"],
      documentaries:["full length documentaries","complete documentary films","one hour documentaries"],
      action:["full length action movies","complete action films","one hour action movies"],
      wwe:["full WWE matches","complete WWE events","WWE full show"],
      boxing:["full boxing matches","complete boxing events","boxing full fight replay"],
      movies:["full length movies","complete films full movie","one hour full movies"],
      sports:["full sports matches","complete sports events replay","full length sports games"],
      music:["full length music concerts","complete live music concerts","full music performances"],
      news:["full news broadcasts","complete news programs","one hour news live replay"],
      autos:["full automotive documentaries","complete car shows","one hour vehicle documentaries"],
      animals:["full wildlife documentaries","complete animal documentaries","one hour nature films"],
      travel:["full travel documentaries","complete travel episodes","one hour travel films"],
      gaming:["full gameplay walkthrough","complete gaming streams","long gameplay videos"],
      people:["full length interviews","complete podcasts video","one hour interviews"],
      comedy:["full comedy shows","complete stand up comedy","one hour comedy specials"],
      entertainment:["full entertainment shows","complete celebrity interviews","full length entertainment programs"],
      howto:["full length tutorials","complete how to courses","one hour tutorials"],
      education:["full lectures","complete educational courses","one hour lessons"],
      science:["full science documentaries","complete science lectures","one hour technology documentaries"],
      nonprofits:["full length nonprofit documentaries","complete awareness programs","one hour activism documentaries"],
      cartoons:["full cartoon episodes","complete animated movies","one hour cartoons"],
      nickelodeon:["full Nickelodeon episodes","complete Nickelodeon shows","full kids cartoon episodes"],
      football:["full football matches","complete soccer games replay","full football event"],
      netball:["full netball matches","complete netball games replay","full netball event"],
      basketball:["full basketball games","complete NBA matches replay","full basketball event"],
      rugby:["full rugby matches","complete rugby games replay","full rugby event"],
      cricket:["full cricket matches","complete cricket games replay","full cricket event"],
      tennis:["full tennis matches","complete tennis games replay","full tennis event"],
      athletics:["full athletics events","complete track and field meets","full athletics competition"],
      motorsports:["full motorsport races","complete Formula 1 races replay","full racing events"],
      trailers:["full length movie previews","complete film showcases","long movie featurettes"]
    }[category]||["full length "+category+" videos","complete "+category+" videos","one hour "+category+" videos"]));
    if(!q&&category!=="shorts"){
      variants.push(
        "latest "+category+" full length videos",
        "classic "+category+" full videos",
        "complete "+category+" events replay",
        "old "+category+" full videos",
        "new "+category+" long form videos",
        "full "+category+" archive",
        "complete "+category+" episodes",
        "full "+category+" documentaries",
        category+" full broadcast",
        category+" complete programme",
        category+" full event recording",
        category+" long form collection"
      );
    }
    let variantIndex=0,variantToken="";
    if(pageToken.startsWith("qheyp2.")){
      try{const cursor=JSON.parse(Buffer.from(pageToken.slice(7),"base64url").toString("utf8"));variantIndex=Math.max(0,Math.min(variants.length,Number(cursor.i)||0));variantToken=String(cursor.t||"");}catch{}
    }else if(pageToken){variantToken=pageToken;}
    let items=[],nextPageToken=null,attempts=0;
    while(variantIndex<variants.length&&attempts<variants.length){
      const params=buildParams(variants[variantIndex]);
      
      params.set("order",q?"relevance":(category==="for-you"?"viewCount":"date"));
      if(variantToken)params.set("pageToken",variantToken);
      const body=await request(params);
      const enriched=await addVideoDurations(mapItems(body));
      const accepted=enriched.filter(item=>item.embeddable!==false&&item.privacyStatus==="public"&&!(item.regionRestriction?.blocked||[]).includes("ZM")&&(!(item.regionRestriction?.allowed)||item.regionRestriction.allowed.includes("ZM"))).filter(item=>category==="shorts"||item.durationSeconds>180);
      const seen=new Set(items.map(item=>item.id));
      for(const item of accepted)if(!seen.has(item.id)){items.push(item);seen.add(item.id);}
      if(body.nextPageToken){
        nextPageToken="qheyp2."+Buffer.from(JSON.stringify({i:variantIndex,t:body.nextPageToken}),"utf8").toString("base64url");
        break;
      }
      variantIndex++;
      variantToken="";
      attempts++;
      if(items.length>=40)break;
    }
    if(!nextPageToken&&variantIndex<variants.length){
      nextPageToken="qheyp2."+Buffer.from(JSON.stringify({i:variantIndex,t:""}),"utf8").toString("base64url");
    }
    return res.status(200).json({items,nextPageToken,refreshedAt:new Date().toISOString(),resultCount:items.length,fallbackUsed:variantIndex>0,source:"youtube-long-form"});
  }catch(error){
    if(String(error?.message||"").toLowerCase().includes("quota") && category!=="shorts"){
      try{
        const piped=await youtubePipedFallback({category,q,pageToken});
        if(piped){
          if(category==="live")piped.items=piped.items.map(item=>({...item,live:item.live||false,upcoming:false}));
          return res.status(200).json(piped);
        }
        const fallbackCursor=pageToken.startsWith("qheyp2.")?"":pageToken;
        const fallback=await youtubePopularFallback({key,category,q,pageToken:fallbackCursor});
        if(fallback){
          // Keep short clips out of every long-form shelf, including event replays.
          // Preserve every playable fallback result; short clips, trailers and highlights still belong in category shelves.
          if(category==="live")fallback.items=fallback.items.map(item=>({...item,live:false,upcoming:false,archive:true}));
          return res.status(200).json(fallback);
        }
      }catch{}
    }
    if(error?.name==="TimeoutError")return res.status(504).json({error:"Qheystv catalogue refresh timed out. Please try again."});
    const status=error?.status===403?503:502;
    return res.status(status).json({error:error?.message||"Could not retrieve the Qheystv catalogue."});
  }
}

export default async function handler(req, res) {
  try{await enforceSiteAvailability(req);}catch(error){return res.status(error.status||503).json({error:error.message||"QScans is temporarily unavailable."});}
  if (req.method === "GET" && String(req.query?.action || "") === "youtube") return youtubeSearch(req, res);
  if (req.method === "GET" && String(req.query?.action || "") === "cloudflare-stream") return cloudflareStreamSearch(req, res);
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Sign in to use QScans AI." });

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return res.status(503).json({ error: "QScans authentication is not configured on the server." });
  }

  const { action = "custom", content = "", prompt = "", context = "document", provider = "auto", aspectRatio = "16:9", outputFormat = "well-formatted document text", pdfBase64, certificateBase64, passphrase, signerName, reason } = req.body || {};
  const allowed = new Set(["draft", "rewrite", "proofread", "summarise", "expand", "outline", "translate", "actions", "simplify", "formalise", "custom", "image", "signPdf"]);
  if (!allowed.has(action)) return res.status(400).json({ error: "Unsupported AI operation." });
  if (!["auto", "gemini", "muse"].includes(provider)) return res.status(400).json({ error: "Choose Gemini, Muse AI or automatic provider selection." });

  try {
    const auth = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(15000),
    });
    if (!auth.ok) return res.status(401).json({ error: "Your sign-in session is invalid or expired. Sign in again." });

    if (action === "signPdf") {
      try {
        const signedPdf = await signCertificatePdf({
          pdfBase64, certificateBase64, passphrase, signerName, reason,
          contactInfo: String(req.body?.contactInfo || ""),
        });
        res.setHeader("Cache-Control", "no-store, max-age=0");
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", 'attachment; filename="qscans-certificate-signed.pdf"');
        res.setHeader("Content-Length", String(signedPdf.length));
        return res.status(200).end(signedPdf);
      } catch (error) {
        const status = Number(error?.status) || 400;
        return res.status(status).json({
          error: status === 400 || status === 413
            ? error.message
            : "Certificate signing failed. Check the P12/PFX password, certificate validity and PDF format.",
        });
      }
    }

    const geminiKey = firstEnv("AI_GEMINI_API", "GEMINI_API_KEY", "GOOGLE_API_KEY");
    const museKeys = parseKeys(process.env.AI_GATEWAY_API_KEYS);
    if (action === "image") {
      if (!geminiKey) return res.status(503).json({ error: "Gemini image generation is not configured. Add AI_GEMINI_API to the QScans production environment." });
      const result = await callGeminiImage({ key: geminiKey, prompt, aspectRatio });
      return res.status(200).json(result);
    }
    const messages = buildMessages({ action, content, prompt, context, outputFormat });
    const providers = provider === "auto"
      ? ["gemini"]
      : [provider];
    const failures = [];

    for (const selected of providers) {
      if (selected === "gemini" && !geminiKey) {
        failures.push("Gemini API key is not configured.");
        continue;
      }
      if (selected === "muse" && !museKeys.length) {
        failures.push("Muse AI is not configured. Add AI_GATEWAY_API_KEYS to the Vercel production environment.");
        continue;
      }
      try {
        const result = selected === "gemini"
          ? await callGemini({ key: geminiKey, messages })
          : await callMuse({ keys: museKeys, messages });
        return res.status(200).json(result);
      } catch (error) {
        failures.push((selected === "gemini" ? "Gemini: " : "Muse AI: ") + error.message);
        // Automatic mode can recover from a provider-specific outage or access error.
        if (provider !== "auto") {
          const status = Number(error.status);
          return res.status(status >= 400 && status < 500 ? status : 502).json({ error: error.message });
        }
      }
    }

    return res.status(503).json({
      error: "QScans AI could not reach a configured provider. " + failures.join(" "),
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return res.status(502).json({
      error: timedOut ? "The AI request timed out. Please try again." : "Could not complete the QScans AI request.",
    });
  }
}
