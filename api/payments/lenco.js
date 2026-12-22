import {send,bodyOf,authenticate,mobilePrice,savePayment,uuid} from "../../lib/payments/shared.js";

export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req);
  if(body.checkout_mode!=="widget")return send(res,400,{error:"Use the unified Lenco hosted checkout. Card and mobile-money methods are selected securely inside Lenco."});
  if(!user.email)return send(res,400,{error:"Your QScans account needs a verified email address before checkout."});
  const plan=body.price_id?await mobilePrice(body.price_id):null;
  if(!plan)throw new Error("Select a valid QScans price.");
  const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
  const order={
   plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,
   interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,
   product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,
   base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,
   fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",
   checkout_mode:"widget",channels:["card","mobile-money"]
  };
  await savePayment("lenco",reference,user,order,"pending");
  return send(res,200,{
   provider:"lenco",reference,status:"pending",email:user.email,amount:Number(plan.amount),
   currency:"ZMW",channels:["card","mobile-money"],
   label:"QScans - "+(plan.productName||"Subscription"),
   message:"Secure Lenco checkout is ready. Choose card or mobile money in the Lenco payment window."
  });
 }catch(error){
  return send(res,error.status||400,{error:error.message||"Could not prepare Lenco checkout."});
 }
}
