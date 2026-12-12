import {send,bodyOf,authenticate,providerToken,providerBase,mobilePrice,savePayment,updatePayment,uuid,normalizeZambiaPhone,providerError} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("lenco");
  if(!token)return send(res,503,{error:"Lenco server credentials were not found in the QScans Vercel environment."});
  const plan=body.price_id?await mobilePrice(body.price_id):null;
  if(!plan)throw new Error("Select a valid QScans price.");
  const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
  if(body.checkout_mode!=="widget")return send(res,400,{error:"Choose Lenco card checkout or Lenco mobile-money checkout."});
  const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",checkout_mode:"widget",channels:["card","mobile-money"]};
  await savePayment("lenco",reference,user,order,"pending");
  return send(res,200,{provider:"lenco",reference,status:"pending",amount:plan.amount,currency:"ZMW",channels:["card","mobile-money"],message:"Opening secure Lenco checkout with card and mobile-money options."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start Lenco payment."});}
}
