import {send,bodyOf,authenticate,providerToken,providerBase,findPayment,updatePayment,activatePaidPlan} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),provider=String(body.provider||"").toLowerCase(),reference=String(body.reference||"");
  if(!["lenco","pawapay"].includes(provider)||!reference)return send(res,400,{error:"A valid payment provider and reference are required."});
  const token=providerToken(provider);if(!token)return send(res,503,{error:"The selected mobile-money provider credentials are unavailable on the server."});
  const row=await findPayment(provider,reference,user),payment=row.payload||{};
  if(payment.status==="successful")return send(res,200,{status:"successful",plan:payment.plan,message:payment.purchase_mode==="payment"?"This one-time purchase is already confirmed.":"Payment already verified; your plan is active."});
  let providerStatus="",verifiedAmount="",verifiedCurrency="";
  if(provider==="lenco"){
   const response=await fetch(providerBase("lenco")+"/collections/status/"+encodeURIComponent(reference),{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
   const result=await response.json().catch(()=>({}));if(!response.ok||result.status===false||!result.data)return send(res,502,{error:result.message||"Lenco payment status could not be retrieved."});
   providerStatus=String(result.data.status||"").toLowerCase();verifiedAmount=String(result.data.amount||"");verifiedCurrency=String(result.data.currency||"");
  }else{
   const response=await fetch(providerBase("pawapay")+"/v2/deposits/"+encodeURIComponent(reference),{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
   const result=await response.json().catch(()=>({}));if(!response.ok)return send(res,502,{error:result.errorMessage||"PawaPay payment status could not be retrieved."});
   // PawaPay's GET /v2/deposits/{depositId} response is an array.
   const data=Array.isArray(result)?result[0]:(result.data||result);
   if(!data)return send(res,404,{error:"PawaPay has no deposit record for this payment reference."});
   providerStatus=String(data.status||"").toUpperCase();
   verifiedAmount=String(data.depositedAmount||data.requestedAmount||data.amount||"");
   verifiedCurrency=String(data.currency||"");
  }
  const expected=Number(payment.amount),actual=Number(verifiedAmount);
  if(providerStatus==="successful"||providerStatus==="completed"||providerStatus==="COMPLETED"){
   if(!Number.isFinite(expected)||!Number.isFinite(actual)||Math.abs(actual-expected)>0.0001||verifiedCurrency!=="ZMW"||payment.currency!=="ZMW")return send(res,409,{error:"Provider confirmation amount or currency does not match this QScans order. Access was not activated."});
   await activatePaidPlan(provider,reference,user,payment);
   return send(res,200,{status:"successful",plan:payment.plan,message:payment.purchase_mode==="payment"?"Payment verified. Your one-time QScans purchase has been recorded.":"Payment verified. Your QScans subscription access is active."});
  }
  if(["failed","rejected","FAILED","REJECTED","CANCELED","CANCELLED"].includes(providerStatus)){
   await updatePayment(provider,reference,user,{...payment,provider_status:providerStatus},"failed");
   return send(res,200,{status:"failed",message:"The mobile-money payment was not completed. No paid access was activated."});
  }
  return send(res,200,{status:"pending",provider_status:providerStatus,message:"Waiting for mobile-money approval. Please approve the request on your phone."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Payment verification failed."});}
}