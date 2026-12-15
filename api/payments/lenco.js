import {send,bodyOf,authenticate,providerToken,providerBase,mobilePrice,savePayment,updatePayment,activatePaidPlan,uuid,normalizeZambiaPhone,providerError} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("lenco");
  if(!token)return send(res,503,{error:"Lenco server credentials were not found in the QScans Vercel environment."});
  const plan=body.price_id?await mobilePrice(body.price_id):null;
  if(!plan)throw new Error("Select a valid QScans price.");
  const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
  const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",checkout_mode:body.checkout_mode||"widget"};
  if(body.checkout_mode==="mobile_money"){
   const operator=String(body.operator||"").toLowerCase();
   if(!["airtel","mtn","zamtel"].includes(operator))throw new Error("Choose Airtel, MTN or Zamtel mobile money.");
   const phone=normalizeZambiaPhone(body.phone);
   const paymentOrder={...order,phone:phone.local,msisdn:phone.msisdn,operator,channels:["mobile-money"]};
   await savePayment("lenco",reference,user,paymentOrder,"pending");
   const response=await fetch(providerBase("lenco")+"/collections/mobile-money",{method:"POST",headers:{Authorization:"Bearer "+token,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({amount:Number(plan.amount),reference,phone:phone.local,operator,country:"zm",bearer:"merchant"})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||result.status===false||!result.data){
    await updatePayment("lenco",reference,user,{...paymentOrder,provider_error:providerError(result)},"failed");
    return send(res,response.status>=400&&response.status<500?400:502,{error:providerError(result)});
   }
   const providerStatus=String(result.data.status||"pending").toLowerCase();
   const savedStatus=providerStatus==="failed"?"failed":"pending";
   await updatePayment("lenco",reference,user,{...paymentOrder,lenco_reference:result.data.lencoReference||null,provider_status:providerStatus},savedStatus);
   if(providerStatus==="successful")await activatePaidPlan("lenco",reference,user,paymentOrder);
   return send(res,200,{provider:"lenco",reference,status:providerStatus==="successful"?"successful":providerStatus==="failed"?"failed":"pending",provider_status:providerStatus,amount:plan.amount,currency:"ZMW",message:providerStatus==="pay-offline"?"Payment request sent. Approve it on your phone to complete the purchase.":providerStatus==="successful"?"Lenco payment confirmed.":"Lenco payment request created. Approve it on your phone to complete the purchase."});
  }
  if(body.checkout_mode!=="widget")return send(res,400,{error:"Choose Lenco card checkout or Lenco mobile-money checkout."});
  const widgetOrder={...order,channels:["card"]};
  await savePayment("lenco",reference,user,widgetOrder,"pending");
  return send(res,200,{provider:"lenco",reference,status:"pending",amount:plan.amount,currency:"ZMW",channels:["card"],message:"Opening secure Lenco card checkout."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start Lenco payment."});}
}
