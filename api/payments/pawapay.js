import {send,bodyOf,authenticate,providerToken,providerBase,mobilePrice,mobilePlan,normalizeZambiaPhone,uuid,savePayment,updatePayment,pawaProvider} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("pawapay");
  if(!token)return send(res,503,{error:"PawaPay server credentials were not found in the QScans Vercel environment."});
  const plan=body.price_id?await mobilePrice(body.price_id):await mobilePlan(body.plan_code),phone=normalizeZambiaPhone(body.phone),operator=String(body.operator||"").toLowerCase();
  if(!["mtn","zamtel"].includes(operator))return send(res,400,{error:"Choose MTN Mobile Money or Zamtel Kwacha for PawaPay Zambia. Airtel is available through LencoPay."});
  const correspondent=await pawaProvider(operator,token);
  const depositId=uuid();
  const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",phone:phone.msisdn,operator,correspondent,provider_status:"INITIATED"};
  await savePayment("pawapay",depositId,user,order,"pending");
  // PawaPay API v2 requires a correspondent, an MSISDN financial address,
  // and the customer's RFC3339 initiation timestamp.
  const payload={
   depositId,
   amount:plan.amount,
   currency:"ZMW",
   country:"ZMB",
   correspondent,
   payer:{type:"MSISDN",address:{value:phone.msisdn}},
   customerTimestamp:new Date().toISOString(),
   statementDescription:plan.mode==="payment"?"QScans purchase":"QScans subscription"
  };
  const response=await fetch(providerBase("pawapay")+"/v2/deposits",{method:"POST",headers:{Authorization:"Bearer "+token,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify(payload)});
  const rawResponse=await response.text();
  let result={};
  try{result=rawResponse?JSON.parse(rawResponse):{};}catch{result={rawResponse:rawResponse.slice(0,1200)};}
  const rejection=result.rejectionReason||result.rejection_reason||{};
  const rejectionCode=rejection.rejectionCode||rejection.code||result.errorCode||result.error_code||"";
  const rejectionMessage=rejection.rejectionMessage||rejection.message||result.errorMessage||result.error_message||result.message||result.rawResponse||"";
  if(!response.ok||!["ACCEPTED","DUPLICATE_IGNORED"].includes(result.status)){
   const reason=[rejectionCode,rejectionMessage].filter(Boolean).join(": ")||("PawaPay returned HTTP "+response.status+" without a readable acceptance response.");
   console.error("[pawapay-deposit-rejected]",JSON.stringify({httpStatus:response.status,status:result.status||null,rejectionCode:rejectionCode||null,rejectionMessage:rejectionMessage||null,errorId:result.errorId||null,errorCode:result.errorCode||null,depositId}));
   await updatePayment("pawapay",depositId,user,{...order,provider_status:result.status||"REJECTED",failure_reason:reason,provider_http_status:response.status,provider_rejection_code:rejectionCode||null,provider_error_id:result.errorId||null},"failed");
   return send(res,502,{error:reason,code:"PAWAPAY_DEPOSIT_REJECTED",providerStatus:response.status,providerCode:rejectionCode||null,providerErrorId:result.errorId||null});
  }
  await updatePayment("pawapay",depositId,user,{...order,provider_status:result.status},"pending");
  return send(res,200,{provider:"pawapay",reference:depositId,status:result.status,amount:plan.amount,currency:"ZMW",message:"PawaPay accepted the deposit request. Approve it on your mobile phone."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start PawaPay payment."});}
}