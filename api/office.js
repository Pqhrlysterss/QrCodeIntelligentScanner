import {send,bodyOf,authenticate} from "../lib/payments/shared.js";
import {tools,onlyofficeTools} from "../lib/office-tools-catalog.js";

async function adminConfig(user){
 const url=(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||"").replace(/\/$/,""),key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error("Admin inbox is not configured.");
 const r=await fetch(url+"/rest/v1/qscans_legacy_users?email=eq."+encodeURIComponent(user.email||"")+"&select=legacy_role&limit=1",{headers:{apikey:key,Authorization:"Bearer "+key}});
 if(!r.ok)throw new Error("Admin permission lookup failed.");
 const rows=await r.json(),configured=String(process.env.QSCANS_ADMIN_EMAIL||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
 const emailAllowed=configured.includes(String(user.email||"").toLowerCase());
 return emailAllowed||String(rows[0]?.legacy_role||"").toLowerCase()==="admin"?{url,key}:null;
}
async function adminInbox(req,res,user){
 if(req.method!=="GET")return send(res,405,{error:"Method not allowed."});
 const cfg=await adminConfig(user);if(!cfg)return send(res,403,{error:"Admin access required."});
 const id=String(req.query?.document_id||"");
 if(id){
  const r=await fetch(cfg.url+"/rest/v1/qscans_office_documents?id=eq."+encodeURIComponent(id)+"&select=id,file_path,file_name",{headers:{apikey:cfg.key,Authorization:"Bearer "+cfg.key}});
  if(!r.ok)throw new Error("Document record could not be loaded.");
  const row=(await r.json())[0];if(!row)return send(res,404,{error:"Document not found."});
  const s=await fetch(cfg.url+"/storage/v1/object/sign/qscans-office-documents/"+row.file_path,{method:"POST",headers:{apikey:cfg.key,Authorization:"Bearer "+cfg.key,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:300})});
  const data=await s.json();if(!s.ok)throw new Error("Could not create secure download.");
  return send(res,200,{url:cfg.url+"/storage/v1"+data.signedURL});
 }
 const r=await fetch(cfg.url+"/rest/v1/qscans_office_documents?select=id,user_id,office_id,document_type,file_name,file_size,status,created_at,admin_note&order=created_at.desc&limit=100",{headers:{apikey:cfg.key,Authorization:"Bearer "+cfg.key}});
 if(!r.ok)throw new Error("Admin inbox could not be loaded.");
 return send(res,200,{documents:await r.json()});
}
async function documentNotification(req,res,user){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 const id=String(bodyOf(req).document_id||"");
 if(!/^[0-9a-f-]{36}$/i.test(id))return send(res,400,{error:"Valid document submission required."});
 const url=(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||"").replace(/\/$/,""),key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error("Admin document inbox is not configured.");
 const r=await fetch(url+"/rest/v1/qscans_office_documents?id=eq."+encodeURIComponent(id)+"&user_id=eq."+encodeURIComponent(user.id)+"&select=id,file_name,document_type,file_size,created_at",{headers:{apikey:key,Authorization:"Bearer "+key}});
 if(!r.ok)throw new Error("Document submission could not be verified.");
 const doc=(await r.json())[0];if(!doc)return send(res,404,{error:"Document not found for this account."});
 const to=String(process.env.QSCANS_ADMIN_EMAIL||"").split(",").map(x=>x.trim()).filter(Boolean),apiKey=process.env.RESEND_API_KEY;
 if(!to.length||!apiKey)return send(res,200,{accepted:true,email_sent:false});
 const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.QSCANS_EMAIL_FROM||"QScans <notifications@qscans.top>",to,subject:"New QScans office document submission",text:"A document was submitted for review.\nAccount: "+(user.email||user.id)+"\nFile: "+doc.file_name+"\nCategory: "+doc.document_type+"\nSign in to the QScans Admin Inbox to review and download it securely. The file is not attached to this email."})});
 const data=await mail.json().catch(()=>({}));if(!mail.ok)return send(res,502,{accepted:true,email_sent:false,error:data.message||"Email provider rejected notification."});
 return send(res,200,{accepted:true,email_sent:true});
}
export default async function handler(req,res){
 try{
  const action=String(req.query?.action||"");
  if(action==="tools"){
   if(req.method!=="GET")return send(res,405,{error:"Method not allowed."});
   const onlyOffice=String(req.query?.catalog||"").toLowerCase()==="onlyoffice";
   res.setHeader("Cache-Control",onlyOffice?"public, s-maxage=300, stale-while-revalidate=900":"public, s-maxage=60, stale-while-revalidate=300");
   const list=onlyOffice?onlyofficeTools:tools;
   return send(res,200,{success:true,source:onlyOffice?"ONLYOFFICE official product and developer documentation":"qscans-office-tools-api",source_url:onlyOffice?"https://www.onlyoffice.com/docs":undefined,updated_at:new Date().toISOString(),count:list.length,tools:list});
  }
  const user=await authenticate(req);
  if(action==="admin-inbox")return await adminInbox(req,res,user);
  if(action==="document-notification")return await documentNotification(req,res,user);
  return send(res,404,{error:"Unknown office action."});
 }catch(e){return send(res,e.status||500,{error:e.message||"Office request failed."});}
}