import {authenticate,send} from "../lib/payments/shared.js";

export const config={api:{bodyParser:false}};
export default async function auddRecognize(req,res){
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  await authenticate(req);
  const token=String(process.env.AUDD_API_TOKEN||"").trim();
  if(!token)return send(res,503,{error:"AudD recognition is not configured on this deployment."});
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>12*1024*1024)return send(res,413,{error:"Audio sample is too large. Record a shorter sample and try again."});chunks.push(chunk);}
  const raw=Buffer.concat(chunks);
  const type=String(req.headers["content-type"]||"");
  const boundary=type.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if(!boundary)return send(res,400,{error:"Audio upload was not received correctly."});
  const marker=Buffer.from("--"+(boundary[1]||boundary[2]));
  const parts=raw.toString("latin1").split(marker.toString("latin1"));
  let audio=null,filename="qscans-sample.webm",mime="audio/webm";
  for(const part of parts){
   const split=part.indexOf("\r\n\r\n");if(split<0)continue;
   const headers=part.slice(0,split),body=part.slice(split+4).replace(/\r\n--?\s*$/,"");
   if(/name="audio"/i.test(headers)){
    const name=headers.match(/filename="([^"]+)"/i);if(name)filename=name[1].replace(/[^a-zA-Z0-9._-]/g,"_");
    const ct=headers.match(/content-type:\s*([^\r\n]+)/i);if(ct)mime=ct[1].trim();
    audio=Buffer.from(body,"latin1");break;
   }
  }
  if(!audio?.length)return send(res,400,{error:"No audio sample was attached."});
  if(audio.length>10*1024*1024)return send(res,413,{error:"Audio sample exceeds the 10 MB recognition limit."});
  const form=new FormData();
  form.append("api_token",token);
  form.append("return","apple_music,spotify");
  form.append("file",new Blob([audio],{type:mime}),filename);
  const upstream=await fetch("https://api.audd.io/",{method:"POST",body:form,signal:AbortSignal.timeout(25000)});
  const data=await upstream.json().catch(()=>({}));
  if(!upstream.ok||data.status!=="success"){
   const message=String(data?.error?.error_message||data?.error?.message||"AudD could not process this audio sample.").slice(0,220);
   return send(res,502,{error:message});
  }
  const song=data.result;
  if(!song)return send(res,200,{success:true,match:null,provider:"AudD",reason:"AudD did not find a recognised song in this sample."});
  return send(res,200,{success:true,provider:"AudD",match:{
   title:String(song.title||"Unknown title").slice(0,200),
   artist:String(song.artist||"Unknown artist").slice(0,200),
   album:song.album||null,release_date:song.release_date||null,
   song_link:song.song_link||null,
   apple_music:song.apple_music?.url||null,
   spotify:song.spotify?.external_urls?.spotify||null
  }});
 }catch(error){return send(res,error.status||500,{error:error.message||"AudD recognition failed."});}
}
