import {send,bodyOf,authenticate,providerToken,mobilePrice,savePayment,uuid} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req),body=bodyOf(req),token=providerToken("lenco");
  if(!token)return send(res,503,{error:"Lenco server credentials were not found in the QScans Vercel environment."});
  if(body.checkout_mode!=="widget")return send(res,410,{error:"Direct Lenco mobile-money collection has been removed from QScans. Use Lenco card checkout or PawaPay for MTN and Zamtel mobile money.",code:"LENCO_MOBILE_MONEY_DISABLED"});
  const plan=body.price_id?await mobilePrice(body.price_id):null;
  if(!plan)throw new Error("Select a valid QScans price.");
  const reference="qscans_"+user.id+"_"+uuid().replaceAll("-","");
  const order={plan_code:plan.plan,plan:plan.plan,period_days:plan.days,purchase_mode:plan.mode,interval:plan.interval,interval_count:plan.intervalCount,product_id:plan.productId,product_name:plan.productName,price_id:plan.priceId,base_amount:plan.baseAmount,base_currency:plan.baseCurrency,exchange_rate:plan.exchangeRate,fx_rate_source:plan.rateSource,fx_rate_fetched_at:plan.rateFetchedAt,amount:plan.amount,currency:"ZMW",checkout_mode:"widget",channels:["card"]};
  await savePayment("lenco",reference,user,order,"pending");
  return send(res,200,{provider:"lenco",reference,status:"pending",amount:plan.amount,currency:"ZMW",channels:["card"],message:"Opening secure Lenco card checkout."});
 }catch(error){return send(res,error.status||400,{error:error.message||"Could not start Lenco card payment."});}
}