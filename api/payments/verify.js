import {send,bodyOf,authenticate,providerToken,providerTokenCandidates,providerBase,findPayment,updatePayment,activatePaidPlan} from "../../lib/payments/shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),provider=String(body.provider||"").toLowerCase(),reference=String(body.reference||"");
  if(!["lenco","pawapay"].includes(provider)||!reference)return send(res,400,{error:"A valid payment provider and reference are required."});
  const row=await findPayment(provider,reference,user),payment=row.payload||{};
  if(payment.status==="successful")return send(res,200,{status:"successful",plan:payment.plan,message:payment.purchase_mode==="payment"?"This one-time purchase is already confirmed.":"Payment already verified; your plan is active."});
  if(payment.status==="failed")return send(res,200,{status:"failed",message:"The provider confirmed that this payment failed. No paid access was activated."});
  if(provider==="lenco"){
   const token=providerToken("lenco");
   if(!token)return send(res,503,{error:"Lenco server credentials are not configured. The payment remains pending and no access was activated."});
   const response=await fetch(providerBase("lenco")+"/collections/status/"+encodeURIComponent(reference),{
    headers:{Authorization:"Bearer "+token,Accept:"application/json"}
   });
   const result=await response.json().catch(()=>({}));
   if(!response.ok)return send(res,502,{error:result?.message||result?.error?.message||"Lenco could not verify this payment reference. No access was activated."});
   const data=result?.data||result;
   const providerStatus=String(data?.status||"").toLowerCase();
   if(data?.reference&&String(data.reference)!==reference)return send(res,409,{error:"Lenco returned a different payment reference. No access was activated."});
   if(providerStatus==="successful"){
    const actual=Number(data.amount),expected=Number(payment.amount),currency=String(data.currency||"").toUpperCase();
    if(!Number.isFinite(actual)||!Number.isFinite(expected)||Math.abs(actual-expected)>0.0001||currency!=="ZMW"||String(payment.currency||"").toUpperCase()!=="ZMW")return send(res,409,{error:"Lenco's confirmed amount or currency does not match this QScans order. No access was activated."});
    await activatePaidPlan("lenco",reference,user,payment);
    return send(res,200,{status:"successful",plan:payment.plan,message:payment.purchase_mode==="payment"?"Lenco verified the payment. Your one-time purchase has been recorded.":"Lenco verified the payment. Your QScans subscription is now active."});
   }
   if(["failed","rejected","cancelled","canceled"].includes(providerStatus)){
    await updatePayment("lenco",reference,user,{...payment,provider_status:providerStatus,provider_failure:data?.reasonForFailure||null},"failed");
    return send(res,200,{status:"failed",provider_status:providerStatus,message:"Lenco confirmed that the payment did not complete. No paid access was activated."});
   }
   return send(res,200,{status:"pending",provider_status:providerStatus||"pending",message:"Lenco has not confirmed the payment yet. Check again shortly; do not submit another payment."});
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
