import {send,authenticate} from "../payments/_shared.js";

const OWNER="pqhrlysterss766@gmail.com";
const isOwner=user=>String(user?.email||"").trim().toLowerCase()===OWNER;
export default async function handler(req,res){
 if(!["GET","POST"].includes(req.method))return send(res,405,{error:"Method not allowed."});
 try{
  const user=await authenticate(req);
  if(!isOwner(user))return send(res,403,{error:"Owner access required."});
  const apiKey=String(process.env.RESEND_API_KEY||"").trim();
  const from=String(process.env.QSCANS_EMAIL_FROM||"QScans <notifications@qscans.top>").trim();
  const adminRecipients=String(process.env.QSCANS_ADMIN_EMAIL||OWNER).split(",").map(x=>x.trim()).filter(Boolean);
  if(req.method==="GET")return send(res,200,{provider:"Resend",configured:Boolean(apiKey),senderConfigured:Boolean(from),sender:from,adminRecipientsConfigured:adminRecipients.length>0});
  if(!apiKey)return send(res,503,{configured:false,email_sent:false,error:"RESEND_API_KEY is missing from the QScans Vercel production environment."});
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from,to:[user.email],subject:"QScans email delivery test",text:"This is a test message from QScans. Transactional email delivery is working for this verified sender."})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)return send(res,502,{configured:true,email_sent:false,error:data.message||data.error||"Resend rejected the test email. Check that the sender domain is verified in Resend."});
  return send(res,200,{configured:true,email_sent:true,id:data.id||null,message:"Test email accepted by Resend for delivery."});
 }catch(error){return send(res,error.status||500,{error:error.message||"Email diagnostics failed."});}
}
