import {randomUUID} from "node:crypto";
import {send,authenticate} from "./payments/_shared.js";


async function domainApiRequest(path,method="GET",body){
  const key=process.env.DOMAINNAMEAPI_API_KEY,reseller=process.env.DOMAINNAMEAPI_RESELLER_ID||process.env.resellerid;
  if(!key||!reseller)throw Object.assign(new Error("Domain Name API credentials are missing from the QScans server configuration."),{status:503});
  const correlationId="qscans-"+randomUUID();
  const headers={"X-API-KEY":key,"__reseller":reseller,"X-Correlation-ID":correlationId};
  if(body)headers["Content-Type"]="application/json";
  const response=await fetch("https://api.domainresellerapi.com/api/v1"+path,{method,headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)}).catch(error=>{throw Object.assign(new Error("Could not reach Domain Name API within 12 seconds."),{status:504,correlationId,cause:error});});
  const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{};}catch{data={message:raw.slice(0,500)};}
  if(!response.ok){
    const providerError=data?.error;
    const providerCode=providerError?.code||data?.code||data?.errorCode||data?.error_code||null;
    const providerMessage=providerError?.message||(typeof providerError==="string"?providerError:null)||data?.message||data?.title||data?.detail||data?.description||"Domain Name API request failed.";
    const message=String(providerMessage).replace(/<[^>]*>/g," ").replace(/\\s+/g," ").slice(0,320);
    throw Object.assign(new Error(message),{status:response.status>=500?502:response.status,providerStatus:response.status,providerCode,correlationId,details:data});
  }
  return {...data,__qscansCorrelationId:correlationId};
}
async function domainService(req,res){
  try{
    await authenticate(req);
    const body=typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});
    const action=String(body.action||"search");
    if(action==="connection-test"){
      const data=await domainApiRequest("/products/tlds?filterText=com");
      return send(res,200,{success:true,connected:true,provider:"Domain Name API",correlation_id:data.__qscansCorrelationId});
    }
    if(action==="search"){
      const domainName=String(body.domainName||"").trim().toLowerCase();
      if(domainName.length>253||!/^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domainName))return send(res,400,{error:"Enter a valid full domain name, such as yourbrand.com."});
      const data=await domainApiRequest("/domains/search","POST",{domainName});
      res.setHeader("Cache-Control","private, no-store");
      return send(res,200,{success:true,domainName,info:data.info||data.data?.info||data.data||data});
    }
    if(action==="bulk-search"){
      const domains=Array.isArray(body.domains)?body.domains.slice(0,30).map(x=>String(x||"").trim().toLowerCase()):[];
      if(!domains.length||domains.some(x=>!x||x.length>253||!x.includes(".")))return send(res,400,{error:"Provide between 1 and 30 full domain names."});
      const data=await domainApiRequest("/domains/bulk-search","POST",{domains});
      return send(res,200,{success:true,results:data});
    }
    if(action==="tlds"){
      const filterText=String(body.filterText||"").trim().slice(0,80);
      const data=await domainApiRequest("/products/tlds"+(filterText?"?filterText="+encodeURIComponent(filterText):""));
      return send(res,200,{success:true,results:data});
    }
    if(action==="renew-check"){
      const domainName=String(body.domainName||"").trim().toLowerCase();
      if(!domainName.includes("."))return send(res,400,{error:"Enter a valid domain name."});
      const period=Math.max(1,Math.min(10,Number(body.period)||1));
      const data=await domainApiRequest("/domains/renew/check","POST",{domainName,period});
      return send(res,200,{success:true,domainName,quote:data});
    }
    return send(res,400,{error:"Unsupported domain service action."});
  }catch(error){
    const status=Number(error?.status)||500;
    const message=String(error?.message||"Domain Name API request failed.").replace(/<[^>]*>/g," ").replace(/\s+/g," ").slice(0,240);
    return send(res,status,{error:message,provider_status:error?.providerStatus||null,provider_code:error?.providerCode||error?.details?.error?.code||error?.details?.code||null,provider_details:error?.providerStatus?error?.details||null:undefined,correlation_id:error?.correlationId||null});
  }
}




