import {send,bodyOf,authenticate,providerToken,providerBase,mobilePlan,normalizeZambiaPhone,uuid,savePayment,updatePayment,pawaProvider} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("pawapay");
  if(!token)return send(res,503,{error:"PawaPay server credentials were not found in the QScans Vercel environment."});
  const plan=await mobilePlan(body.plan_code),phone=normalizeZambiaPhone(body.phone),operator=String(body.operator||"").toLowerCase();
  if(!["airtel","mtn","zamtel"].includes(operator))return send(res,400,{error:"Choose Airtel, MTN or Zamtel."});
  const provider=await pawaProvider(operator,token);
  const depositId=uuid(),reference="qscans-"+user.id+"-"+uuid();
  const order={plan_code:body.plan_code,plan:plan.plan,period_days:plan.days,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",client_reference:reference,phone:phone.msisdn,operator,provider,provider_status:"INITIATED"};
  await savePayment("pawapay",depositId,user,order,"pending");
  const payload={depositId,amount:plan.amount,currency:"ZMW",country:"ZMB",payer:{type:"MMO",accountDetails:{provider,phoneNumber:phone.msisdn}},customerMessage:"QScans plan payment",clientReferenceId:reference,metadata:[{fieldName:"application",fieldValue:"QScans"},{fieldName:"userId",fieldValue:user.id},{fieldName:"planCode",fieldValue:body.plan_code},{fieldName:"priceId",fieldValue:plan.priceId},{fieldName:"provider",fieldValue:"pawapay"}]};
  const response=await fetch(providerBase("pawapay")+"/v2/deposits",{method:"POST",headers:{Authorization:"Bearer "+token,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify(payload)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!["ACCEPTED","DUPLICATE_IGNORED"].includes(result.status)){
   await updatePayment("pawapay",depositId,user,{...order,provider_status:result.status||"REJECTED",failure_reason:result.failureReason||result.message||"PawaPay rejected the deposit."},"failed");
   return send(res,502,{error:result.failureReason?.failureMessage||result.message||"PawaPay could not accept the mobile-money deposit."});
  }
  await updatePayment("pawapay",depositId,user,{...order,provider_status:result.status},"pending");
  return send(res,200,{provider:"pawapay",reference:depositId,status:result.status,amount:plan.amount,currency:"ZMW",message:"PawaPay accepted the deposit request. Approve it on your mobile phone."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start PawaPay payment."});}
}