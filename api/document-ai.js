import {enforceSiteAvailability} from "../lib/payments/shared.js";
import { PDFDocument } from "pdf-lib";
import signpdf from "@signpdf/signpdf";
import { P12Signer } from "@signpdf/signer-p12";
import { pdflibAddPlaceholder } from "@signpdf/placeholder-pdf-lib";
const youtubeJsonCache=new Map();
const youtubeJsonInflight=new Map();
async function fetchYouTubeJson(url,ttlMs=300000){
  const now=Date.now();
  const cached=youtubeJsonCache.get(url);
  if(cached&&cached.expiresAt>now)return cached.data;
  const pending=youtubeJsonInflight.get(url);
  if(pending)return pending;
  const task=(async()=>{
    try{
      const response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(14000)});
      const data=await response.json().catch(()=>({}));
      if(!response.ok){const error=new Error(data?.error?.message||"YouTube could not complete the catalogue request.");error.status=response.status;throw error;}
      youtubeJsonCache.set(url,{data,expiresAt:Date.now()+ttlMs});
      if(youtubeJsonCache.size>500){for(const [key,value] of youtubeJsonCache){if(value.expiresAt<=Date.now())youtubeJsonCache.delete(key);}if(youtubeJsonCache.size>500)youtubeJsonCache.delete(youtubeJsonCache.keys().next().value);}
      return data;
    }catch(error){
      if(cached)return cached.data;
      throw error;
    }
  })().finally(()=>youtubeJsonInflight.delete(url));
  youtubeJsonInflight.set(url,task);
  return task;
}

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
        return {id:uid,title,description:String(video.meta?.description||""),publishedAt:video.created||"",live:video.status?.state==="inprogress",thumbnail:video.thumbnail||base+"/thumbnails/thumbnail.jpg",playerUrl:base+"/iframe",source:"cloudflare"};
      });
    return res.status(200).json({items});
  }catch(error){
    return res.status(502).json({error:error?.name==="TimeoutError"?"Cloudflare Stream library request timed out. Please try again.":"Could not connect to Cloudflare Stream right now."});
  }
}

