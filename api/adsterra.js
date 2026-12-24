import {randomUUID} from "node:crypto";
import {send,authenticate} from "../lib/payments/shared.js";


async function cloudflareDomainService(req,res){
  try{
    const user=await authenticate(req);
    if(String(user?.email||"").trim().toLowerCase()!=="pqhrlysterss766@gmail.com")return send(res,403,{error:"Only the QScans account owner can manage the company Cloudflare domain portfolio."});
    const token=String(process.env.CLOUDFLARE_REGISTRAR_API_TOKEN||"").trim();
    const accountId=String(process.env.CLOUDFLARE_ACCOUNT_ID||"82500c7e3d9a70736ecdff8e9f794065").trim();
    if(!token)return send(res,503,{error:"Cloudflare Registrar API token is not configured on this deployment."});
    const body=typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});
    const action=String(body.action||"");
    const base="/accounts/"+accountId+"/registrar";
    const cf=async(path,method="GET",payload)=>{
      const response=await fetch("https://api.cloudflare.com/client/v4"+path,{method,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(20000)});
      const data=await response.json().catch(()=>({}));
      if(!response.ok||data.success===false){const message=(data.errors||[]).map(x=>x.message).filter(Boolean).join("; ")||"Cloudflare Registrar request failed.";throw Object.assign(new Error(message.slice(0,280)),{status:response.status>=500?502:response.status});}
      data.__httpStatus=response.status;
      return data;
    };
    const validDomain=value=>{
      const domain=String(value||"").trim().toLowerCase().replace(/^https?:\/\//,"").replace(/\/$/,"");
      if(!/^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain)||domain.includes("/")||domain.includes("@"))throw Object.assign(new Error("Enter a full domain name such as yourbrand.com."),{status:400});
      return domain;
    };
    if(action==="check"){
      const raw=String(body.domain||"").trim().toLowerCase().replace(/^https?:\/\//,"").replace(/\/$/,"");
      const supplied=raw.split("/")[0].split("@").pop();
      const labels=supplied.split(".");
      const stem=labels.length>1?labels.slice(0,-1).join("."):supplied;
      if(!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(stem)||stem.length>63)return send(res,400,{error:"Enter a valid domain name or brand name, such as qscans or qscans.com."});
      const suffixes=["com","net","org","co","io","app","ai","dev","tech","xyz","info","biz","me","online","site","store","cloud","pro","tv","zm"];
      const preferred=labels.length>1&&/^[a-z]{2,63}$/.test(labels[labels.length-1])?labels[labels.length-1]:null;
      const ordered=[...new Set([...(preferred?[preferred]:[]),...suffixes])].slice(0,20);
      const domains=ordered.map(tld=>validDomain(stem+"."+tld));
      const data=await cf(base+"/domain-check","POST",{domains});
      const found=data.result?.domains||[];
      const byName=new Map(found.map(item=>[String(item.name||"").toLowerCase(),item]));
      return send(res,200,{success:true,query:stem,domains:domains.map(name=>byName.get(name)||{name,registrable:false,reason:"No availability result returned by Cloudflare"})});
    }
    if(action==="list"){
      const data=await cf(base+"/registrations?per_page=50");
      return send(res,200,{success:true,registrations:data.result||[]});
    }
    if(action==="register"){
      const domain=validDomain(body.domain);
      if(body.confirmCompanyBilling!==true)return send(res,400,{error:"Confirm that this registration will be charged to the Cloudflare account's default payment method."});
      const checked=await cf(base+"/domain-check","POST",{domains:[domain]});
      const item=(checked.result?.domains||[]).find(x=>String(x.name||"").toLowerCase()===domain);
      if(!item?.registrable)return send(res,409,{error:"This domain is not currently registrable through Cloudflare Registrar API.",reason:item?.reason||"unavailable"});
      if(String(item.tier||"").toLowerCase()==="premium")return send(res,409,{error:"Cloudflare does not support premium-domain registration through this API. No registration was submitted.",reason:"premium"});
      const data=await cf(base+"/registrations","POST",{domain_name:domain,years:1,privacy_mode:"redaction",auto_renew:false});
      const workflow=data.result||{};
      let state=String(workflow.state||"unknown").toLowerCase();
      let latest=workflow;
      if(state==="in_progress"||data.__httpStatus===202){
        try{const polled=await cf(base+"/registrations/"+encodeURIComponent(domain)+"/registration-status");latest=polled.result||workflow;state=String(latest.state||state).toLowerCase();}catch{}
      }
      if(state==="failed"){
        const failure=latest.error||workflow.error||{};
        return send(res,409,{success:false,state,completed:true,error:failure.message||"Cloudflare reported that domain registration failed. No success is being reported.",error_code:failure.code||null,workflow:latest,pricing:item.pricing||null});
      }
      return send(res,200,{success:true,state,completed:latest.completed===true||state==="succeeded",workflow:latest,registration:latest.context?.registration||workflow.context?.registration||null,action:latest.context?.action||null,confirmation_sent_to:latest.context?.confirmation_sent_to||null,pricing:item.pricing||null});
    }
    if(action==="status"){
      const domain=validDomain(body.domain);
      const data=await cf(base+"/registrations/"+encodeURIComponent(domain)+"/registration-status");
      const workflow=data.result||{};
      if(String(workflow.state||"").toLowerCase()==="failed"){
        const failure=workflow.error||{};
        return send(res,409,{success:false,state:workflow.state,completed:true,error:failure.message||"Cloudflare reported that registration failed.",error_code:failure.code||null,workflow});
      }
      return send(res,200,{success:true,state:workflow.state||"unknown",completed:workflow.completed===true,workflow,registration:workflow.context?.registration||null,action:workflow.context?.action||null,confirmation_sent_to:workflow.context?.confirmation_sent_to||null});
    }
    if(action==="auto-renew"){
      const domain=validDomain(body.domain);
      if(typeof body.enabled!=="boolean")return send(res,400,{error:"Choose whether automatic renewal should be enabled."});
      const data=await cf(base+"/registrations/"+encodeURIComponent(domain),"PATCH",{auto_renew:body.enabled});
      return send(res,200,{success:true,registration:data.result});
    }
    return send(res,400,{error:"Unsupported Cloudflare domain action."});
  }catch(error){return send(res,Number(error?.status)||500,{error:String(error?.message||"Cloudflare Registrar request failed.").slice(0,300)});}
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

