import {send,providerToken,providerBase,findPaymentByReference,activatePaidPlan,updatePayment} from "../../lib/payments/shared.js";

export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const body=typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});
  const reference=String(body.depositId||body.deposit_id||body.reference||"").trim();
  if(!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(reference))return send(res,400,{error:"PawaPay callback is missing a valid deposit reference."});
  const row=await findPaymentByReference("pawapay",reference);
  if(!row)return send(res,200,{received:true,ignored:true});
  const payment=row.payload||{};
  if(payment.status==="successful")return send(res,200,{received:true,duplicate:true});
  const token=providerToken("pawapay");
  if(!token)return send(res,503,{error:"PawaPay server credentials are unavailable."});

  // Treat the callback only as a notification. Fetch the authoritative deposit
  // from PawaPay before changing any QScans subscription or entitlement.
  const response=await fetch(providerBase("pawapay")+"/v2/deposits/"+encodeURIComponent(reference),{
   headers:{Authorization:"Bearer "+token,Accept:"application/json"}
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)return send(res,502,{error:result.errorMessage||"PawaPay could not verify the callback deposit."});
  const data=Array.isArray(result)?result[0]:(result.data||result);
  if(!data||String(data.depositId||reference)!==reference)return send(res,409,{error:"PawaPay deposit reference did not match the saved order."});
  const status=String(data.status||"").toUpperCase();
  const amount=Number(data.depositedAmount||data.requestedAmount||data.amount);
  const expected=Number(payment.amount);
  const currency=String(data.currency||"").toUpperCase();
  if(status==="COMPLETED"){
   if(!Number.isFinite(amount)||!Number.isFinite(expected)||Math.abs(amount-expected)>0.0001||currency!=="ZMW"||String(payment.currency||"").toUpperCase()!=="ZMW"){
    return send(res,409,{error:"PawaPay confirmed amount or currency does not match the saved QScans order. Access was not activated."});
   }
   await activatePaidPlan("pawapay",reference,{id:row.user_id},payment);
   return send(res,200,{received:true,activated:true});
  }
  if(["FAILED","REJECTED","CANCELLED","CANCELED"].includes(status)){
   await updatePayment("pawapay",reference,{id:row.user_id},{...payment,provider_status:status},"failed");
   return send(res,200,{received:true,failed:true});
  }
  return send(res,200,{received:true,pending:true,provider_status:status||"UNKNOWN"});
 }catch(error){
  return send(res,500,{error:error.message||"PawaPay callback processing failed."});
 }
}
