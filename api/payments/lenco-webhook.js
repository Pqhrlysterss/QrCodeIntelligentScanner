import {createHash,createHmac,timingSafeEqual} from "node:crypto";
import {send,providerToken,providerTokenCandidates,findPaymentByReference,activatePaidPlan,updatePayment} from "../../lib/payments/shared.js";
export const config={api:{bodyParser:false}};
async function rawBody(req){const chunks=[];for await(const chunk of req)chunks.push(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk));return Buffer.concat(chunks);}
function safeEqualHex(a,b){if(!/^[a-f0-9]+$/i.test(a)||!/^[a-f0-9]+$/i.test(b)||a.length!==b.length)return false;return timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));}
export default async function handler(req,res){
 if(req.method==="GET"||req.method==="HEAD")return send(res,200,{ok:true,service:"QScans Lenco webhook",endpoint:"/api/payments/lenco-webhook",method:"POST"});
 if(req.method==="OPTIONS")return send(res,200,{ok:true,allowedMethods:["GET","HEAD","POST","OPTIONS"]});
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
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