async function codeService(req,res){
  if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
  let box=null;
  try{
    const user=await authenticate(req);
    if(String(user?.email||"").trim().toLowerCase()!=="pqhrlysterss766@gmail.com")return send(res,403,{error:"Owner access required."});
    const body=typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});
    const action=String(body.action||"run").trim().toLowerCase();
    const authHeader=String(req.headers?.authorization||req.headers?.Authorization||"");
    const accessToken=authHeader.replace(/^Bearer\s+/i,"").trim();
    const supabaseUrl=String(process.env.VITE_SUPABASE_URL||process.env.SUPABASE_URL||"").replace(/\/+$/,"");
    const anonKey=String(process.env.VITE_SUPABASE_ANON_KEY||process.env.SUPABASE_ANON_KEY||"").trim();
    const readStoredSnapshot=async()=>{
      if(!supabaseUrl||!anonKey||!accessToken)return "";
      const response=await fetch(supabaseUrl+"/rest/v1/qscans_site_settings?select=setting_value&setting_key=eq.qscans_code_runtime_snapshot&limit=1",{headers:{apikey:anonKey,Authorization:"Bearer "+accessToken,Accept:"application/json"}});
      if(!response.ok)return "";
      const rows=await response.json().catch(()=>[]);
      return String(rows?.[0]?.setting_value?.snapshot_id||"").trim();
    };
    const saveStoredSnapshot=async snapshotId=>{
      if(!supabaseUrl||!anonKey||!accessToken)throw new Error("Supabase user-session configuration is missing; cannot save the permanent runtime snapshot.");
      const now=new Date().toISOString();
      const response=await fetch(supabaseUrl+"/rest/v1/qscans_site_settings?on_conflict=setting_key",{method:"POST",headers:{apikey:anonKey,Authorization:"Bearer "+accessToken,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({setting_key:"qscans_code_runtime_snapshot",setting_value:{snapshot_id:snapshotId,created_at:now,expires:"never"},updated_by:user.id,updated_at:now})});
      if(!response.ok)throw new Error("Runtime snapshot was created but could not be saved to QScans settings. Check the owner write policy.");
    };
    const snapshotId=await readStoredSnapshot()||String(process.env.QSCANS_CODE_SANDBOX_SNAPSHOT_ID||"").trim();
    if(!snapshotId)return send(res,503,{error:"The isolated code runtime bootstrap snapshot is not configured for this deployment."});
    const {Sandbox}=await import("@vercel/sandbox");
    if(action==="refresh"){
      box=await Sandbox.create({source:{type:"snapshot",snapshotId},timeout:15000,persistent:true,networkPolicy:"deny-all",resources:{vcpus:1,memory:2048},snapshotExpiration:0});
      const snapshot=await box.snapshot({expiration:0});
      box=null;
      if(!snapshot?.snapshotId)throw new Error("Vercel did not return a permanent snapshot ID.");
      await saveStoredSnapshot(snapshot.snapshotId);
      return send(res,200,{refreshed:true,expires:"never",message:"The isolated PHP, Python, Node and SQLite runtime snapshot is now stored in QScans settings."});
    }
    const language=String(body.language||"").trim().toLowerCase();
    const code=String(body.code||"");
    const supported=["javascript","typescript","python","php","sql"];
    if(!supported.includes(language))return send(res,400,{error:"Choose JavaScript, TypeScript, Python, PHP or SQL."});
    if(!code.trim())return send(res,400,{error:"Enter code before running it."});
    if(Buffer.byteLength(code,"utf8")>18000)return send(res,413,{error:"Code is limited to 18 KB per run."});
    box=await Sandbox.create({source:{type:"snapshot",snapshotId},timeout:15000,persistent:false,networkPolicy:"deny-all",resources:{vcpus:1,memory:2048}});
    const files=[];
    let executable="node",args=["/vercel/sandbox/main.mjs"];
    if(language==="javascript"){
      files.push({path:"/vercel/sandbox/main.mjs",content:Buffer.from(code,"utf8")});
      executable="node";args=["/vercel/sandbox/main.mjs"];
    }else if(language==="typescript"){
      files.push({path:"/vercel/sandbox/main.ts",content:Buffer.from(code,"utf8")});
      executable="node";args=["--experimental-strip-types","/vercel/sandbox/main.ts"];
    }else if(language==="python"){
      files.push({path:"/vercel/sandbox/main.py",content:Buffer.from(code,"utf8")});
      executable="python3";args=["/vercel/sandbox/main.py"];
    }else if(language==="php"){
      files.push({path:"/vercel/sandbox/main.php",content:Buffer.from(code,"utf8")});
      executable="php";args=["/vercel/sandbox/main.php"];
    }else{
      files.push({path:"/vercel/sandbox/main.sql",content:Buffer.from(code,"utf8")});
      const sqlRunner='import sqlite3,json\nconn=sqlite3.connect(":memory:")\nconn.row_factory=sqlite3.Row\nsql=open("/vercel/sandbox/main.sql",encoding="utf-8").read()\nbuf=""\ndef run(stmt):\n cur=conn.execute(stmt)\n if cur.description: print(json.dumps([dict(row) for row in cur.fetchall()],default=str))\nfor ch in sql:\n buf+=ch\n if ch==";" and sqlite3.complete_statement(buf):\n  stmt=buf.strip()\n  if stmt: run(stmt)\n  buf=""\nif buf.strip(): run(buf)\n';
      files.push({path:"/vercel/sandbox/run_sql.py",content:Buffer.from(sqlRunner,"utf8")});
      executable="python3";args=["/vercel/sandbox/run_sql.py"];
    }
    await box.writeFiles(files);
    const quoted=[executable,...args].map(x=>"'"+String(x).replace(/'/g,"'\\''")+"'").join(" ");
    const marker="QSCANS_"+randomUUID().replace(/-/g,"");
    const shell="ulimit -f 256; timeout 6s "+quoted+" > /tmp/qscans.stdout 2> /tmp/qscans.stderr; status=$?; printf '"+marker+"_EXIT=%s\\n' \"$status\"; printf '"+marker+"_STDOUT\\n'; head -c 12000 /tmp/qscans.stdout; printf '\\n"+marker+"_STDERR\\n'; head -c 12000 /tmp/qscans.stderr";
    const result=await box.runCommand({cmd:"bash",args:["-lc",shell],timeoutMs:7000});
    const raw=await result.stdout();
    const exitMatch=raw.match(new RegExp(marker+"_EXIT=(\\d+)"));
    const stdout=raw.split(marker+"_STDOUT\n")[1]?.split("\n"+marker+"_STDERR\n")[0]||"";
    const stderr=raw.split(marker+"_STDERR\n")[1]||"";
    res.setHeader("Cache-Control","no-store");
    return send(res,200,{language,exit_code:exitMatch?Number(exitMatch[1]):result.exitCode,stdout:stdout.slice(0,12000),stderr:stderr.slice(0,12000),runtime:"Vercel isolated microVM",network_access:"blocked",database:language==="sql"?"ephemeral in-memory SQLite":"none"});
  }catch(error){
    const message=String(error?.message||"Code execution failed.").replace(/<[^>]*>/g," ").replace(/\s+/g," ").slice(0,300);
    return send(res,error?.status||500,{error:message});
  }finally{
    if(box){try{await box.stop();}catch{}}
  }
}

async function emailService(req,res){
  if(!["GET","POST"].includes(req.method))return send(res,405,{error:"Method not allowed."});
  try{
    const user=await authenticate(req);
    if(String(user?.email||"").trim().toLowerCase()!=="pqhrlysterss766@gmail.com")return send(res,403,{error:"Owner access required."});
    const apiKey=String(process.env.RESEND_API_KEY||"").trim();
    const from=String(process.env.QSCANS_EMAIL_FROM||"QScans <notifications@qscans.top>").trim();
    if(req.method==="GET")return send(res,200,{provider:"Resend",configured:Boolean(apiKey),senderConfigured:Boolean(from),sender:from});
    if(!apiKey)return send(res,503,{configured:false,email_sent:false,error:"RESEND_API_KEY is missing from the QScans Vercel production environment."});
    const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from,to:[user.email],subject:"QScans email delivery test",text:"This is a test message from QScans. Transactional email delivery is working for this sender."})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)return send(res,502,{configured:true,email_sent:false,error:data.message||data.error||"Resend rejected the test email. Check that the sender domain is verified in Resend."});
    return send(res,200,{configured:true,email_sent:true,id:data.id||null,message:"Test email accepted by Resend for delivery."});
  }catch(error){return send(res,error.status||500,{error:error.message||"Email diagnostics failed."});}
}

