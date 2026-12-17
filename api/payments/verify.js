import {send,bodyOf,authenticate,providerToken,providerTokenCandidates,providerBase,findPayment,updatePayment,activatePaidPlan} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),provider=String(body.provider||"").toLowerCase(),reference=String(body.reference||"");
  if(!["lenco","pawapay"].includes(provider)||!reference)return send(res,400,{error:"A valid payment provider and reference are required."});
  const row=await findPayment(provider,reference,user),payment=row.payload||{};
  if(payment.status==="successful")return send(res,200,{status:"successful",plan:payment.plan,message:payment.purchase_mode==="payment"?"This one-time purchase is already confirmed.":"Payment already verified; your plan is active."});
  if(payment.status==="failed")return send(res,200,{status:"failed",message:"The provider confirmed that this payment failed. No paid access was activated."});
  if(provider==="lenco"){
   const tokens=providerTokenCandidates("lenco");
   if(!tokens.length)return send(res,503,{error:"Lenco server credentials are unavailable. Check the lenco environment variable in Vercel."});
   let response,result,lastAuthError="";
   for(const token of tokens){
    response=await fetch(providerBase("lenco")+"/collections/status/"+encodeURIComponent(reference),{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
    result=await response.json().catch(()=>({}));
    const providerMessage=String(result.message||result.error||"");
    if(response.ok&&result.status!==false)break;
    if((response.status===401||response.status===403||/ip address.*not whitelisted/i.test(providerMessage))&&tokens.indexOf(token)<tokens.length-1){lastAuthError=providerMessage;continue;}
    break;
   }
   if(!response.ok||result.status===false){
    const detail=String(result.message||result.error||lastAuthError||"");
    if(response.status===401||response.status===403){
     return send(res,502,{error:detail||"Lenco rejected API authentication. Check the configured Lenco API credential and merchant environment."});
    }
    return send(res,502,{error:detail||"Lenco payment status could not be retrieved."});
   }
   const data=result.data||result;
   if(data.reference&&String(data.reference)!==reference)return send(res,409,{error:"Lenco returned a different payment reference. Access was not activated."});
   const providerStatus=String(data.status||"").toLowerCase();
   if(providerStatus==="successful"){
    const actual=Number(data.amount),expected=Number(payment.amount),currency=String(data.currency||"").toUpperCase();
    if(!Number.isFinite(actual)||!Number.isFinite(expected)||Math.abs(actual-expected)>0.0001||currency!=="ZMW"||payment.currency!=="ZMW")return send(res,409,{error:"Lenco confirmation amount or currency does not match this QScans order. Access was not activated."});
    await activatePaidPlan(provider,reference,user,payment);
    return send(res,200,{status:"successful",plan:payment.plan,message:payment.purchase_mode==="payment"?"Lenco verified your one-time purchase.":"Lenco verified your payment and your QScans subscription is active."});
   }
   if(providerStatus==="failed"){
    await updatePayment(provider,reference,user,{...payment,provider_status:providerStatus,provider_failure:data.reasonForFailure||null},"failed");
    return send(res,200,{status:"failed",message:"Lenco confirmed that this payment failed. No paid access was activated."});
   }
   return send(res,200,{status:"pending",provider_status:providerStatus||"pending",message:"Lenco is still processing this payment. Do not submit it again; QScans will recheck its status."});
  }
  const token=providerToken(provider);if(!token)return send(res,503,{error:"PawaPay credentials are unavailable on the server."});
  const response=await fetch(providerBase("pawapay")+"/v2/deposits/"+encodeURIComponent(reference),{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
  const result=await response.json().catch(()=>({}));if(!response.ok)return send(res,502,{error:result.errorMessage||"PawaPay payment status could not be retrieved."});
  const data=Array.isArray(result)?result[0]:(result.data||result);
  if(!data)return send(res,404,{error:"PawaPay has no deposit record for this payment reference."});
  const providerStatus=String(data.status||"").toUpperCase();
  const verifiedAmount=String(data.depositedAmount||data.requestedAmount||data.amount||"");
  const verifiedCurrency=String(data.currency||"");
  const expected=Number(payment.amount),actual=Number(verifiedAmount);
  if(providerStatus==="COMPLETED"){
   if(!Number.isFinite(expected)||!Number.isFinite(actual)||Math.abs(actual-expected)>0.0001||verifiedCurrency!=="ZMW"||payment.currency!=="ZMW")return send(res,409,{error:"Provider confirmation amount or currency does not match this QScans order. Access was not activated."});
   await activatePaidPlan(provider,reference,user,payment);
   return send(res,200,{status:"successful",plan:payment.plan,message:payment.purchase_mode==="payment"?"Payment verified. Your one-time QScans purchase has been recorded.":"Payment verified. Your QScans subscription access is active."});
  }
  if(["FAILED","REJECTED","CANCELED","CANCELLED"].includes(providerStatus)){
   await updatePayment(provider,reference,user,{...payment,provider_status:providerStatus},"failed");
   return send(res,200,{status:"failed",message:"The mobile-money payment was not completed. No paid access was activated."});
  }
  return send(res,200,{status:"pending",provider_status:providerStatus,message:"Waiting for mobile-money approval. Please approve the request on your phone."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Payment verification failed."});}
}
