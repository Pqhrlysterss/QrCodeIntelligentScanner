import {send,authenticate,providerToken,pawaDepositNetworks} from "./_shared.js";
export default async function handler(req,res){
 if(req.method!=="GET")return send(res,405,{error:"Method not allowed."});
 try{
  await authenticate(req);
  const token=providerToken("pawapay");
  if(!token)return send(res,503,{error:"PawaPay server credentials are not configured."});
  const networks=await pawaDepositNetworks(token);
  return send(res,200,{country:"ZMB",currency:"ZMW",networks,enabled:networks.length>0,message:networks.length?"These are the Zambia deposit networks enabled for this PawaPay merchant account.":"No Zambia ZMW deposit networks are enabled on this PawaPay merchant account. Ask PawaPay support to activate ZMB DEPOSIT for the merchant."});
 }catch(error){return send(res,error.status||502,{error:error.message||"Could not read PawaPay merchant network configuration."});}
}