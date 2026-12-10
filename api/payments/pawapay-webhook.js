import {send,bodyOf,providerToken,providerBase,findPaymentByReference,activatePaidPlan,updatePayment} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const callback=bodyOf(req),depositId=String(callback.depositId||""),callbackStatus=String(callback.status||"").toUpperCase(),token=providerToken("pawapay");
  if(!depositId||!token)return send(res,400,{error:"PawaPay callback is missing its deposit ID or server verification is unavailable."});
  const row=await findPaymentByReference("pawapay",depositId);
  if(!row)return send(res,200,{received:true,ignored:true});
  const payment=row.payload||{};
  if(payment.status==="successful")return send(res,200,{received:true,duplicate:true});
  // Do not trust the callback body alone: independently retrieve the deposit from PawaPay.
  const response=await fetch(providerBase("pawapay")+"/v2/deposits/"+encodeURIComponent(depositId),{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||result.status!=="FOUND"||!result.data)return send(res,502,{error:"Could not independently verify the PawaPay deposit."});
  const data=result.data,status=String(data.status||"").toUpperCase(),amount=Number(data.amount),expected=Number(payment.amount),currency=String(data.currency||"").toUpperCase();
  if(callbackStatus!==status)return send(res,409,{error:"PawaPay callback status does not match the provider's current deposit status."});
  if(!Number.isFinite(amount)||!Number.isFinite(expected)||Math.abs(amount-expected)>0.0001||currency!=="ZMW"||payment.currency!=="ZMW")return send(res,409,{error:"PawaPay deposit amount or currency does not match the saved QScans order."});
  const user={id:row.user_id};
  if(status==="COMPLETED"){
   await activatePaidPlan("pawapay",depositId,user,payment);
   return send(res,200,{received:true,activated:true});
  }
  if(status==="FAILED"){
   await updatePayment("pawapay",depositId,user,{...payment,provider_status:status,provider_failure:data.failureReason||null},"failed");
   return send(res,200,{received:true,failed:true});
  }
  return send(res,200,{received:true,ignored:true});
 }catch(error){return send(res,500,{error:error.message||"PawaPay callback processing failed."});}
}