async function adminControlService(req,res){
 const ownerEmail="pqhrlysterss766@gmail.com";
 const base=String(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||"").replace(/\/$/,"");
 const key=String(process.env.SUPABASE_SERVICE_ROLE_KEY||"").trim();
 const jsonBody=()=>typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});
 const db=async(path,method="GET",body)=>{
  if(!base||!key)throw Object.assign(new Error("Supabase server administration is not configured."),{status:503});
  const response=await fetch(base+"/rest/v1/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,Accept:"application/json","Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=representation"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  const raw=await response.text();let data;try{data=raw?JSON.parse(raw):null;}catch{data={message:raw.slice(0,300)};}
  if(!response.ok)throw Object.assign(new Error(data?.message||data?.error_description||"Supabase database request failed."),{status:response.status>=500?502:response.status});
  return data;
 };
 const authAdmin=async(path,method="GET",body)=>{
  if(!base||!key)throw Object.assign(new Error("Supabase Auth administration is not configured."),{status:503});
  const response=await fetch(base+"/auth/v1/admin/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,Accept:"application/json","Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  const raw=await response.text();let data;try{data=raw?JSON.parse(raw):null;}catch{data={message:raw.slice(0,300)};}
  if(!response.ok)throw Object.assign(new Error(data?.msg||data?.message||data?.error_description||"Supabase Auth administration failed."),{status:response.status>=500?502:response.status});
  return data;
 };
 const audit=async(actor,action,target,details={})=>{
  await db("qscans_admin_audit_logs","POST",{actor_user_id:actor.id,actor_email:actor.email||ownerEmail,action,target_user_id:target?.id||null,target_email:target?.email||null,details});
 };
 const requireOwner=async()=>{
  const actor=await authenticate(req);
  if(String(actor?.email||"").trim().toLowerCase()!==ownerEmail)throw Object.assign(new Error("Only the designated QScans owner can use this control."),{status:403});
  return actor;
 };
 const readMaintenance=async()=>{
  const rows=await db("qscans_site_settings?select=setting_value&setting_key=eq.maintenance_mode&limit=1");
  const value=rows?.[0]?.setting_value;
  return value?.value===true||value===true;
 };
 try{
  const action=String(req.query?.action||"").trim().toLowerCase();
  if(req.method==="GET"&&action==="maintenance-status"){
   try{return send(res,200,{maintenance_mode:await readMaintenance(),check_available:true});}
   catch(error){return send(res,503,{maintenance_mode:true,check_available:false,error:"QScans service availability cannot be verified."});}
  }
  if(req.method==="GET"&&action==="account-status"){
   const token=String(req.headers.authorization||"").replace(/^Bearer\s+/i,"").trim();
   const anon=String(process.env.VITE_SUPABASE_ANON_KEY||process.env.SUPABASE_ANON_KEY||"").trim();
   if(!token||!anon)return send(res,401,{error:"Sign in to check account status."});
   const response=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:"Bearer "+token}});
   const sessionUser=await response.json().catch(()=>({}));
   if(!response.ok||!sessionUser?.id)return send(res,401,{error:"Your session is invalid or expired."});
   const currentResult=await authAdmin("users/"+encodeURIComponent(sessionUser.id));
   const current=currentResult?.user||currentResult;
   const suspended=current?.app_metadata?.qscans_suspended===true;
   return send(res,200,{active:!suspended,suspended});
  }
  const actor=await requireOwner();
  if(req.method==="GET"&&action==="integration-status"){
   const configured=name=>Boolean(String(process.env[name]||"").trim());
   const lencoApi=configured("LENCO_PAY_API")||configured("LENCO_API_TOKEN")||configured("LENCO_API_KEY")||configured("LENCO_SECRET_KEY");
   const lencoPublic=configured("VITE_LENCO_PUBLIC_KEY")||configured("LENCO_PUBLIC_KEY");
   const onlyofficeUrl=configured("ONLYOFFICE_DOCUMENT_SERVER_URL")||configured("ONLYOFFICE_DOCS_URL");
   const onlyofficeJwt=configured("ONLYOFFICE_JWT_SECRET");
   const onlyofficeKey=configured("ONLYOFFICE_API_KEY");
   return send(res,200,{
    checked_at:new Date().toISOString(),
    lenco:{api_secret_configured:lencoApi,public_widget_key_configured:lencoPublic,ready:lencoApi&&lencoPublic,checkout_url:"https://pay.lenco.co/js/v1/inline.js",webhook_url:"https://www.qscans.top/api/payments/lenco-webhook",verification:"Server-side payment status verification enabled"},
    stripe:{secret_key_configured:configured("STRIPE_SECRET_KEY"),webhook_secret_configured:configured("STRIPE_WEBHOOK_SECRET")},
    onlyoffice:{document_server_url_configured:onlyofficeUrl,jwt_secret_configured:onlyofficeJwt,api_key_configured:onlyofficeKey,ready:onlyofficeUrl&&onlyofficeJwt},
    supabase:{url_configured:configured("SUPABASE_URL")||configured("VITE_SUPABASE_URL"),service_role_configured:configured("SUPABASE_SERVICE_ROLE_KEY")},
    cloudflare:{registrar_token_configured:configured("CLOUDFLARE_REGISTRAR_API_TOKEN")},
    ai:{gemini_key_configured:configured("AI_GEMINI_API"),audd_key_configured:configured("AUDD_API_TOKEN")}
   });
  }
  if(req.method==="GET"&&action==="directory"){
   const page=Math.max(1,Math.min(100,Number(req.query?.page)||1));
   const perPage=100;
   const usersPromise=(async()=>{
    const first=await authAdmin("users?page=1&per_page=1000");
    const firstUsers=Array.isArray(first?.users)?first.users:[];
    const total=Number(first?.total)||firstUsers.length;
    const pageCount=Math.min(10,Math.max(1,Math.ceil(total/1000)));
    const extra=pageCount>1?await Promise.all(Array.from({length:pageCount-1},(_,index)=>authAdmin("users?page="+(index+2)+"&per_page=1000"))):[];
    return {...first,total,users:[...firstUsers,...extra.flatMap(page=>Array.isArray(page?.users)?page.users:[])]};
   })();
   const paymentEventsPromise=db("qscans_payment_events?select=id,provider,provider_event_id,event_type,user_id,payload,processed_at,created_at&order=created_at.desc&limit=300").then(rows=>({rows:rows||[],error:null})).catch(error=>({rows:[],error:String(error?.message||"Payment events could not be read.").slice(0,240)}));
   const [users,subscriptions,entitlements,auditRows,paymentResult]=await Promise.all([
    usersPromise,
    db("qscans_subscriptions?select=*&order=updated_at.desc&limit=1000"),
    db("qscans_commercial_entitlements?select=*&order=created_at.desc&limit=1000"),
    db("qscans_admin_audit_logs?select=*&order=created_at.desc&limit=100"),
    paymentEventsPromise
   ]);
   const paymentEvents=paymentResult.rows;
   const list=Array.isArray(users?.users)?users.users:[];
   const allSafeUsers=list.map(user=>({id:user.id,email:user.email||"",created_at:user.created_at,last_sign_in_at:user.last_sign_in_at,email_confirmed_at:user.email_confirmed_at,banned_until:user.banned_until||null,display_name:user.user_metadata?.full_name||user.user_metadata?.name||"",suspended:user.app_metadata?.qscans_suspended===true}));
   const safeUsers=allSafeUsers.slice((page-1)*perPage,page*perPage);
   const emails=new Map(allSafeUsers.map(user=>[user.id,user.email]));
   const safeSubs=(subscriptions||[]).map(row=>({...row,user_email:emails.get(row.user_id)||null}));
   const safeEntitlements=(entitlements||[]).map(row=>({...row,user_email:emails.get(row.user_id)||null}));
   const total=Number(users?.total)||allSafeUsers.length;
   return send(res,200,{users:safeUsers,subscriptions:safeSubs,entitlements:safeEntitlements,audit:auditRows||[],payment_events:paymentEvents||[],warnings:paymentResult.error?["Payment events: "+paymentResult.error]:[],page,per_page:perPage,total,last_page:Math.max(1,Math.min(100,Math.ceil(total/perPage)))});
  }
  if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
  const body=jsonBody();
  const targetId=String(body.user_id||"").trim();
  const targetById=async id=>{
   if(!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id))throw Object.assign(new Error("Select a valid QScans account."),{status:400});
   const result=await authAdmin("users/"+encodeURIComponent(id));
   const target=result?.user||result;
   if(!target?.id)throw Object.assign(new Error("The selected account could not be found."),{status:404});
   if(String(target.email||"").toLowerCase()===ownerEmail)throw Object.assign(new Error("The official owner account cannot be modified or deleted from this tool."),{status:403});
   return target;
  };
  if(action==="update-feature-flag"){
   const featureKey=String(body.feature_key||"").trim().toLowerCase();
   if(!/^[a-z0-9][a-z0-9._-]{1,100}$/.test(featureKey)||typeof body.enabled!=="boolean")return send(res,400,{error:"Choose a valid feature and enabled state."});
   const found=await db("qscans_feature_flags?select=*&feature_key=eq."+encodeURIComponent(featureKey)+"&limit=1");
   if(!found?.[0])return send(res,404,{error:"Feature switch not found."});
   const row={...found[0],enabled:body.enabled,updated_by:actor.id,updated_at:new Date().toISOString()};
   await db("qscans_feature_flags?on_conflict=feature_key","POST",row);
   await audit(actor,"feature_flag_updated",null,{feature_key:featureKey,enabled:body.enabled});
   return send(res,200,{success:true,feature_key:featureKey,enabled:body.enabled});
  }
  if(action==="update-plan-catalog"){
   const planCode=String(body.plan_code||"").trim().toLowerCase();
   if(!/^[a-z0-9][a-z0-9_-]{1,80}$/.test(planCode))return send(res,400,{error:"Choose a valid plan."});
   const found=await db("qscans_plan_catalog?select=*&plan_code=eq."+encodeURIComponent(planCode)+"&limit=1");
   const current=found?.[0];if(!current)return send(res,404,{error:"Plan not found in the QScans catalogue."});
   const patch={updated_by:actor.id,updated_at:new Date().toISOString()};
   if(typeof body.active==="boolean")patch.active=body.active;
   if(body.provider_price_ids&&typeof body.provider_price_ids==="object"&&!Array.isArray(body.provider_price_ids)){
    const stripe=body.provider_price_ids.stripe;
    if(stripe!==undefined&&(!Array.isArray(stripe)||stripe.some(id=>typeof id!=="string"||!/^price_[A-Za-z0-9]+$/.test(id))))return send(res,400,{error:"Enter valid Stripe price IDs."});
    patch.provider_price_ids={...(current.provider_price_ids||{}),...(stripe!==undefined?{stripe}: {})};
   }
   const updated=await db("qscans_plan_catalog?plan_code=eq."+encodeURIComponent(planCode),"PATCH",patch);
   await audit(actor,"plan_catalog_updated",null,{plan_code:planCode,changes:patch});
   return send(res,200,{success:true,plan:updated?.[0]||{...current,...patch}});
  }
  if(action==="create-account"){
   const email=String(body.email||"").trim().toLowerCase(),password=String(body.password||""),displayName=String(body.display_name||"").trim().slice(0,120);
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return send(res,400,{error:"Enter a valid email address."});
   if(password.length<12)return send(res,400,{error:"Set an initial password of at least 12 characters."});
   const created=await authAdmin("users","POST",{email,password,email_confirm:true,user_metadata:{full_name:displayName||email.split("@")[0]}});
   const user=created?.user||created;
   if(!user?.id)throw Object.assign(new Error("Supabase did not return the newly created account."),{status:502});
   await db("qscans_profiles?on_conflict=user_id","POST",{user_id:user.id,display_name:displayName||email.split("@")[0]});
   await audit(actor,"create_account",{id:user?.id,email},{email_confirmed:true});
   return send(res,200,{success:true,user:{id:user?.id,email:user?.email,display_name:displayName}});
  }
  if(action==="suspend-account"||action==="restore-account"){
   const target=await targetById(targetId),suspend=action==="suspend-account";
   await authAdmin("users/"+encodeURIComponent(target.id),"PUT",{ban_duration:suspend?"876000h":"0s",app_metadata:{...(target.app_metadata||{}),qscans_suspended:suspend}});
   let revokedSessions=0;
   if(suspend){const result=await db("rpc/qscans_admin_revoke_sessions","POST",{p_user_id:target.id});revokedSessions=Number(result)||0;}
   await audit(actor,action,{id:target.id,email:target.email},{sessions_revoked:revokedSessions,access_tokens_checked_by_app:true});
   return send(res,200,{success:true,suspended:suspend,sessions_revoked:revokedSessions,message:suspend?"Account suspended. Refresh sessions were revoked; QScans APIs and RLS-protected database and storage access now reject the suspended session.":"Account restored. The user can sign in again."});
  }
  if(action==="update-account"){
   const target=await targetById(targetId),displayName=String(body.display_name||"").trim().slice(0,120),email=String(body.email||"").trim().toLowerCase();
   if(!displayName&&!email)return send(res,400,{error:"Enter a display name or a new email address."});
   const patch={};
   if(displayName)patch.user_metadata={...(target.user_metadata||{}),full_name:displayName};
   if(email&&email!==String(target.email||"").toLowerCase()){
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return send(res,400,{error:"Enter a valid email address."});
    patch.email=email;
    patch.email_confirm=true;
   }
   await authAdmin("users/"+encodeURIComponent(target.id),"PUT",patch);
   if(displayName)await db("qscans_profiles?user_id=eq."+encodeURIComponent(target.id),"PATCH",{display_name:displayName,updated_at:new Date().toISOString()});
   await audit(actor,action,{id:target.id,email:target.email},{display_name:displayName||null,new_email:email||null,email_changed_by_owner:Boolean(email&&email!==String(target.email||"").toLowerCase())});
   return send(res,200,{success:true,email_changed:Boolean(email&&email!==String(target.email||"").toLowerCase())});
  }
  if(action==="audit-maintenance"){
   const enabled=body.enabled===true;
   await audit(actor,"maintenance_mode_changed",null,{enabled});
   return send(res,200,{success:true});
  }
  if(action==="delete-account"){
   const target=await targetById(targetId);
   if(String(body.confirm_email||"").trim().toLowerCase()!==String(target.email||"").toLowerCase())return send(res,400,{error:"The confirmation email does not match the selected account."});
   await audit(actor,action,{id:target.id,email:target.email},{confirmed:true});
   await authAdmin("users/"+encodeURIComponent(target.id),"DELETE");
   return send(res,200,{success:true,deleted:true});
  }
  if(action==="grant-plan"){
   const target=await targetById(targetId),plan=String(body.plan_code||"").trim().toLowerCase(),days=Number(body.days||30);
   if(!["starter","scanner","premium","all_tools_premium","virtual_office"].includes(plan))return send(res,400,{error:"Choose a supported QScans plan."});
   if(!Number.isInteger(days)||days<1||days>3650)return send(res,400,{error:"Plan duration must be between 1 and 3650 days."});
   const start=new Date(),end=new Date(start.getTime()+days*86400000),providerId="qscans-admin:"+target.id;
   const row={user_id:target.id,provider:"admin",provider_customer_id:target.email||null,provider_subscription_id:providerId,product_id:"qscans-admin-"+plan,plan_code:plan,status:"active",current_period_start:start.toISOString(),current_period_end:end.toISOString(),cancel_at_period_end:false,updated_at:start.toISOString()};
   await db("qscans_subscriptions?on_conflict=provider_subscription_id","POST",row);
   await audit(actor,action,{id:target.id,email:target.email},{plan_code:plan,days,expires_at:end.toISOString(),complimentary:true});
   return send(res,200,{success:true,subscription:row});
  }
  if(action==="revoke-plan"){
   const target=await targetById(targetId);
   await db("qscans_subscriptions?provider=eq.admin&provider_subscription_id=eq."+encodeURIComponent("qscans-admin:"+target.id),"DELETE");
   await audit(actor,action,{id:target.id,email:target.email},{complimentary_access_removed:true});
   return send(res,200,{success:true});
  }
  if(action==="revoke-entitlement"){
   const entitlementId=String(body.entitlement_id||"").trim();
   if(!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(entitlementId))return send(res,400,{error:"Select a valid entitlement record."});
   const found=await db("qscans_commercial_entitlements?select=*&id=eq."+encodeURIComponent(entitlementId)+"&limit=1");
   const row=found?.[0];
   if(!row)return send(res,404,{error:"Entitlement record not found."});
   const target=await targetById(String(row.user_id));
   await db("qscans_commercial_entitlements?id=eq."+encodeURIComponent(row.id),"PATCH",{status:"revoked",updated_at:new Date().toISOString(),metadata:{...(row.metadata||{}),revoked_by:actor.id,revoked_at:new Date().toISOString()}});
   await audit(actor,action,{id:target.id,email:target.email},{entitlement_id:row.id,entitlement_code:row.entitlement_code,source_provider:row.source_provider});
   return send(res,200,{success:true});
  }
  if(action==="cancel-subscription"||action==="revoke-subscription"){
   const subscriptionId=String(body.subscription_id||"").trim();
   if(!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(subscriptionId))return send(res,400,{error:"Select a valid subscription record."});
   const found=await db("qscans_subscriptions?select=*&id=eq."+encodeURIComponent(subscriptionId)+"&limit=1");
   const row=found?.[0];
   if(!row)return send(res,404,{error:"Subscription record not found."});
   const target=await targetById(String(row.user_id));
   if(row.provider==="admin"){
    await db("qscans_subscriptions?id=eq."+encodeURIComponent(row.id),"DELETE");
   }else if(row.provider==="stripe"&&row.provider_subscription_id){
    const stripeKey=String(process.env.STRIPE_SECRET_KEY||"").trim();
    if(!stripeKey)throw Object.assign(new Error("Stripe is not configured; no subscription change was made."),{status:503});
    if(action==="cancel-subscription"){
     const form=new URLSearchParams({cancel_at_period_end:"true"});
     const response=await fetch("https://api.stripe.com/v1/subscriptions/"+encodeURIComponent(row.provider_subscription_id),{method:"POST",headers:{Authorization:"Bearer "+stripeKey,"Content-Type":"application/x-www-form-urlencoded"},body:form.toString()});
     const result=await response.json().catch(()=>({}));
     if(!response.ok)throw Object.assign(new Error(result?.error?.message||"Stripe rejected the cancellation request."),{status:502});
     await db("qscans_subscriptions?id=eq."+encodeURIComponent(row.id),"PATCH",{cancel_at_period_end:true,updated_at:new Date().toISOString()});
    }else{
     const response=await fetch("https://api.stripe.com/v1/subscriptions/"+encodeURIComponent(row.provider_subscription_id),{method:"DELETE",headers:{Authorization:"Bearer "+stripeKey}});
     const result=await response.json().catch(()=>({}));
     if(!response.ok)throw Object.assign(new Error(result?.error?.message||"Stripe could not revoke this subscription."),{status:502});
     await db("qscans_subscriptions?id=eq."+encodeURIComponent(row.id),"PATCH",{status:"canceled",cancel_at_period_end:false,updated_at:new Date().toISOString()});
    }
   }else{
    await db("qscans_subscriptions?id=eq."+encodeURIComponent(row.id),"PATCH",{status:"canceled",cancel_at_period_end:false,updated_at:new Date().toISOString()});
   }
   await audit(actor,action,{id:target.id,email:target.email},{subscription_id:row.id,provider:row.provider,plan_code:row.plan_code});
   return send(res,200,{success:true});
  }
  return send(res,400,{error:"Unsupported admin control action."});
 }catch(error){return send(res,Number(error?.status)||500,{error:String(error?.message||"Admin control request failed.").slice(0,320)});}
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

export default async function handler(req,res){
  if(String(req.query?.service||"")==="admin-control") return adminControlService(req,res);
  if(String(req.query?.service||"")==="code") return codeService(req,res);
  if(String(req.query?.service||"")==="email") return emailService(req,res);
  if(String(req.query?.service||"")==="domains") {
    if(req.method!=="POST") return send(res,405,{error:"Method not allowed."});
    return cloudflareDomainService(req,res);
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