async function requireAdmin(user){
  const url=(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||"").replace(/\/$/,"");
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw Object.assign(new Error("Admin permissions are not configured."),{status:503});
  const r=await fetch(url+"/rest/v1/qscans_legacy_users?email=eq."+encodeURIComponent(user.email||"")+"&select=legacy_role&limit=1",{headers:{apikey:key,Authorization:"Bearer "+key}});
  if(!r.ok)throw new Error("Admin permission lookup failed.");
  const rows=await r.json();
  const allowed=String(process.env.QSCANS_ADMIN_EMAIL||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean).includes(String(user.email||"").toLowerCase());
  if(!allowed&&String(rows[0]?.legacy_role||"").toLowerCase()!=="admin")throw Object.assign(new Error("Admin access required."),{status:403});
}

async function youtubeService(req,res){
  res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=600");
  if(req.method!=="GET")return send(res,405,{error:"Method not allowed."});
  const key=String(process.env.YOUTUBE_API_KEY||"").trim();
  if(!key)return send(res,503,{error:"YouTube API is not configured on the QScans production server."});
  const allowed=new Set(["for-you","movies","shows","sports","music","news"]);
  const category=String(req.query?.category||"for-you").toLowerCase();
  if(!allowed.has(category))return send(res,400,{error:"Unknown entertainment category."});
  const q=String(req.query?.q||"").trim().slice(0,100);
  const pageToken=String(req.query?.pageToken||"").slice(0,300);
  const defaults={"for-you":"popular entertainment videos",movies:"full movie official",shows:"TV series full episodes official",sports:"live sports",music:"official music videos",news:"live news events"};
  const params=new URLSearchParams({key,part:"snippet",type:"video",maxResults:"18",q:q||defaults[category],regionCode:"ZM",relevanceLanguage:"en",safeSearch:"moderate",videoEmbeddable:"true",videoSyndicated:"true",order:category==="sports"||category==="news"?"viewCount":"relevance"});
  const categoryIds={movies:"1",shows:"43",sports:"17",music:"10",news:"25"};\n  if(categoryIds[category])params.set("videoCategoryId",categoryIds[category]);\n  if(category==="sports"||category==="news")params.set("eventType","live");
  if(pageToken)params.set("pageToken",pageToken);
  try{
    const upstream=await fetch("https://www.googleapis.com/youtube/v3/search?"+params.toString(),{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});
    const body=await upstream.json().catch(()=>({}));
    if(!upstream.ok)return send(res,upstream.status===403?503:502,{error:body?.error?.message||"YouTube could not complete the video search."});
    const items=(body.items||[]).filter(x=>x.id?.videoId).map(x=>({id:x.id.videoId,title:x.snippet?.title||"Untitled video",description:x.snippet?.description||"",channelTitle:x.snippet?.channelTitle||"",publishedAt:x.snippet?.publishedAt||"",live:x.snippet?.liveBroadcastContent==="live",thumbnail:x.snippet?.thumbnails?.high?.url||x.snippet?.thumbnails?.medium?.url||x.snippet?.thumbnails?.default?.url||""}));
    return send(res,200,{items,nextPageToken:body.nextPageToken||null});
  }catch(error){return send(res,502,{error:error?.name==="TimeoutError"?"YouTube search timed out. Please try again.":"Could not connect to YouTube right now."});}
}

