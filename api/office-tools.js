const json=(res,status,data)=>{res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store, max-age=0");res.end(JSON.stringify(data));};
export default async function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return json(res,405,{error:"Method not allowed."});}
 const configuredUrl=String(process.env.ONLYOFFICE_DOCS_URL||"").trim();
 const jwtConfigured=Boolean(String(process.env.ONLYOFFICE_JWT_SECRET||"").trim());
 if(!configuredUrl)return json(res,200,{configured:false,reachable:false,jwtConfigured:false,provider:"ONLYOFFICE Docs API",message:"ONLYOFFICE_DOCS_URL is not configured."});
 let base;
 try{
  base=new URL(configuredUrl);
  if(base.protocol!=="https:"&&base.hostname!=="localhost"&&base.hostname!=="127.0.0.1")throw new Error("The ONLYOFFICE Docs server URL must use HTTPS.");
 }catch(error){return json(res,200,{configured:true,reachable:false,jwtConfigured,provider:"ONLYOFFICE Docs API",message:error.message||"Invalid ONLYOFFICE_DOCS_URL."});}
 try{
  const health=new URL("/healthcheck",base);
  const response=await fetch(health,{headers:{Accept:"text/plain"},signal:AbortSignal.timeout(8000)});
  const body=(await response.text()).trim();
  const reachable=response.ok&&(/^true$/i.test(body)||/^ok$/i.test(body)||body.length===0);
  return json(res,200,{configured:true,reachable,jwtConfigured,provider:"ONLYOFFICE Docs API",serverOrigin:base.origin,message:reachable?"ONLYOFFICE Docs health check succeeded.":"The Docs server health check did not return a healthy response."});
 }catch(error){
  return json(res,200,{configured:true,reachable:false,jwtConfigured,provider:"ONLYOFFICE Docs API",message:error?.name==="TimeoutError"?"The Docs server health check timed out.":"Could not reach the configured ONLYOFFICE Docs server."});
 }
}