async function youtubeSearch(req,res){
  res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=900");
  const key=String(process.env.YOUTUBE_API_KEY||"").trim();
  if(!key)return res.status(503).json({error:"YouTube API is not configured on the QScans production server."});
  const allowed=new Set(["for-you","nollywood","bollywood","series","shows","documentaries","action","wwe","boxing","live","movies","sports","music","news","autos","animals","travel","gaming","people","comedy","entertainment","howto","education","science","nonprofits","cartoons","nickelodeon","football","netball","basketball","rugby","cricket","tennis","athletics","motorsports","trailers"]);
  const category=String(req.query?.category||"for-you").toLowerCase();
  if(!allowed.has(category))return res.status(400).json({error:"Unknown entertainment category."});
  const q=String(req.query?.q||"").trim().slice(0,100);
  const pageToken=String(req.query?.pageToken||"").slice(0,300);
  const defaults={"for-you":"popular trending entertainment videos",nollywood:"Nollywood Nigerian films full movies official",bollywood:"Bollywood Hindi films full movies official",series:"web series full episodes official series",shows:"TV show full episodes official television",documentaries:"documentary full films history nature science",action:"action movies full films official",wwe:"WWE wrestling full matches official",boxing:"boxing full fights official",live:"live sports football netball boxing WWE events",movies:"feature films full movies animation",sports:"sports full match replays tournaments",music:"official music videos full concerts",news:"world news live news reports",autos:"automotive car reviews vehicle tests",animals:"wildlife animal documentaries pets",travel:"travel documentaries destination guides",gaming:"video game walkthrough gameplay",people:"people blogs interviews",comedy:"stand up comedy full specials",entertainment:"entertainment interviews celebrity shows",howto:"how to tutorials practical guides",education:"educational lectures lessons",science:"science technology documentaries",nonprofits:"nonprofit community stories",cartoons:"cartoon full episodes animated series",nickelodeon:"Nickelodeon full episodes official kids cartoons",football:"football soccer full matches highlights goals",netball:"netball full matches tournaments highlights",basketball:"basketball full games highlights",rugby:"rugby full matches union league",cricket:"cricket full matches innings highlights",tennis:"tennis full matches tournament highlights",athletics:"athletics full events track field",motorsports:"Formula 1 full races motorsport",trailers:"official movie trailers"};
  const categoryIds={nollywood:"1",bollywood:"1",series:"43",shows:"43",documentaries:"27",action:"1",wwe:"17",boxing:"17",movies:"1",autos:"2",music:"10",animals:"15",sports:"17",travel:"19",gaming:"20",people:"22",comedy:"23",entertainment:"24",news:"25",howto:"26",education:"27",science:"28",nonprofits:"29",cartoons:"1",nickelodeon:"1",football:"17",netball:"17",basketball:"17",rugby:"17",cricket:"17",tennis:"17",athletics:"17",motorsports:"17",trailers:"1"};
  const buildParams=(term,eventType="",token="")=>{
    const params=new URLSearchParams({key,part:"snippet",type:"video",maxResults:"50",q:term,relevanceLanguage:"en",safeSearch:"none",videoDuration:"any",order:category==="live"?"date":"relevance"});
    if(categoryIds[category])params.set("videoCategoryId",categoryIds[category]);
    if(eventType)params.set("eventType",eventType);
    if(token)params.set("pageToken",token);
    return params;
  };
  const request=async params=>fetchYouTubeJson("https://www.googleapis.com/youtube/v3/search?"+params.toString(),300000);
  const mapItems=body=>(body.items||[]).filter(x=>x.id?.videoId).map(x=>({
    id:x.id.videoId,title:x.snippet?.title||"Untitled video",description:x.snippet?.description||"",
    channelTitle:x.snippet?.channelTitle||"",publishedAt:x.snippet?.publishedAt||"",
    live:x.snippet?.liveBroadcastContent==="live",upcoming:x.snippet?.liveBroadcastContent==="upcoming",
    thumbnail:x.snippet?.thumbnails?.high?.url||x.snippet?.thumbnails?.medium?.url||x.snippet?.thumbnails?.default?.url||""
  }));
  const parseIsoDuration=value=>{
    const match=String(value||"").match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i);
    return match?Math.floor(Number(match[1]||0)*3600+Number(match[2]||0)*60+Number(match[3]||0)):null;
  };
  const formatDuration=seconds=>{
    if(!Number.isFinite(seconds)||seconds<=0)return "";
    const total=Math.floor(seconds),hours=Math.floor(total/3600),minutes=Math.floor((total%3600)/60),secs=total%60;
    return hours?hours+":"+String(minutes).padStart(2,"0")+":"+String(secs).padStart(2,"0"):minutes+":"+String(secs).padStart(2,"0");
  };
  const addVideoDurations=async items=>{
    const ids=items.map(item=>item.id).filter(Boolean);
    if(!ids.length)return items;
    const url="https://www.googleapis.com/youtube/v3/videos?"+new URLSearchParams({part:"contentDetails,liveStreamingDetails,statistics,status",id:ids.join(","),key});
    try{
      const metadata=await fetchYouTubeJson(url,6*60*60*1000);
      const byId=new Map((metadata.items||[]).map(video=>{
        const seconds=parseIsoDuration(video.contentDetails?.duration);
        const live=video.liveStreamingDetails||{};
        const start=Date.parse(live.scheduledStartTime||live.actualStartTime||"");
        const end=Date.parse(live.scheduledEndTime||live.actualEndTime||"");
        const eventSeconds=Number.isFinite(start)&&Number.isFinite(end)&&end>start?Math.floor((end-start)/1000):null;
        const statistics=video.statistics||{};
        return [video.id,{durationSeconds:seconds,durationLabel:formatDuration(seconds),eventDurationSeconds:eventSeconds,eventDurationLabel:formatDuration(eventSeconds),scheduledStartTime:live.scheduledStartTime||live.actualStartTime||"",scheduledEndTime:live.scheduledEndTime||live.actualEndTime||"",viewCount:Number(statistics.viewCount||0),likeCount:Number(statistics.likeCount||0),embeddable:video.status?.embeddable===true,privacyStatus:video.status?.privacyStatus||"",ageRestricted:video.contentDetails?.contentRating?.ytRating==="ytAgeRestricted"}];
      }));
      return items.map(item=>({...item,...(byId.get(item.id)||{})}))
        // Search results are already public catalogue candidates. Exclude only
        // videos explicitly marked private, non-embeddable or age-restricted;
        // missing optional status fields must not erase an entire shelf.
        .filter(item=>item.privacyStatus!=="private"&&item.embeddable!==false&&item.ageRestricted!==true);
    }catch{
      // Keep the catalogue usable if the optional duration/details lookup is
      // temporarily unavailable (including a YouTube quota or network error).
      // The caller can still display the search results without duration data.
      return items.map(item=>({...item,durationLookupFailed:true}));
    }
  };
  try{
    if(category==="live"){
      // One broad search returns current, scheduled and archived broadcasts.
      // This avoids three quota-heavy search.list calls on every live refresh.
      const term=q||defaults.live;
      const body=await request(buildParams(term,"",pageToken));
      const items=(await addVideoDurations(mapItems(body))).map(item=>({
        ...item,
        live:item.live===true,
        upcoming:item.upcoming===true
      }));
      return res.status(200).json({
        items,
        nextPageToken:body.nextPageToken||null,
        refreshedAt:new Date().toISOString(),
        liveCount:items.filter(item=>item.live).length,
        upcomingCount:items.filter(item=>item.upcoming).length,
        archiveCount:items.filter(item=>!item.live&&!item.upcoming).length
      });
    }
    const term=q||defaults[category];
    // Keep the normal YouTube search broad (all durations), then supplement the
    // first page with long-form results so Shorts do not dominate the shelf.
    const body=await request(buildParams(term,"",pageToken));
    let items=mapItems(body);
    let nextPageToken=body.nextPageToken||null;
    let fallbackUsed=false;

    // One explicit catalogue request per user action. Do not issue automatic
    // fallback search.list calls when a category returns no results.
    items=await addVideoDurations(items);
    // The default For You shelf is a long-form discovery feed, not a Shorts feed.
    // Keep explicit user searches and every specialist shelf unrestricted.
    if(category==="for-you"&&!q){
      // Prefer videos of at least four minutes. If this page has no verified
      // long-form results, retain its original results rather than show an
      // empty shelf. Explicit searches and specialist shelves stay unrestricted.
      const longForm=items.filter(item=>item.durationLookupFailed===true||Number(item.durationSeconds)>=240);
      if(longForm.length)items=longForm;
    }
    return res.status(200).json({items,nextPageToken,refreshedAt:new Date().toISOString(),resultCount:items.length,fallbackUsed});
  }catch(error){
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
