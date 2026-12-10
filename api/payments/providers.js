import {send,authenticate,providerToken,pawaDepositNetworks} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="GET")return send(res,405,{error:"Method not allowed."});
 try{
  await authenticate(req);
  if(!providerToken("pawapay"))return send(res,503,{error:"PawaPay server credentials are not configured."});
  const networks=await pawaDepositNetworks();
  return send(res,200,{country:"ZMB",currency:"ZMW",networks,enabled:true,message:"MTN Mobile Money and Zamtel Kwacha are available for PawaPay checkout."});
 }catch(error){return send(res,error.status||502,{error:error.message||"Could not load PawaPay checkout options."});}
}