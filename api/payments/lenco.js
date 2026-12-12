import {send,bodyOf,authenticate,providerToken,providerBase,mobilePrice,savePayment,updatePayment,uuid,normalizeZambiaPhone,providerError} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("lenco");
  if(!token)return send(res,503,{error:"Lenco server credentials were not found in the QScans Vercel environment."});
  const plan=body.price_id?await mobilePrice(body.price_id):null;
  if(!plan)throw new Error("Select a valid QScans price.");
  const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
  if(body.checkout_mode==="mobile-money"){
   const operator=String(body.operator||"").toLowerCase();
   if(!["mtn","airtel","zamtel"].includes(operator))return send(res,400,{error:"Choose MTN, Airtel or Zamtel for Lenco Zambia mobile money."});
   const phone=normalizeZambiaPhone(body.phone);
   const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",checkout_mode:"mobile-money",phone:phone.msisdn,operator,channels:["mobile-money"]};
   await savePayment("lenco",reference,user,order,"pending");
   const response=await fetch(providerBase("lenco")+"/collections/mobile-money",{method:"POST",headers:{Authorization:"Bearer "+token,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({amount:Number(plan.amount),reference,phone:phone.msisdn,operator,country:"zm",bearer:"merchant"})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||result.status===false||!result.data){
    const reason=providerError(result);
    await updatePayment("lenco",reference,user,{...order,provider_status:"failed",failure_reason:reason},"failed");
    return send(res,502,{error:reason,code:"LENCO_MOBILE_MONEY_REJECTED"});
   }
   const providerStatus=String(result.data.status||"pending").toLowerCase();
   const providerReference=String(result.data.reference||reference);
   if(providerReference!==reference){
    await updatePayment("lenco",reference,user,{...order,provider_reference:providerReference,provider_status:providerStatus},"pending");
   }else{
    await updatePayment("lenco",reference,user,{...order,provider_status:providerStatus},"pending");
   }
   return send(res,200,{provider:"lenco",reference,providerReference,status:providerStatus,amount:plan.amount,currency:"ZMW",operator,message:providerStatus==="pay-offline"?"Lenco sent a payment approval request. Approve it on your "+operator.toUpperCase()+" phone.":"Lenco received your mobile-money payment request. Follow the prompt on your phone."});
  }
  if(body.checkout_mode!=="widget")return send(res,400,{error:"Choose Lenco card checkout or Lenco mobile-money checkout."});
  const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",checkout_mode:"widget",channels:["card"]};
  await savePayment("lenco",reference,user,order,"pending");
  return send(res,200,{provider:"lenco",reference,status:"pending",amount:plan.amount,currency:"ZMW",channels:["card"],message:"Opening secure Lenco card checkout."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start Lenco payment."});}
}
