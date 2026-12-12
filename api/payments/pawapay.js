import {send} from "./_shared.js";
export default async function handler(req,res){
 return send(res,410,{error:"PawaPay has been disabled for QScans. Please use LencoPay or Stripe checkout.",code:"PROVIDER_DISABLED"});
}
