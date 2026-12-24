import {send,stripePlanCatalog} from "../../lib/payments/shared.js";
export default async function handler(req,res){
 if(req.method!=="GET")return send(res,405,{error:"Method not allowed."});
 try{
  const plans=await stripePlanCatalog();
  res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=600");
  return send(res,200,{source:"stripe_live_catalog",plans});
 }catch(error){return send(res,error.status||503,{error:error.message||"The live Stripe plan catalogue is temporarily unavailable."});}
}