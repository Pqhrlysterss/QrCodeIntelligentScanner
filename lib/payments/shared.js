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
export function providerTokenCandidates(provider){const values=provider==="lenco"?[process.env.lenco,process.env.Lencopay,process.env.LENCO_PAY_API,process.env.LENCO,process.env.LENCO_API_TOKEN,process.env.LENCO_API_KEY,process.env.LENCO_SECRET_KEY,process.env.LENCO_ACCESS_TOKEN]:provider==="pawapay"?[process.env.pawapay,process.env.PAWAPAY_API_TOKEN,process.env.PAWAPAY_API_KEY,process.env.PAWAPAY_TOKEN,process.env.PAWAPAY_SECRET_KEY]:[];return [...new Set(values.map(value=>String(value||"").trim()).filter(Boolean))];}
export function providerToken(provider){return providerTokenCandidates(provider)[0]||"";}
export function providerBase(provider){if(provider==="lenco")return (process.env.LENCO_API_BASE_URL||"https://api.lenco.co/access/v2").replace(/\/$/,"");const sandbox=(process.env.PAWAPAY_ENV||"").toLowerCase()==="sandbox";return (process.env.PAWAPAY_API_BASE_URL||process.env.PAWAPAY_BASE_URL||(sandbox?"https://api.sandbox.pawapay.io":"https://api.pawapay.io")).replace(/\/$/,"");}
export async function authenticate(req){
 const auth=req.headers.authorization||"",token=auth.startsWith("Bearer ")?auth.slice(7):"";
 if(!token)throw Object.assign(new Error("Please sign in before using this QScans service."),{status:401});
 const url=(process.env.VITE_SUPABASE_URL||process.env.SUPABASE_URL||"").replace(/\/$/,"");
 const anon=process.env.VITE_SUPABASE_ANON_KEY||process.env.SUPABASE_ANON_KEY;
 if(!url||!anon)throw Object.assign(new Error("QScans authentication is not configured on the server."),{status:503});
 const response=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:"Bearer "+token}});
 const user=await response.json();
 if(!response.ok||!user?.id)throw Object.assign(new Error("Your QScans session is invalid or expired. Please sign in again."),{status:401});
 if(user.app_metadata?.qscans_suspended===true)throw Object.assign(new Error("This QScans account is suspended. Contact the QScans owner for assistance."),{status:403});
 if(String(user.email||"").trim().toLowerCase()!=="pqhrlysterss766@gmail.com"){
  const serviceKey=String(process.env.SUPABASE_SERVICE_ROLE_KEY||"").trim();
  if(!serviceKey)throw Object.assign(new Error("QScans service availability cannot be verified right now."),{status:503});
  const settings=await fetch(url+"/rest/v1/qscans_site_settings?select=setting_value&setting_key=eq.maintenance_mode&limit=1",{headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,Accept:"application/json"}});
  if(!settings.ok)throw Object.assign(new Error("QScans service availability cannot be verified right now."),{status:503});
  const rows=await settings.json(),value=rows?.[0]?.setting_value;
  if(value?.value===true||value===true)throw Object.assign(new Error("QScans is temporarily in maintenance mode. Please try again shortly."),{status:503});
 }
 return user;
}
export async function enforceSiteAvailability(req){
 const auth=String(req.headers?.authorization||""),token=auth.replace(/^Bearer\s+/i,"").trim();
 const url=(process.env.VITE_SUPABASE_URL||process.env.SUPABASE_URL||"").replace(/\/$/,"");
 const anon=process.env.VITE_SUPABASE_ANON_KEY||process.env.SUPABASE_ANON_KEY;
 let user=null;
 if(token&&url&&anon){
  const response=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:"Bearer "+token}});
  if(response.ok)user=await response.json().catch(()=>null);
 }
 if(user?.app_metadata?.qscans_suspended===true)throw Object.assign(new Error("This QScans account is suspended. Contact the QScans owner for assistance."),{status:403});
 if(String(user?.email||"").trim().toLowerCase()==="pqhrlysterss766@gmail.com")return user;
 const serviceKey=String(process.env.SUPABASE_SERVICE_ROLE_KEY||"").trim();
 if(!url||!serviceKey)throw Object.assign(new Error("QScans service availability cannot be verified right now."),{status:503});
 const response=await fetch(url+"/rest/v1/qscans_site_settings?select=setting_value&setting_key=eq.maintenance_mode&limit=1",{headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,Accept:"application/json"}});
 if(!response.ok)throw Object.assign(new Error("QScans service availability cannot be verified right now."),{status:503});
 const rows=await response.json(),value=rows?.[0]?.setting_value;
 if(value?.value===true||value===true)throw Object.assign(new Error("QScans is temporarily in maintenance mode. Please try again shortly."),{status:503});
 return user;
}

