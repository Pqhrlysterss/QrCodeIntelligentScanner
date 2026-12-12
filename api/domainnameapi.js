import { randomUUID } from "node:crypto";

function send(res,status,body){res.status(status).setHeader("Content-Type","application/json");res.end(JSON.stringify(body));}
async function authenticate(req){
 const auth=req.headers.authorization||"";
 const token=auth.startsWith("Bearer ")?auth.slice(7):"";
 if(!token)throw Object.assign(new Error("Please sign in to use domain services."),{status:401});
 const url=process.env.VITE_SUPABASE_URL||process.env.SUPABASE_URL;
 const anon=process.env.VITE_SUPABASE_ANON_KEY||process.env.SUPABASE_ANON_KEY;
 if(!url||!anon)throw Object.assign(new Error("QScans authentication is not configured."),{status:503});
 const response=await fetch(url.replace(/\/$/,"")+"/auth/v1/user",{headers:{apikey:anon,Authorization:"Bearer "+token}});
 const user=await response.json();
 if(!response.ok||!user?.id)throw Object.assign(new Error("Your session is invalid or expired. Sign in again."),{status:401});
 return user;
}
function credentials(){
 const key=process.env.DOMAINNAMEAPI_API_KEY;
 const reseller=process.env.resellerid;
 if(!key||!reseller)throw Object.assign(new Error("Domain Name API credentials are missing from the QScans server configuration."),{status:503});
 return {key,reseller};
}
async function dna(path,method="GET",body){
 const {key,reseller}=credentials();
 const headers={"X-API-KEY":key,"__reseller":reseller,"X-Correlation-ID":"qscans-"+randomUUID()};
 if(body)headers["Content-Type"]="application/json";
 const response=await fetch("https://api.domainresellerapi.com/api/v1"+path,{method,headers,body:body?JSON.stringify(body):undefined});
 const raw=await response.text();let data={};
 try{data=raw?JSON.parse(raw):{};}catch{data={message:raw.slice(0,500)};}
 if(!response.ok)throw Object.assign(new Error(data?.message||data?.error?.message||data?.error||"Domain Name API request failed."),{status:response.status>=500?502:response.status,details:data});
 return data;
}
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 const origin=req.headers.origin;
 if(origin&&!["https://www.qscans.top","https://qscans.top"].includes(origin))return send(res,403,{error:"Origin not allowed."});
 try{
  await authenticate(req);
  const body=typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});
  const action=String(body.action||"search");
  if(action==="search"){
   const domainName=String(body.domainName||"").trim().toLowerCase();
   if(domainName.length>253||!/^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domainName))return send(res,400,{error:"Enter a valid full domain name, such as yourbrand.com."});
   const data=await dna("/domains/search","POST",{domainName});
   return send(res,200,{success:true,domainName,info:data.info||data.data?.info||data.data||data});
  }
  if(action==="bulk-search"){
   const domains=Array.isArray(body.domains)?body.domains.slice(0,30).map(x=>String(x||"").trim().toLowerCase()):[];
   if(!domains.length||domains.some(x=>!x||x.length>253||!x.includes(".")))return send(res,400,{error:"Provide between 1 and 30 full domain names."});
   const data=await dna("/domains/bulk-search","POST",{domains});
   return send(res,200,{success:true,results:data});
  }
  if(action==="tlds"){
   const filterText=String(body.filterText||"").trim().slice(0,80);
   const data=await dna("/products/tlds"+(filterText?"?filterText="+encodeURIComponent(filterText):""));
   return send(res,200,{success:true,results:data});
  }
  if(action==="renew-check"){
   const domainName=String(body.domainName||"").trim().toLowerCase();
   if(!domainName.includes("."))return send(res,400,{error:"Enter a valid domain name."});
   const period=Math.max(1,Math.min(10,Number(body.period)||1));
   const data=await dna("/domains/renew/check","POST",{domainName,period});
   return send(res,200,{success:true,domainName,quote:data});
  }
  return send(res,400,{error:"Unsupported domain service action."});
 }catch(error){
  const status=Number(error?.status)||500;
  const message=status===401||status===403?error.message:(status>=500?"Domain Name API is temporarily unavailable. Please try again.":error.message);
  return send(res,status,{error:message,details:status>=500?undefined:error.details});
 }
}
