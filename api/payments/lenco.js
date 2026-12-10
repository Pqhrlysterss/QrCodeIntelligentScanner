import {send,bodyOf,authenticate,providerToken,providerBase,mobilePlan,normalizeZambiaPhone,uuid,savePayment} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("lenco");
  if(!token)return send(res,503,{error:"Lenco server credentials were not found in the QScans Vercel environment."});
  const plan=await mobilePlan(body.plan_code),phone=normalizeZambiaPhone(body.phone),operator=String(body.operator||"").toLowerCase();
  if(!["airtel","mtn","zamtel"].includes(operator))return send(res,400,{error:"Choose Airtel, MTN or Zamtel."});
  const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
  const response=await fetch(providerBase("lenco")+"/collections/mobile-money",{method:"POST",headers:{Authorization:"Bearer "+token,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({amount:Number(plan.amount),reference,phone:phone.local,operator,country:"zm",bearer:"merchant"})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||result.status===false||!result.data?.status)return send(res,502,{error:result.message||"Lenco could not start the mobile-money collection."});
  await savePayment("lenco",reference,user,{plan_code:body.plan_code,plan:plan.plan,period_days:plan.days,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",provider_reference:result.data.lencoReference||null,phone:phone.local,operator,provider_status:result.data.status},"pending");
  return send(res,200,{provider:"lenco",reference,status:result.data.status,amount:plan.amount,currency:"ZMW",message:result.data.status==="pay-offline"?"Approve the payment request on your mobile phone.":"Your Lenco payment request has been created."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start Lenco payment."});}
}