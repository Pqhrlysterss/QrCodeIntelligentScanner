import {send,bodyOf,authenticate,providerToken,providerBase,mobilePlan,normalizeZambiaPhone,uuid,savePayment} from "./_shared.js";
const correspondents={airtel:"AIRTEL_OAPI_ZMB",mtn:"MTN_MOMO_ZMB",zamtel:"ZAMTEL_ZMB"};
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("pawapay");
  if(!token)return send(res,503,{error:"PawaPay server credentials were not found in the QScans Vercel environment."});
  const plan=await mobilePlan(body.plan_code),phone=normalizeZambiaPhone(body.phone),operator=String(body.operator||"").toLowerCase(),correspondent=correspondents[operator];
  if(!correspondent)return send(res,400,{error:"Choose Airtel, MTN or Zamtel."});
  const depositId=uuid(),reference="qscans-"+user.id+"-"+uuid();
  const response=await fetch(providerBase("pawapay")+"/v2/deposits",{method:"POST",headers:{Authorization:"Bearer "+token,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({depositId,amount:plan.amount,currency:"ZMW",payer:{type:"MMO",accountDetails:{provider:correspondent,phoneNumber:phone.msisdn}},customerMessage:"QScans plan payment",clientReferenceId:reference,metadata:[{userId:user.id},{planCode:body.plan_code}]})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.status||result.status==="REJECTED")return send(res,502,{error:result.errorMessage||result.message||"PawaPay could not start the mobile-money deposit."});
  await savePayment("pawapay",depositId,user,{plan_code:body.plan_code,plan:plan.plan,period_days:plan.days,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",client_reference:reference,phone:phone.msisdn,operator,correspondent,provider_status:result.status},"pending");
  return send(res,200,{provider:"pawapay",reference:depositId,status:result.status,amount:plan.amount,currency:"ZMW",message:"Approve the PawaPay payment request on your mobile phone."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start PawaPay payment."});}
}