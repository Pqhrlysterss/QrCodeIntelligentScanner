import { randomUUID } from "node:crypto";

const STRIPE_PLAN_PRICES = {
  starter_monthly: { priceId: "price_1UdrzqGrbR3TORVSTxJ2RwbU", plan: "starter", days: 30 },
  premium_monthly: { priceId: "price_1UdryWGrbR3TORVSYfKBvd0Y", plan: "premium", days: 30 },
  premium_yearly: { priceId: "price_1UdqnYGrbR3TORVSGOflYGNQ", plan: "premium", days: 365 },
  virtual_office_yearly: { priceId: "price_1UewHdGrbR3TORVS8mc6IPCF", plan: "virtual_office", days: 365 }
};
let fxCache = { at: 0, rates: {} };

export function send(res,status,body){res.status(status).setHeader("Content-Type","application/json");res.end(JSON.stringify(body));}
export function bodyOf(req){return typeof req.body==="string"?JSON.parse(req.body||"{}"):(req.body||{});}
export function normalizeZambiaPhone(value){let digits=String(value||"").replace(/\D/g,"");if(digits.startsWith("260"))digits=digits.slice(3);if(digits.startsWith("0"))digits=digits.slice(1);if(!/^\d{9}$/.test(digits))throw new Error("Enter a valid 9-digit Zambia mobile number, with or without +260.");return {local:"0"+digits,msisdn:"260"+digits};}
export function providerToken(provider){if(provider==="lenco")return process.env.Lencopay||process.env.LENCO_API_TOKEN||process.env.LENCO_API_KEY||process.env.LENCO_SECRET_KEY||process.env.LENCO_ACCESS_TOKEN||"";if(provider==="pawapay")return process.env.pawapay||process.env.PAWAPAY_API_TOKEN||process.env.PAWAPAY_API_KEY||process.env.PAWAPAY_TOKEN||process.env.PAWAPAY_SECRET_KEY||"";return "";}
export function providerBase(provider){if(provider==="lenco")return (process.env.LENCO_API_BASE_URL||"https://api.lenco.co/access/v2").replace(/\/$/,"");const sandbox=(process.env.PAWAPAY_ENV||"").toLowerCase()==="sandbox";return (process.env.PAWAPAY_API_BASE_URL||process.env.PAWAPAY_BASE_URL||(sandbox?"https://api.sandbox.pawapay.io":"https://api.pawapay.io")).replace(/\/$/,"");}
export async function authenticate(req){const auth=req.headers.authorization||"";const token=auth.startsWith("Bearer ")?auth.slice(7):"";if(!token)throw Object.assign(new Error("Please sign in before making a payment."),{status:401});const url=process.env.VITE_SUPABASE_URL||process.env.SUPABASE_URL;const anon=process.env.VITE_SUPABASE_ANON_KEY||process.env.SUPABASE_ANON_KEY;if(!url||!anon)throw Object.assign(new Error("QScans authentication is not configured on the server."),{status:503});const response=await fetch(url.replace(/\/$/,"")+"/auth/v1/user",{headers:{apikey:anon,Authorization:"Bearer "+token}});const user=await response.json();if(!response.ok||!user?.id)throw Object.assign(new Error("Your QScans session is invalid or expired. Please sign in again."),{status:401});return user;}
function supabaseConfig(){const url=process.env.VITE_SUPABASE_URL||process.env.SUPABASE_URL;const key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new Error("The server-side payment ledger is not configured. Contact QScans support.");return {url:url.replace(/\/$/,""),key};}
async function rest(path,method,body){const {url,key}=supabaseConfig();const response=await fetch(url+"/rest/v1/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify(body)});if(!response.ok)throw new Error("QScans payment record could not be saved: "+(await response.text()).slice(0,500));return response.status===204?[]:response.json();}
export async function savePayment(provider,reference,user,details,status="pending"){const id=provider+":"+reference;const row={provider,provider_event_id:id,event_type:"payment."+status,user_id:user.id,payload:{reference,...details,status},processed_at:new Date().toISOString()};await rest("qscans_payment_events?on_conflict=provider_event_id","POST",row);return id;}
export async function findPayment(provider,reference,user){const {url,key}=supabaseConfig();const id=provider+":"+reference;const response=await fetch(url+"/rest/v1/qscans_payment_events?provider_event_id=eq."+encodeURIComponent(id)+"&user_id=eq."+encodeURIComponent(user.id)+"&select=provider_event_id,user_id,payload",{headers:{apikey:key,Authorization:"Bearer "+key}});if(!response.ok)throw new Error("Could not retrieve this QScans payment.");const rows=await response.json();if(!rows?.[0])throw Object.assign(new Error("Payment reference was not found for your account."),{status:404});return rows[0];}
export async function findPaymentByReference(provider,reference){const {url,key}=supabaseConfig();const id=provider+":"+reference;const response=await fetch(url+"/rest/v1/qscans_payment_events?provider_event_id=eq."+encodeURIComponent(id)+"&select=provider_event_id,user_id,payload",{headers:{apikey:key,Authorization:"Bearer "+key}});if(!response.ok)throw new Error("Could not retrieve this QScans payment.");const rows=await response.json();if(!rows?.[0])return null;return rows[0];}
export async function pawaDepositNetworks(token){
 const response=await fetch(providerBase("pawapay")+"/v2/active-conf",{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
 const config=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(config.errorMessage||"PawaPay merchant configuration could not be loaded.");
 const country=(config.countries||[]).find(x=>x.country==="ZMB");
 const correspondentLabels={MTN_MOMO_ZMB:{operator:"mtn",label:"MTN Mobile Money"},AIRTEL_OAPI_ZMB:{operator:"airtel",label:"Airtel Money"},ZAMTEL_ZMB:{operator:"zamtel",label:"Zamtel Kwacha"}};
 const networks=(country?.correspondents||[]).filter(x=>x.currency==="ZMW"&&(x.operationTypes||[]).some(o=>(typeof o==="string"?o:o.operationType)==="DEPOSIT")).map(x=>({operator:correspondentLabels[x.correspondent].operator,correspondent:x.correspondent,label:correspondentLabels[x.correspondent].label})).filter(x=>x.operator);
 let availability={};
 try{
  const statusResponse=await fetch(providerBase("pawapay")+"/v2/availability",{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
  if(statusResponse.ok){const value=await statusResponse.json().catch(()=>[]),countries=Array.isArray(value)?value:(value.countries||[]),activeCountry=countries.find(x=>x.country==="ZMB");for(const item of activeCountry?.correspondents||[]){const deposit=(item.operationTypes||[]).find(o=>(typeof o==="string"?o:o.operationType)==="DEPOSIT");availability[item.correspondent]=typeof deposit==="string"?"UNKNOWN":deposit?.status||"UNKNOWN";}}
 }catch{}
 return networks.map(x=>({...x,status:availability[x.correspondent]||"UNKNOWN"}));
}
export async function pawaProvider(operator,token){
 const providers={mtn:"MTN_MOMO_ZMB",airtel:"AIRTEL_OAPI_ZMB",zamtel:"ZAMTEL_ZMB"};
 const correspondent=providers[String(operator||"").toLowerCase()];
 if(!correspondent)throw new Error("Choose MTN, Airtel or Zamtel.");
 const response=await fetch(providerBase("pawapay")+"/v2/active-conf",{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
 const config=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(config.errorMessage||"PawaPay active configuration could not be checked.");
 const country=(config.countries||[]).find(x=>x.country==="ZMB");
 const network=(country?.correspondents||[]).find(x=>x.correspondent===correspondent&&x.currency==="ZMW");
 const depositEnabled=(network?.operationTypes||[]).some(x=>x.operationType==="DEPOSIT");
 if(!network||!depositEnabled)throw new Error("The selected PawaPay network is not enabled for ZMW deposits on this merchant account.");
 try{
  const statusResponse=await fetch(providerBase("pawapay")+"/v2/availability",{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
  if(statusResponse.ok){
   const availability=await statusResponse.json().catch(()=>[]);
   const countries=Array.isArray(availability)?availability:(availability.countries||[]);
   const activeCountry=countries.find(x=>x.country==="ZMB");
   const activeNetwork=(activeCountry?.correspondents||[]).find(x=>x.correspondent===correspondent);
   const depositStatus=(activeNetwork?.operationTypes||[]).find(x=>x.operationType==="DEPOSIT")?.status;
   if(depositStatus&&depositStatus!=="OPERATIONAL")throw new Error("The selected PawaPay network is currently "+depositStatus.toLowerCase()+" for ZMW deposits. Choose another network or try later.");
  }
 }catch(error){if(/currently/.test(error.message))throw error;}
 return correspondent;
}
export async function updatePayment(provider,reference,user,details,status){return savePayment(provider,reference,user,{...details,status},status);}
async function stripePrice(priceId){
 const key=process.env.STRIPE_SECRET_KEY;
 if(!key)throw Object.assign(new Error("Stripe catalogue is not configured on the server."),{status:503});
 const response=await fetch("https://api.stripe.com/v1/prices/"+encodeURIComponent(priceId)+"?expand[]=product",{headers:{Authorization:"Bearer "+key}});
 const data=await response.json();
 if(!response.ok||!data?.active)throw Object.assign(new Error("The selected QScans plan is not currently available in Stripe."),{status:503});
 if(!Number.isInteger(data.unit_amount)||!data.currency)throw new Error("The selected Stripe price does not have a supported fixed amount.");
 return data;
}
async function exchangeRate(base){
 if(Date.now()-fxCache.at<60*60*1000&&fxCache.rates[base])return fxCache.rates[base];
 const response=await fetch("https://open.er-api.com/v6/latest/"+encodeURIComponent(base));
 const data=await response.json();
 if(!response.ok||data.result!=="success"||!Number.isFinite(data.rates?.ZMW))throw new Error("The live ZMW exchange rate is temporarily unavailable. Please try again later.");
 fxCache={at:Date.now(),rates:{...fxCache.rates,[base]:data.rates.ZMW}};
 return data.rates.ZMW;
}
export async function mobilePlan(code){
 const item=STRIPE_PLAN_PRICES[code];
 if(!item)throw new Error("Select a valid paid QScans plan.");
 const price=await stripePrice(item.priceId);
 if(price.recurring?.interval!=="month"&&price.recurring?.interval!=="year")throw new Error("The selected Stripe plan is not a supported recurring subscription.");
 const baseAmount=price.unit_amount/100,baseCurrency=String(price.currency).toUpperCase();
 const rate=baseCurrency==="ZMW"?1:await exchangeRate(baseCurrency);
 const amount=(baseAmount*rate).toFixed(2);
 if(!Number.isFinite(Number(amount))||Number(amount)<=0)throw new Error("Could not calculate the current ZMW plan amount.");
 return {plan:item.plan,days:item.days,priceId:item.priceId,baseAmount:baseAmount.toFixed(2),baseCurrency,exchangeRate:rate,amount,currency:"ZMW",rateSource:"open.er-api.com",rateFetchedAt:new Date(fxCache.at).toISOString()};
}
export async function activatePaidPlan(provider,reference,user,payment){
 const existing=await findPaymentByReference(provider,reference);
 if(existing?.payload?.status==="successful")return;
 const days=Number(payment.period_days)||30;
 const plan=String(payment.plan||"");
 if(!["starter","premium","virtual_office"].includes(plan)||![30,365].includes(days))throw new Error("The saved QScans order is invalid; access was not activated.");
 const start=new Date(),end=new Date(start.getTime()+days*24*60*60*1000);
 const row={user_id:user.id,provider,provider_customer_id:payment.phone||null,provider_subscription_id:provider+":"+reference,product_id:payment.price_id||("qscans_"+plan+"_mobile_money"),plan_code:plan,status:"active",current_period_start:start.toISOString(),current_period_end:end.toISOString(),cancel_at_period_end:false,updated_at:start.toISOString()};
 await rest("qscans_subscriptions?on_conflict=provider_subscription_id","POST",row);
 await updatePayment(provider,reference,user,{...payment,verified_at:start.toISOString(),period_end:end.toISOString()},"successful");
}
export function uuid(){return randomUUID();}
export function providerError(data){return data?.message||data?.error?.message||data?.errorMessage||data?.error||"Payment provider rejected the request.";}
export async function stripePlanCatalog(){
 const keys=Object.entries(STRIPE_PLAN_PRICES);
 const prices=await Promise.all(keys.map(async([code,item])=>({code,item,price:await stripePrice(item.priceId)})));
 return prices.map(({code,item,price})=>({code,plan:item.plan,days:item.days,price_id:price.id,product_id:typeof price.product==="string"?price.product:price.product?.id,name:typeof price.product==="object"?price.product.name:code,amount:price.unit_amount/100,currency:String(price.currency).toUpperCase(),interval:price.recurring?.interval||null,interval_count:price.recurring?.interval_count||1,tax_behavior:price.tax_behavior||"unspecified"}));
}
