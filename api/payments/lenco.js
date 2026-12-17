import {send,bodyOf,authenticate,providerToken,providerTokenCandidates,mobilePrice,savePayment,updatePayment,uuid,normalizeZambiaPhone,providerBase} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),tokens=providerTokenCandidates("lenco");
  if(!tokens.length)return send(res,503,{error:"Lenco server credentials were not found in the QScans Vercel environment."});
  if(body.checkout_mode==="mobile-money"){
   if(!user.email)return send(res,400,{error:"Your QScans account needs a verified email address before checkout."});
   const operator=String(body.operator||"").toLowerCase();
   if(!["airtel","mtn","zamtel"].includes(operator))return send(res,400,{error:"Choose Airtel Money, MTN Mobile Money or Zamtel Kwacha."});
   const phone=normalizeZambiaPhone(body.phone),plan=body.price_id?await mobilePrice(body.price_id):null;
   if(!plan)throw new Error("Select a valid QScans price.");
   const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
   const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",phone:phone.msisdn,operator,checkout_mode:"mobile-money",channels:["mobile-money"]};
   await savePayment("lenco",reference,user,order,"pending");
   let response,result,lastAuthError="";
   try{
    for(const token of tokens){
     response=await fetch(providerBase("lenco")+"/collections/mobile-money",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({amount:Number(plan.amount),reference,phone:phone.local,operator,country:"zm",bearer:"merchant"})});
     result=await response.json().catch(()=>({}));
     const providerMessage=String(result.message||result.error||"");
     if(response.ok&&result.status!==false)break;
     if((response.status===401||response.status===403||/ip address.*not whitelisted/i.test(providerMessage))&&tokens.indexOf(token)<tokens.length-1){lastAuthError=providerMessage;continue;}
     break;
    }
   }catch(networkError){
    return send(res,502,{provider:"lenco",reference,status:"pending",amount:Number(plan.amount),currency:"ZMW",message:"Lenco may have received the request, but the response was interrupted. Check payment status before retrying.",error:networkError.message||"Lenco connection interrupted."});
   }
   if(!response.ok||result.status===false){
    const message=String(result.message||result.error||lastAuthError||"Lenco did not accept the mobile-money request.");
    await updatePayment("lenco",reference,user,{...order,provider_error:message},"failed");
    return send(res,response.status>=500?502:400,{provider:"lenco",reference,status:"failed",error:message});
   }
   const data=result.data||result,providerStatus=String(data.status||"").toLowerCase();
   if(data.reference&&String(data.reference)!==reference)return send(res,502,{provider:"lenco",reference,status:"pending",error:"Lenco returned a different payment reference. Contact support before retrying."});
   if(providerStatus==="failed"){
    await updatePayment("lenco",reference,user,{...order,provider_status:providerStatus,provider_failure:data.reasonForFailure||null},"failed");
    return send(res,400,{provider:"lenco",reference,status:"failed",error:data.reasonForFailure||"Lenco rejected this mobile-money payment."});
   }
   if(!["pending","pay-offline","successful"].includes(providerStatus))return send(res,502,{provider:"lenco",reference,status:"pending",error:result.message||"Lenco returned an unexpected collection status."});
   return send(res,200,{provider:"lenco",reference,status:"pending",provider_status:providerStatus,amount:Number(plan.amount),currency:"ZMW",message:providerStatus==="successful"?"Lenco received the payment. QScans is verifying it.":"Approve the Lenco payment request on your mobile phone to complete checkout."});
  }
  if(body.checkout_mode!=="widget")return send(res,400,{error:"Choose Lenco mobile money or the secure card checkout."});
  if(!user.email)return send(res,400,{error:"Your QScans account needs a verified email address before checkout."});
  const plan=body.price_id?await mobilePrice(body.price_id):null;
  if(!plan)throw new Error("Select a valid QScans price.");
  const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
  const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",checkout_mode:"widget",channels:["card","mobile-money"]};
  await savePayment("lenco",reference,user,order,"pending");
  return send(res,200,{provider:"lenco",reference,status:"pending",email:user.email,amount:Number(plan.amount),currency:"ZMW",channels:["card","mobile-money"],label:"QScans - "+(plan.productName||"Subscription"),message:"Secure Lenco checkout is ready."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start Lenco checkout."});}
}