export default async function handler(req,res){
  if(String(req.query?.service||"")==="youtube") return youtubeService(req,res);
  if(String(req.query?.service||"")==="code") return codeService(req,res);
  if(String(req.query?.service||"")==="email") return emailService(req,res);
  if(String(req.query?.service||"")==="domains") {
    if(req.method!=="POST") return send(res,405,{error:"Method not allowed."});
    return domainService(req,res);
  }
  if(req.method!=="GET")return send(res,405,{error:"Method not allowed."});
  try{
    const user=await authenticate(req);
    await requireAdmin(user);
    const token=process.env.ADSTERRA_PUBLISHER_API_KEY;
    if(!token)return send(res,503,{error:"Adsterra Publisher API token is not configured on the server."});
    const resource=String(req.query?.resource||"domains");
    const endpoints={domains:"domains.json",placements:"placements.json",smartlinks:"smart-links.json",stats:"stats.json"};
    if(!Object.prototype.hasOwnProperty.call(endpoints,resource))return send(res,400,{error:"Unsupported Adsterra resource."});
    const url=new URL("https://api3.adsterratools.com/publisher/"+endpoints[resource]);
    if(resource==="stats"){
      const start=String(req.query?.start_date||"");
      const finish=String(req.query?.finish_date||"");
      const validDate=x=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x+"T00:00:00Z"));
      if(!validDate(start)||!validDate(finish)||start>finish)return send(res,400,{error:"Choose a valid start and finish date (YYYY-MM-DD)."});
      url.searchParams.set("start_date",start);
      url.searchParams.set("finish_date",finish);
      for(const key of ["domain","placement","country","group_by"]){
        const value=String(req.query?.[key]||"").trim();
        if(value&&/^[A-Za-z0-9_, -]{1,100}$/.test(value))url.searchParams.set(key,value);
      }
    }
    const upstream=await fetch(url.toString(),{method:"GET",headers:{Accept:"application/json","X-API-Key":token}});
    const body=await upstream.text();
    let data;
    try{data=JSON.parse(body)}catch{data={raw:body.slice(0,1000)}}
    if(!upstream.ok){
      const status=upstream.status===401||upstream.status===403?502:upstream.status;
      const messages={401:"Adsterra rejected the API token (401). Check or renew the Publisher API token.",403:"Adsterra says this API token is no longer valid (403). Generate a new token in Adsterra and update the QScans server secret.",404:"The requested Adsterra Publisher API resource was not found.",422:"Adsterra could not interpret the requested filters."};
      return send(res,status,{error:messages[upstream.status]||"Adsterra API request failed.",provider_status:upstream.status});
    }
    res.setHeader("Cache-Control","private, no-store");
    return send(res,200,{provider:"Adsterra Publisher API",resource,data});
  }catch(error){const message=error.status===401?"Please sign in to QScans before opening Adsterra reports.":(error.message||"Adsterra connection failed.");return send(res,error.status||500,{error:message});}
}
