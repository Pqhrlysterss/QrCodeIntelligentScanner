import {send,bodyOf,authenticate,providerToken,providerBase,mobilePrice,mobilePlan,normalizeZambiaPhone,uuid,savePayment,updatePayment} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("lenco");
  if(!token)return send(res,503,{error:"Lenco server credentials were not found in the QScans Vercel environment."});
  const plan=body.price_id?await mobilePrice(body.price_id):await mobilePlan(body.plan_code);
  if(body.checkout_mode==="widget"){
   const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
   const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",checkout_mode:"widget"};
   await savePayment("lenco",reference,user,order,"pending");
   return send(res,200,{provider:"lenco",reference,status:"pending",amount:plan.amount,currency:"ZMW",message:"Opening secure Lenco checkout."});
  }
  const phone=normalizeZambiaPhone(body.phone),operator=String(body.operator||"").toLowerCase();
  if(!["airtel","mtn","zamtel"].includes(operator))return send(res,400,{error:"Choose Airtel, MTN or Zamtel."});
  const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
  const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",phone:phone.local,operator};
  // Persist the order before requesting a wallet charge, so an unrecorded payment can never be initiated.
  await savePayment("lenco",reference,user,order,"pending");
  const response=await fetch(providerBase("lenco")+"/collections/mobile-money",{method:"POST",headers:{Authorization:"Bearer "+token,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({amount:Number(plan.amount),reference,phone:phone.local,operator,country:"zm",bearer:"merchant",metadata:{application:"QScans",user_id:user.id,plan_code:plan.plan,price_id:plan.priceId,purchase_mode:plan.mode}})});
  const rawResponse=await response.text();
  let result={};
  try{result=rawResponse?JSON.parse(rawResponse):{};}catch{result={rawResponse:rawResponse.slice(0,1000)};}
  if(!response.ok||result.status===false||!result.data?.status){
   const providerMessage=String(result.message||result.data?.reasonForFailure||result.error||result.errorMessage||result.rawResponse||"Lenco rejected the collection request.");
   const ipWhitelistFailure=/IP Address is not whitelisted/i.test(providerMessage);
   const customerMessage=ipWhitelistFailure
    ?"Lenco rejected this payment because the outbound IP used by the QScans production server is not on the merchant allowlist. The IP currently registered with Lenco does not match the actual Vercel server egress IP. A stable Vercel Static IP or Lenco-approved Vercel egress range must be allowlisted before collections can work."
    :providerMessage;
   console.error("[lenco-collection-rejected]",JSON.stringify({httpStatus:response.status,providerStatus:result.status??null,errorCode:result.errorCode||null,message:providerMessage.slice(0,500),reference}));
   await updatePayment("lenco",reference,user,{...order,provider_status:"failed",failure_reason:customerMessage,provider_http_status:response.status,provider_error_code:result.errorCode||null}, "failed");
   return send(res,502,{error:customerMessage,code:ipWhitelistFailure?"LENCO_IP_NOT_WHITELISTED":"LENCO_COLLECTION_REJECTED",providerStatus:response.status,providerCode:result.errorCode||null});
  }
  await updatePayment("lenco",reference,user,{...order,provider_reference:result.data.lencoReference||null,provider_status:result.data.status},"pending");
  return send(res,200,{provider:"lenco",reference,status:result.data.status,amount:plan.amount,currency:"ZMW",message:result.data.status==="pay-offline"?"Approve the payment request on your mobile phone.":"Your Lenco payment request has been created."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start Lenco payment."});}
}