function supabaseConfig(){const url=process.env.VITE_SUPABASE_URL||process.env.SUPABASE_URL;const key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new Error("The server-side payment ledger is not configured. Contact QScans support.");return {url:url.replace(/\/$/,""),key};}
async function rest(path,method,body){const {url,key}=supabaseConfig();const response=await fetch(url+"/rest/v1/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify(body)});if(!response.ok)throw new Error("QScans payment record could not be saved: "+(await response.text()).slice(0,500));return response.status===204?[]:response.json();}
export async function savePayment(provider,reference,user,details,status="pending"){const id=provider+":"+reference;const row={provider,provider_event_id:id,event_type:"payment."+status,user_id:user.id,payload:{reference,...details,status},processed_at:new Date().toISOString()};await rest("qscans_payment_events?on_conflict=provider_event_id","POST",row);return id;}
export async function findPayment(provider,reference,user){const {url,key}=supabaseConfig();const id=provider+":"+reference;const response=await fetch(url+"/rest/v1/qscans_payment_events?provider_event_id=eq."+encodeURIComponent(id)+"&user_id=eq."+encodeURIComponent(user.id)+"&select=provider_event_id,user_id,payload",{headers:{apikey:key,Authorization:"Bearer "+key}});if(!response.ok)throw new Error("Could not retrieve this QScans payment.");const rows=await response.json();if(!rows?.[0])throw Object.assign(new Error("Payment reference was not found for your account."),{status:404});return rows[0];}
export async function findPaymentByReference(provider,reference){const {url,key}=supabaseConfig();const id=provider+":"+reference;const response=await fetch(url+"/rest/v1/qscans_payment_events?provider_event_id=eq."+encodeURIComponent(id)+"&select=provider_event_id,user_id,payload",{headers:{apikey:key,Authorization:"Bearer "+key}});if(!response.ok)throw new Error("Could not retrieve this QScans payment.");const rows=await response.json();if(!rows?.[0])return null;return rows[0];}
export async function pawaDepositNetworks(token){
 // The merchant has confirmed MTN and Zamtel are enabled. Do not gate checkout
 // on an optional active-conf/availability preflight; let the deposit API
 // validate the actual request and return its authoritative response.
 return [
  {operator:"mtn",correspondent:"MTN_MOMO_ZMB",label:"MTN Mobile Money",status:"UNKNOWN"},
  {operator:"zamtel",correspondent:"ZAMTEL_ZMB",label:"Zamtel Kwacha",status:"UNKNOWN"}
 ];
}
export async function pawaProvider(operator,token){
 const correspondents={mtn:"MTN_MOMO_ZMB",zamtel:"ZAMTEL_ZMB"};
 const key=String(operator||"").toLowerCase();
 if(!correspondents[key])throw new Error("Choose MTN Mobile Money or Zamtel Kwacha for PawaPay Zambia.");
 return correspondents[key];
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
export async function mobilePrice(priceId){
 if(!/^price_[A-Za-z0-9]+$/.test(String(priceId||"")))throw new Error("Select a valid QScans price.");
 const price=await stripePrice(priceId),product=typeof price.product==="object"?price.product:{};
 const legacy=STRIPE_CATALOG_LEGACY[price.id]||{};
 const recurring=price.recurring||null;
 if(price.id==="price_1UfLBaGrbR3TORVSaidIOI9H"&&
   (price.type!=="one_time"||recurring||price.currency!=="eur"||price.unit_amount!==120||price.tax_behavior!=="inclusive"||
    Number.parseInt(String(product.metadata?.credits||""),10)!==20)){
  throw new Error("The 20-credit pack must remain a fixed €1.20 one-time price with tax included.");
 }
 if(recurring&&!["day","week","month","year"].includes(recurring.interval))throw new Error("This recurring billing interval is not supported for mobile money.");
 const name=String(product.name||"").toLowerCase();
 if(name.includes("mediaflow"))throw new Error("MediaFlow products cannot be purchased through QScans.");
 const days=recurring?({day:1,week:7,month:30,year:365}[recurring.interval]*(Number(recurring.interval_count)||1)):0;
 const plan=legacy.plan||product.metadata?.plan||(name.includes("all-tools premium")||name.includes("all tools premium")?"all_tools_premium":name.includes("starter")?"starter":name.includes("premium")?"premium":name.includes("virtual office")?"virtual_office":name.includes("scanner")||name.includes("scan in your printer")?"scanner":stripeSlug(product.name));
 if(recurring){
  const rawUrl=String(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||"");const supabaseUrl=rawUrl.endsWith("/")?rawUrl.slice(0,-1):rawUrl;
  const serviceKey=String(process.env.SUPABASE_SERVICE_ROLE_KEY||"").trim();
  if(!supabaseUrl||!serviceKey)throw new Error("The managed QScans plan catalogue is unavailable; mobile-money checkout is paused.");
  const response=await fetch(supabaseUrl+"/rest/v1/qscans_plan_catalog?select=active,provider_price_ids&plan_code=eq."+encodeURIComponent(plan)+"&limit=1",{headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,Accept:"application/json"}});
  const rows=await response.json().catch(()=>[]);
  if(!response.ok||!Array.isArray(rows)||!rows[0])throw new Error("This subscription plan is not configured in the QScans owner catalogue.");
  const managed=rows[0],allowed=Array.isArray(managed.provider_price_ids?.stripe)?managed.provider_price_ids.stripe:[];
  if(managed.active!==true||!allowed.includes(price.id))throw new Error("This price is not currently approved for mobile-money checkout by the QScans owner.");
 }
 const baseAmount=price.unit_amount/100,baseCurrency=String(price.currency).toUpperCase();
 const rate=baseCurrency==="ZMW"?1:await exchangeRate(baseCurrency);
 const amount=(baseAmount*rate).toFixed(2);
 if(!Number.isFinite(Number(amount))||Number(amount)<=0)throw new Error("Could not calculate the current ZMW amount.");
 return {plan,days,priceId:price.id,productId:product.id,productName:product.name||"QScans purchase",mode:recurring?"subscription":"payment",interval:recurring?.interval||null,intervalCount:Number(recurring?.interval_count)||1,baseAmount:baseAmount.toFixed(2),baseCurrency,taxBehavior:price.tax_behavior||"unspecified",taxIncluded:price.tax_behavior==="inclusive",exchangeRate:rate,amount,currency:"ZMW",rateSource:"open.er-api.com",rateFetchedAt:new Date(fxCache.at).toISOString()};
}
export async function mobilePlan(code){
 const item=STRIPE_PLAN_PRICES[code];
 if(!item)throw new Error("Select a valid paid QScans plan.");
 return mobilePrice(item.priceId);
}
export async function activatePaidPlan(provider,reference,user,payment){
 const existing=await findPaymentByReference(provider,reference);
 if(existing?.payload?.status==="successful")return;
 const days=Number(payment.period_days)||0;
 const plan=String(payment.plan||"");
 const start=new Date();
 if(payment.purchase_mode==="payment"||days===0){
  // One-time purchases are recorded in the payment ledger; they must never
  // be converted into a recurring subscription or given an invented expiry.
  await updatePayment(provider,reference,user,{...payment,purchase_confirmed_at:start.toISOString(),verified_at:start.toISOString()},"successful");
  return;
 }
 if(!["starter","premium","virtual_office","scanner","all_tools_premium"].includes(plan)||!Number.isInteger(days)||days<1||days>3650)throw new Error("The saved QScans subscription order is invalid; access was not activated.");
 const end=new Date(start.getTime()+days*24*60*60*1000);
 const row={user_id:user.id,provider,provider_customer_id:payment.phone||null,provider_subscription_id:provider+":"+reference,product_id:payment.price_id||("qscans_"+plan+"_mobile_money"),plan_code:plan,status:"active",current_period_start:start.toISOString(),current_period_end:end.toISOString(),cancel_at_period_end:false,updated_at:start.toISOString()};
 await rest("qscans_subscriptions?on_conflict=provider_subscription_id","POST",row);
 await updatePayment(provider,reference,user,{...payment,verified_at:start.toISOString(),period_end:end.toISOString()},"successful");
}
export function uuid(){return randomUUID();}
export function providerError(data){return data?.message||data?.error?.message||data?.errorMessage||data?.error||"Payment provider rejected the request.";}
const STRIPE_CATALOG_LEGACY = {
  price_1UdrzqGrbR3TORVSTxJ2RwbU: { code: "starter_usd_monthly", plan: "starter", name: "Starter", mobileMoney: true },
  price_1UdqoAGrbR3TORVSEigsSrSm: { code: "starter_eur_monthly", plan: "starter", name: "Starter", mobileMoney: true },
  price_1UdryWGrbR3TORVSYfKBvd0Y: { code: "premium_usd_monthly", plan: "premium", name: "Premium", mobileMoney: true },
  price_1Udqn7GrbR3TORVSIHD8uKEp: { code: "premium_eur_monthly", plan: "premium", name: "Premium", mobileMoney: true },
  price_1UdqnYGrbR3TORVSGOflYGNQ: { code: "premium_usd_yearly", plan: "premium", name: "Premium", mobileMoney: true },
  price_1UewHdGrbR3TORVS8mc6IPCF: { code: "virtual_office_yearly", plan: "virtual_office", name: "Virtual Office", mobileMoney: true },
  price_1UewDJGrbR3TORVSFkLN0hK4: { code: "virtual_office_monthly", plan: "virtual_office", name: "Virtual Office" },
  price_1UfKlcGrbR3TORVSBUbKo5zd: { code: "scanner_monthly", plan: "scanner", name: "Document Scanner" }
};
function stripeSlug(value) {
  return String(value || "subscription").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 48) || "subscription";
}
export async function stripePlanCatalog(){
 const key=process.env.STRIPE_SECRET_KEY;
 if(!key)throw Object.assign(new Error("Stripe catalogue is not configured on the server."),{status:503});
 const prices=[];
 for(const type of ["recurring","one_time"]){
  let startingAfter="";
  for(let page=0;page<10;page++){
   const query=new URLSearchParams({active:"true",limit:"100",type});
   query.append("expand[]","data.product");
   if(startingAfter)query.set("starting_after",startingAfter);
   const response=await fetch("https://api.stripe.com/v1/prices?"+query.toString(),{headers:{Authorization:"Bearer "+key}});
   const data=await response.json();
   if(!response.ok)throw Object.assign(new Error(data?.error?.message||"Stripe prices could not be loaded."),{status:503});
   prices.push(...(data.data||[]));
   if(!data.has_more||!data.data?.length)break;
   startingAfter=data.data[data.data.length-1].id;
  }
 }
 let managedPlans=[];
 const rawSupabaseUrl=String(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||""); const supabaseUrl=rawSupabaseUrl.endsWith("/")?rawSupabaseUrl.slice(0,-1):rawSupabaseUrl;
 const serviceKey=String(process.env.SUPABASE_SERVICE_ROLE_KEY||"").trim();
 if(supabaseUrl&&serviceKey){
  const response=await fetch(supabaseUrl+"/rest/v1/qscans_plan_catalog?select=plan_code,display_name,description,provider_price_ids,active,sort_order&active=eq.true&order=sort_order.asc",{headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,Accept:"application/json"}});
  if(!response.ok)throw Object.assign(new Error("The QScans plan catalogue could not be read; checkout options are paused until it is available."),{status:503});
  managedPlans=await response.json();
 }
 const byPrice=new Map();
 for(const plan of managedPlans){
  const ids=Array.isArray(plan.provider_price_ids?.stripe)?plan.provider_price_ids.stripe:[];
  for(const id of ids)byPrice.set(String(id),plan);
 }
 const hasManagedStripePrices=managedPlans.some(plan=>Array.isArray(plan.provider_price_ids?.stripe)&&plan.provider_price_ids.stripe.length>0);
 return prices.filter(price=>{
  const product=typeof price.product==="object"?price.product:null;
  if(!price.active||!product?.active)return false;
  const name=String(product.name||"").toLowerCase();
  if(name.includes("mediaflow"))return false;
  if(price.recurring){
   if(hasManagedStripePrices)return byPrice.has(price.id);
   return product.metadata?.plan==="all_tools_premium"||name.includes("all-tools premium")||name.includes("all tools premium")||name.includes("scan in your printer")||name.includes("virtual office")||name.includes("starter / premium catalogue")||name.includes("starter and premium")||product.id==="prod_VfB9dJb0NkxUV2"||product.id==="prod_VgItvwByAeKfJT";
  }
  return name.includes("passport photo")||name.includes("scan pack")||name.includes("scan in your printer");
 }).map(price=>{
  const product=price.product,legacy=STRIPE_CATALOG_LEGACY[price.id]||{},managed=byPrice.get(price.id);
  const interval=price.recurring?.interval,intervalCount=Number(price.recurring?.interval_count)||1;
  const mode=price.recurring?"subscription":"payment";
  const code=legacy.code||("stripe_"+price.id);
  const plan=managed?.plan_code||legacy.plan||product.metadata?.plan||stripeSlug(product.name);
  return {code,plan,price_id:price.id,product_id:product.id,name:managed?.display_name||legacy.name||product.name||"QScans product",description:managed?.description||product.description||"",amount:price.unit_amount/100,currency:String(price.currency||"").toUpperCase(),mode,interval:interval||null,interval_count:intervalCount,interval_label:price.recurring?(intervalCount===1?"per "+interval:"every "+intervalCount+" "+interval+"s"):"one-time purchase",tax_behavior:price.tax_behavior||"unspecified",mobile_money_supported:true};
 });
}
