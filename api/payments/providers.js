import {send} from "./_shared.js";
export default async function handler(req,res){
 return send(res,410,{error:"PawaPay has been disabled for QScans. LencoPay is the supported Zambia mobile-money provider.",code:"PROVIDER_DISABLED"});
}
