import {send,bodyOf,authenticate,providerToken,providerBase,mobilePrice,savePayment,updatePayment,normalizeZambiaPhone,pawaProvider,uuid,providerError} from "../../lib/payments/shared.js";

export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("pawapay");
  if(!token)return send(res,503,{error:"PawaPay server credentials were not found in the QScans production environment."});
  if(!user.email)return send(res,400,{error:"Your QScans account needs a verified email address before checkout."});
  const plan=body.price_id?await mobilePrice(body.price_id):null;
  if(!plan)throw new Error("Select a valid QScans price.");
  const correspondent=await pawaProvider(body.operator,token);
  const phone=normalizeZambiaPhone(body.phone);
  const reference=uuid();
  const order={
   plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,
   interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,
   product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,
   base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,
   fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",
   phone:phone.msisdn,operator:body.operator,correspondent,checkout_mode:"pawapay",
   channels:["mobile-money"]
  };
  await savePayment("pawapay",reference,user,order,"pending");
  const payload={
   depositId:reference,
   amount:String(plan.amount),
   currency:"ZMW",
   payer:{type:"MMO",accountDetails:{provider:correspondent,phoneNumber:phone.msisdn}},
   clientReferenceId:reference,
   customerMessage:"QScans plan payment",
   metadata:[{orderId:reference},{qscansUserId:user.id}]
  };
  let response,result;
  try{
   response=await fetch(providerBase("pawapay")+"/v2/deposits",{
    method:"POST",
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},
    body:JSON.stringify(payload)
   });
   result=await response.json().catch(()=>({}));
  }catch(networkError){
   return send(res,502,{provider:"pawapay",reference,status:"pending",amount:Number(plan.amount),currency:"ZMW",message:"The deposit request may have reached PawaPay, but its response was interrupted. Check this reference before starting another payment.",error:networkError.message||"PawaPay connection interrupted."});
  }
  if(!response.ok){
   const message=providerError(result);
   return send(res,response.status>=400&&response.status<500?400:502,{provider:"pawapay",reference,status:"pending",error:message,message:"PawaPay did not confirm whether this request was accepted. Check the payment reference before retrying."});
  }
  const providerStatus=String(result.status||"").toUpperCase();
  if(result.depositId&&result.depositId!==reference)return send(res,502,{provider:"pawapay",reference,status:"pending",error:"PawaPay returned a different deposit reference. Contact support before retrying."});
  if(providerStatus==="REJECTED"){
   await updatePayment("pawapay",reference,user,{...order,provider_status:providerStatus,provider_rejection:result.rejectionReason||null},"failed");
   return send(res,400,{provider:"pawapay",reference,status:"failed",error:result.rejectionReason?.rejectionMessage||result.rejectionReason?.rejectionCode||"PawaPay rejected this deposit request."});
  }
  if(!["ACCEPTED","DUPLICATE_IGNORED","SUBMITTED","PENDING"].includes(providerStatus)){
   return send(res,502,{provider:"pawapay",reference,status:"pending",error:providerError(result)});
  }
  return send(res,200,{
   provider:"pawapay",reference,status:"pending",provider_status:providerStatus,
   amount:Number(plan.amount),currency:"ZMW",phone:phone.msisdn,
   message:"PawaPay accepted the deposit request. Approve the payment on your mobile-money phone to complete checkout."
  });
 }catch(error){
  return send(res,error.status||400,{error:error.message||"Could not start PawaPay checkout."});
 }
}
