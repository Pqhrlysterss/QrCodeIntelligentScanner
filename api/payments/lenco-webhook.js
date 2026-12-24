import {createHash,createHmac,timingSafeEqual} from "node:crypto";
import {send,providerToken,providerTokenCandidates,providerBase,findPaymentByReference,activatePaidPlan,updatePayment} from "../../lib/payments/shared.js";
export const config={api:{bodyParser:false}};
async function rawBody(req){const chunks=[];for await(const chunk of req)chunks.push(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk));return Buffer.concat(chunks);}
function safeEqualHex(a,b){if(!/^[a-f0-9]+$/i.test(a)||!/^[a-f0-9]+$/i.test(b)||a.length!==b.length)return false;return timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));}
async function handlePawaPayCallback(req,res){
 try{
  const raw=await rawBody(req),body=JSON.parse(raw.toString("utf8")||"{}");
  const reference=String(body.depositId||body.deposit_id||body.reference||"").trim();
  if(!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(reference))return send(res,400,{error:"PawaPay callback is missing a valid deposit reference."});
  const row=await findPaymentByReference("pawapay",reference);
  if(!row)return send(res,200,{received:true,ignored:true});
  const payment=row.payload||{};
  if(payment.status==="successful")return send(res,200,{received:true,duplicate:true});
  const token=providerToken("pawapay");
  if(!token)return send(res,503,{error:"PawaPay server credentials are unavailable."});
  // Treat the callback only as a notification; verify the final deposit with PawaPay.
  const response=await fetch(providerBase("pawapay")+"/v2/deposits/"+encodeURIComponent(reference),{
   headers:{Authorization:"Bearer "+token,Accept:"application/json"}
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)return send(res,502,{error:result.errorMessage||"PawaPay could not verify the callback deposit."});
  const data=Array.isArray(result)?result[0]:(result.data||result);
  if(!data||String(data.depositId||reference)!==reference)return send(res,409,{error:"PawaPay deposit reference did not match the saved order."});
  const status=String(data.status||"").toUpperCase();
  const amount=Number(data.depositedAmount||data.requestedAmount||data.amount),expected=Number(payment.amount);
  const currency=String(data.currency||"").toUpperCase();
  if(status==="COMPLETED"){
   if(!Number.isFinite(amount)||!Number.isFinite(expected)||Math.abs(amount-expected)>0.0001||currency!=="ZMW"||String(payment.currency||"").toUpperCase()!=="ZMW")return send(res,409,{error:"PawaPay confirmed amount or currency does not match the saved QScans order. Access was not activated."});
   await activatePaidPlan("pawapay",reference,{id:row.user_id},payment);
   return send(res,200,{received:true,activated:true});
  }
  if(["FAILED","REJECTED","CANCELLED","CANCELED"].includes(status)){
   await updatePayment("pawapay",reference,{id:row.user_id},{...payment,provider_status:status},"failed");
   return send(res,200,{received:true,failed:true});
  }
  return send(res,200,{received:true,pending:true,provider_status:status||"UNKNOWN"});
 }catch(error){return send(res,500,{error:error.message||"PawaPay callback processing failed."});}
}
export default async function handler(req,res){
 if(req.method==="GET"||req.method==="HEAD"){const pawa=String(req.query?.provider||"").toLowerCase()==="pawapay";return send(res,200,{ok:true,service:pawa?"QScans PawaPay callback":"QScans Lenco webhook",endpoint:pawa?"/api/payments/lenco-webhook?provider=pawapay":"/api/payments/lenco-webhook",method:"POST"});}
 if(req.method==="OPTIONS")return send(res,200,{ok:true,allowedMethods:["GET","HEAD","POST","OPTIONS"]});
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 if(String(req.query?.provider||"").toLowerCase()==="pawapay")return handlePawaPayCallback(req,res);
 try{
  const tokens=providerTokenCandidates("lenco"),signature=String(req.headers["x-lenco-signature"]||"");
  if(!tokens.length)return send(res,503,{error:"Lenco webhook verification is not configured."});
  const raw=await rawBody(req);
  const validSignature=tokens.some(token=>{const key=createHash("sha256").update(token).digest("hex"),expected=createHmac("sha512",key).update(raw).digest("hex");return safeEqualHex(signature,expected);});
  if(!validSignature)return send(res,401,{error:"Invalid Lenco webhook signature."});
  const event=JSON.parse(raw.toString("utf8")),data=event.data||{},reference=String(data.reference||"");
  if(!reference)return send(res,400,{error:"Lenco webhook is missing the collection reference."});
  const row=await findPaymentByReference("lenco",reference);
  if(!row)return send(res,200,{received:true,ignored:true});
  const payment=row.payload||{},status=String(data.status||"").toLowerCase();
  if(payment.status==="successful")return send(res,200,{received:true,duplicate:true});
  const amount=Number(data.amount),expectedAmount=Number(payment.amount),currency=String(data.currency||"").toUpperCase();
  if(!Number.isFinite(amount)||!Number.isFinite(expectedAmount)||Math.abs(amount-expectedAmount)>0.0001||currency!=="ZMW"||payment.currency!=="ZMW")return send(res,409,{error:"Lenco webhook amount or currency does not match the saved QScans order."});
  const user={id:row.user_id};
  if(["collection.successful","transaction.successful"].includes(event.event)&&status==="successful"){
   await activatePaidPlan("lenco",reference,user,payment);
   return send(res,200,{received:true,activated:true});
  }
  if(["collection.failed","transaction.failed"].includes(event.event)&&status==="failed"){
   await updatePayment("lenco",reference,user,{...payment,provider_status:status,provider_failure:data.reasonForFailure||null},"failed");
   return send(res,200,{received:true,failed:true});
  }
  return send(res,200,{received:true,ignored:true});
 }catch(error){return send(res,500,{error:error.message||"Lenco webhook processing failed."});}
}