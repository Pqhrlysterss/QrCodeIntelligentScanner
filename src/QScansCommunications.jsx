import React,{useCallback,useEffect,useRef,useState} from "react";
import {Phone,PhoneCall,PhoneOff,MessageCircle,Users,UserPlus,Search,Send,Mic,Square,Voicemail,Clock,ShieldCheck,RefreshCw, Contact, Mail, Copy, UserCheck} from "lucide-react";
import "./QScansCommunications.css";

export default function QScansCommunications({supabase,user}){
 const [tab,setTab]=useState("directory"),[profile,setProfile]=useState(null),[directory,setDirectory]=useState([]),[contacts,setContacts]=useState([]),[contactProfiles,setContactProfiles]=useState([]),[selected,setSelected]=useState(null),[messages,setMessages]=useState([]),[draft,setDraft]=useState(""),[query,setQuery]=useState(""),[extension,setExtension]=useState(""),[displayName,setDisplayName]=useState(""),[directoryVisible,setDirectoryVisible]=useState(true),[history,setHistory]=useState([]),[voicemails,setVoicemails]=useState([]),[incoming,setIncoming]=useState(null),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[callState,setCallState]=useState("idle"),[inviteEmail,setInviteEmail]=useState(""),[importedContacts,setImportedContacts]=useState([]),[inviteBusy,setInviteBusy]=useState(false);
 const pc=useRef(null),localStream=useRef(null),remoteAudio=useRef(null),activeCall=useRef(null),callChannel=useRef(null),recorder=useRef(null),chunks=useRef([]);
 const uid=user?.id;
 const load=useCallback(async()=>{
  if(!uid)return;
  const p=await supabase.from("qscans_comms_profiles").select("*").eq("user_id",uid).maybeSingle();
  if(p.data){setProfile(p.data);setDisplayName(p.data.display_name||"");setExtension(p.data.extension||"");setDirectoryVisible(Boolean(p.data.directory_visible));}
  const [d,c,h,v]=await Promise.all([
   supabase.from("qscans_comms_profiles").select("user_id,display_name,extension,availability").eq("directory_visible",true).neq("user_id",uid).limit(100),
   supabase.from("qscans_comms_contacts").select("contact_user_id,created_at").eq("owner_id",uid),
   supabase.from("qscans_comms_calls").select("*").or("caller_id.eq."+uid+",callee_id.eq."+uid).order("created_at",{ascending:false}).limit(50),
   supabase.from("qscans_comms_messages").select("id,sender_id,recipient_id,file_path,created_at").eq("recipient_id",uid).eq("message_type","voicemail").order("created_at",{ascending:false}).limit(100)
  ]);
  setDirectory(d.data||[]);setContacts(c.data||[]);setHistory(h.data||[]);setVoicemails(v.data||[]);
  const contactIds=(c.data||[]).map(x=>x.contact_user_id);
  if(contactIds.length){
   const cp=await supabase.from("qscans_comms_profiles").select("user_id,display_name,extension,availability").in("user_id",contactIds);
   setContactProfiles(cp.data||[]);
   if(cp.error)setNotice("Some saved contacts could not be loaded: "+cp.error.message);
  }else setContactProfiles([]);
  if(p.error||d.error||c.error||h.error||v.error)setNotice("Communications data is not ready. Apply the QScans communications database migration to the QScans Supabase project.");
 },[supabase,uid]);
 useEffect(()=>{load();},[load]);
 useEffect(()=>{
  if(!uid)return;
  const ch=supabase.channel("qscans-comms-"+uid)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"qscans_comms_calls",filter:"callee_id=eq."+uid},payload=>{if(payload.new.status==="ringing")setIncoming(payload.new);load();})
   .on("postgres_changes",{event:"UPDATE",schema:"public",table:"qscans_comms_calls",filter:"caller_id=eq."+uid},payload=>{if(payload.new.status==="ended"||payload.new.status==="declined"||payload.new.status==="missed")setCallState("idle");load();})
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"qscans_comms_messages",filter:"recipient_id=eq."+uid},payload=>{if(payload.new.message_type==="voicemail")load();})
   .subscribe();
  return()=>{supabase.removeChannel(ch);};
 },[supabase,uid,load]);
 const cleanup=()=>{try{pc.current?.close();}catch{}pc.current=null;if(callChannel.current){supabase.removeChannel(callChannel.current);callChannel.current=null;}localStream.current?.getTracks().forEach(t=>t.stop());localStream.current=null;activeCall.current=null;setCallState("idle");};
 useEffect(()=>()=>cleanup(),[]);
 const openChat=async person=>{
  setSelected(person);setTab("messages");
  const {data,error}=await supabase.from("qscans_comms_messages").select("*").or("and(sender_id.eq."+uid+",recipient_id.eq."+person.user_id+"),and(sender_id.eq."+person.user_id+",recipient_id.eq."+uid+")").order("created_at",{ascending:true}).limit(200);
  if(error)setNotice(error.message);else setMessages(data||[]);
 };
 useEffect(()=>{
  if(!selected||tab!=="messages")return;
  const ch=supabase.channel("qscans-chat-"+[uid,selected.user_id].sort().join("-"))
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"qscans_comms_messages"},p=>{const m=p.new;if((m.sender_id===uid&&m.recipient_id===selected.user_id)||(m.sender_id===selected.user_id&&m.recipient_id===uid))setMessages(old=>old.some(x=>x.id===m.id)?old:[...old,m]);})
   .subscribe();
  return()=>{supabase.removeChannel(ch);};
 },[supabase,uid,selected,tab]);
 const sendMessage=async e=>{e?.preventDefault();if(!draft.trim()||!selected)return;const text=draft.trim();setDraft("");const {error}=await supabase.from("qscans_comms_messages").insert({sender_id:uid,recipient_id:selected.user_id,body:text,message_type:"text"});if(error){setDraft(text);setNotice(error.message);}};
 const saveProfile=async e=>{e.preventDefault();setBusy(true);setNotice("");const clean=extension.replace(/[^0-9]/g,"").slice(0,8);if(clean.length<3){setNotice("Choose an extension with at least 3 digits.");setBusy(false);return;}const {data,error}=await supabase.from("qscans_comms_profiles").upsert({user_id:uid,display_name:displayName.trim()||(user?.email||"QScans member").split("@")[0],extension:clean,directory_visible:directoryVisible,availability:"available",updated_at:new Date().toISOString()},{onConflict:"user_id"}).select().single();if(error)setNotice(error.message);else{setProfile(data);setNotice("Your QScans extension and directory profile were saved.");load();}setBusy(false);};
 const addContact=async person=>{const {error}=await supabase.from("qscans_comms_contacts").upsert({owner_id:uid,contact_user_id:person.user_id},{onConflict:"owner_id,contact_user_id",ignoreDuplicates:true});if(error)setNotice(error.message);else{setNotice("Contact added.");load();}};
 const importDeviceContacts=async()=>{
  try{
   if(!navigator.contacts?.select){setNotice("Your browser does not provide the device saved-contacts picker. Open QScans in a supported browser on your phone and choose Import from phone contacts. QScans does not create or fetch contacts from an external contacts API.");return;}
   const picked=await navigator.contacts.select(["name","email","tel"],{multiple:true});
   setImportedContacts(picked||[]);
   setNotice((picked||[]).length+" saved device contact(s) selected. Only the contacts you chose are shown here; QScans does not scan or upload your full address book. Nothing becomes a QScans contact until the recipient accepts an invitation.");
  }catch(e){setNotice(e?.name==="AbortError"?"Contact selection cancelled.":"Contact permission was not granted: "+(e.message||"Please try again."));}
 };
 const inviteByEmail=async emailValue=>{
  const email=String(emailValue||inviteEmail).trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setNotice("Enter a valid email address.");return;}
  setInviteBusy(true);
  try{
   const token=crypto.randomUUID();
   const {error}=await supabase.from("qscans_comms_invites").insert({inviter_id:uid,invitee_email:email,token});
   if(error)throw error;
   const link=new URL("/?invite="+encodeURIComponent(token)+"&info=Communications",window.location.origin).toString();
   const subject=encodeURIComponent("You're invited to connect on QScans");
   const body=encodeURIComponent("Join me on QScans to chat and make voice calls. Create your free account, verify your email, then open Communications to accept this invitation:\n\n"+link);
   window.location.href="mailto:"+encodeURIComponent(email)+"?subject="+subject+"&body="+body;
   setNotice("Invitation created. Your email app will open so you can send it. The recipient must create and verify an account, then accept the invitation.");
   setInviteEmail("");
  }catch(e){setNotice("Could not create invitation: "+(e.message||"Please try again."));}
  finally{setInviteBusy(false);}
 };
 const acceptPendingInvite=async()=>{
  const token=new URLSearchParams(window.location.search).get("invite");
  if(!token||!uid||!user?.email)return;
  const {data,error}=await supabase.from("qscans_comms_invites").select("id,inviter_id,invitee_email,status").eq("token",token).eq("status","pending").maybeSingle();
  if(error){setNotice("Invitation lookup failed: "+error.message);return;}
  if(!data){setNotice("This invitation is invalid, expired, or already accepted.");return;}
  if(data.inviter_id===uid){setNotice("You cannot accept your own invitation.");return;}
  if(data.invitee_email.toLowerCase()!==user.email.toLowerCase()){setNotice("Sign in using the email address that received this invitation.");return;}
  const add=await supabase.from("qscans_comms_contacts").upsert({owner_id:uid,contact_user_id:data.inviter_id},{onConflict:"owner_id,contact_user_id",ignoreDuplicates:true});
  if(add.error){setNotice("Could not add inviter to contacts: "+add.error.message);return;}
  const update=await supabase.from("qscans_comms_invites").update({status:"accepted",accepted_by:uid,accepted_at:new Date().toISOString()}).eq("id",data.id);
  if(update.error){setNotice("Contact added, but invitation status could not be updated: "+update.error.message);return;}
  window.history.replaceState({}, "", window.location.pathname);
  setNotice("Invitation accepted. You can now message or call the person who invited you.");
  load();
 };
 useEffect(()=>{acceptPendingInvite();},[uid,user?.email]);
 const waitForIce=peer=>peer.iceGatheringState==="complete"?Promise.resolve():new Promise(resolve=>{let timer;const done=()=>{if(peer.iceGatheringState==="complete"){peer.removeEventListener("icegatheringstatechange",done);clearTimeout(timer);resolve();}};peer.addEventListener("icegatheringstatechange",done);timer=setTimeout(()=>{peer.removeEventListener("icegatheringstatechange",done);resolve();},8000);});
 const startCall=async person=>{
  try{
   setNotice("");setCallState("connecting");
   const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});localStream.current=stream;
   const peer=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});pc.current=peer;
   stream.getTracks().forEach(t=>peer.addTrack(t,stream));
   peer.ontrack=e=>{if(remoteAudio.current)remoteAudio.current.srcObject=e.streams[0];};
   const offer=await peer.createOffer();await peer.setLocalDescription(offer);await waitForIce(peer);
   const {data,error}=await supabase.from("qscans_comms_calls").insert({caller_id:uid,callee_id:person.user_id,status:"ringing",offer:peer.localDescription.toJSON(),call_type:"audio"}).select().single();
   if(error)throw error;activeCall.current=data.id;setCallState("ringing");
   const applyCallUpdate=async c=>{if(!c)return;if(c.answer&&pc.current&&pc.current.signalingState==="have-local-offer")try{await pc.current.setRemoteDescription(c.answer);}catch(e){setNotice("Could not establish call audio: "+e.message);}if(["ended","declined","missed"].includes(c.status)){cleanup();setNotice("Call "+c.status+".");load();}};
   callChannel.current=supabase.channel("qscans-call-"+data.id).on("postgres_changes",{event:"UPDATE",schema:"public",table:"qscans_comms_calls",filter:"id=eq."+data.id},p=>applyCallUpdate(p.new)).subscribe(status=>{if(status==="SUBSCRIBED")supabase.from("qscans_comms_calls").select("*").eq("id",data.id).maybeSingle().then(({data:current})=>applyCallUpdate(current));});
   peer.onconnectionstatechange=()=>{if(peer.connectionState==="connected")setCallState("connected");if(["failed","disconnected"].includes(peer.connectionState))setNotice("Call connection interrupted. A TURN relay server is needed for some mobile and restricted networks.");};
   activeCall.current=data.id;setNotice("Calling "+(person.display_name||"QScans user")+". Keep this page open while ringing.");
  }catch(e){cleanup();setNotice(e.message||"Microphone permission or call setup failed.");}
 };
 const acceptCall=async()=>{
  if(!incoming)return;
  try{const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});localStream.current=stream;const peer=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});pc.current=peer;stream.getTracks().forEach(t=>peer.addTrack(t,stream));peer.ontrack=e=>{if(remoteAudio.current)remoteAudio.current.srcObject=e.streams[0];};peer.onconnectionstatechange=()=>{if(peer.connectionState==="connected")setCallState("connected");if(["failed","disconnected"].includes(peer.connectionState))setNotice("Call connection interrupted. A TURN relay server is needed for some mobile and restricted networks.");};activeCall.current=incoming.id;await peer.setRemoteDescription(incoming.offer);const answer=await peer.createAnswer();await peer.setLocalDescription(answer);await waitForIce(peer);const {error}=await supabase.from("qscans_comms_calls").update({answer:peer.localDescription.toJSON(),status:"accepted",accepted_at:new Date().toISOString()}).eq("id",incoming.id);if(error)throw error;setIncoming(null);setCallState("connected");setNotice("Call connected.");callChannel.current=supabase.channel("qscans-call-"+incoming.id).on("postgres_changes",{event:"UPDATE",schema:"public",table:"qscans_comms_calls",filter:"id=eq."+incoming.id},p=>{if(p.new.status==="ended"){cleanup();setNotice("Call ended.");load();}}).subscribe();}catch(e){setNotice(e.message);cleanup();}
 };
 const endCall=async()=>{if(activeCall.current)await supabase.from("qscans_comms_calls").update({status:"ended",ended_at:new Date().toISOString()}).eq("id",activeCall.current);cleanup();load();};
 const declineCall=async()=>{if(incoming)await supabase.from("qscans_comms_calls").update({status:"declined",ended_at:new Date().toISOString()}).eq("id",incoming.id);setIncoming(null);};
 useEffect(()=>{if(!incoming)return;const timer=setTimeout(async()=>{await supabase.from("qscans_comms_calls").update({status:"missed",ended_at:new Date().toISOString()}).eq("id",incoming.id).eq("status","ringing");setIncoming(null);load();},45000);return()=>clearTimeout(timer);},[incoming?.id,supabase,load]);
 const recordVoicemail=async()=>{
  if(!selected){setNotice("Choose a QScans contact first.");return;}
  try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});const r=new MediaRecorder(stream);chunks.current=[];r.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data);};r.onstop=async()=>{try{const blob=new Blob(chunks.current,{type:r.mimeType||"audio/webm"});const path=uid+"/"+Date.now()+"-voicemail.webm";const safeType=(blob.type||"audio/webm").split(";")[0];const up=await supabase.storage.from("qscans-comms-voicemail").upload(path,blob,{contentType:safeType});if(up.error)throw up.error;const ins=await supabase.from("qscans_comms_messages").insert({sender_id:uid,recipient_id:selected.user_id,body:"Voice message",message_type:"voicemail",file_path:path});if(ins.error)throw ins.error;setNotice("Voicemail sent.");}catch(e){setNotice(e.message);}finally{stream.getTracks().forEach(t=>t.stop());}};r.start();recorder.current=r;setCallState("recording");setNotice("Recording voicemail. Press Stop recording when finished.");}catch(e){setNotice("Microphone access is required to record voicemail.");}
 };
 const stopVoicemail=()=>{if(recorder.current?.state==="recording")recorder.current.stop();setCallState("idle");};
 const visible=directory.filter(x=>(x.display_name||"").toLowerCase().includes(query.toLowerCase())||(x.extension||"").includes(query));
 return <div className="feature-workspace qcomms">
  <div className="feature-hero"><div><span className="eyebrow">QSCANS COMMUNICATIONS</span><h1>Calls, messages & contacts</h1><p>Connect globally with QScans members, import contacts with permission, invite anyone by email and start private chats or voice calls after they accept.</p></div><PhoneCall size={42}/></div>
  <div className="qcomms-tabs"><button onClick={importDeviceContacts}><Contact size={14}/> Choose phone contacts</button><button onClick={()=>setTab("invite")}><Mail size={14}/> Invite by email</button>{[["directory","Directory"],["contacts","My contacts"],["messages","Messages"],["history","Call history"],["voicemail","Voicemail"],["profile","My extension"]].map(([id,label])=><button className={tab===id?"active":""} onClick={()=>setTab(id)} key={id}>{label}</button>)}</div>
  {notice&&<div className="qcomms-notice" role="status">{notice}</div>}
  {incoming&&<div className="qcomms-incoming"><b>Incoming QScans voice call</b><span>Extension {directory.find(x=>x.user_id===incoming.caller_id)?.extension||"QScans user"}</span><button onClick={acceptCall}><Phone size={15}/> Answer</button><button onClick={declineCall}><PhoneOff size={15}/> Decline</button></div>}
  {callState!=="idle"&&<div className="qcomms-callbar"><span>{callState==="connected"?"Call connected":callState==="recording"?"Recording voicemail":callState==="ringing"?"Calling…":"Connecting…"}</span>{callState==="recording"?<button onClick={stopVoicemail}><Square size={14}/> Stop recording</button>:<button onClick={endCall}><PhoneOff size={14}/> End call</button>}</div>}
  <audio ref={remoteAudio} autoPlay/>
  {tab==="directory"&&<section className="feature-panel"><div className="qcomms-heading"><div><h2>QScans user directory</h2><p>Only users who choose to appear in the directory are listed.</p></div><label><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name or extension"/></label></div><div className="qcomms-list">{visible.map(p=><article key={p.user_id}><div className="qcomms-avatar">{(p.display_name||"Q").slice(0,1).toUpperCase()}</div><div className="qcomms-person"><b>{p.display_name||"QScans member"}</b><span>Extension {p.extension||"Not assigned"} · {p.availability||"available"}</span></div><button onClick={()=>openChat(p)}><MessageCircle size={15}/> Message</button><button onClick={()=>startCall(p)}><Phone size={15}/> Call</button><button className="qcomms-icon" onClick={()=>addContact(p)} title="Request to add contact"><UserPlus size={16}/></button></article>)}{!visible.length&&<p>No directory users found. Ask your contact to enable their QScans directory profile.</p>}</div></section>}
  {tab==="contacts"&&<section className="feature-panel"><h2>My contacts</h2><p>Your saved QScans contacts.</p><div className="qcomms-list">{contactProfiles.map(p=><article key={p.user_id}><div className="qcomms-avatar">{(p.display_name||"Q").slice(0,1).toUpperCase()}</div><div className="qcomms-person"><b>{p.display_name}</b><span>Extension {p.extension}</span></div><button onClick={()=>openChat(p)}>Message</button><button onClick={()=>startCall(p)}>Call</button></article>)}{!contactProfiles.length&&<p>No saved QScans contacts yet. Add people from the directory.</p>}</div></section>}
  {tab==="invite"&&<section className="feature-panel"><h2>Invite anyone by email</h2><p>Invite people who do not yet have a QScans account. They can create a free account, verify their email and accept your invitation before becoming contacts.</p><form className="qcomms-compose" onSubmit={e=>{e.preventDefault();inviteByEmail();}}><input type="email" required value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} placeholder="person@example.com"/><button disabled={inviteBusy}><Send size={16}/> Send invite</button></form>{importedContacts.length>0&&<div className="qcomms-list"><h3>Selected contacts from this device</h3>{importedContacts.map((c,i)=><article key={i}><div className="qcomms-avatar">{(c.name?.[0]?.[0]||"C").toUpperCase()}</div><div className="qcomms-person"><b>{c.name?.[0]||"Device contact"}</b><span>{(c.email||[]).join(", ")||"No email address saved"}</span></div>{c.email?.[0]&&<button onClick={()=>inviteByEmail(c.email[0])}>Invite</button>}</article>)}</div>}<p className="qcomms-foot">Uses your device browser’s native saved-contacts picker. Select only the people you want to invite; QScans does not generate contacts, read the full address book, or sync contacts in the background.</p></section>}\n  {tab==="messages"&&<section className="feature-panel"><div className="qcomms-heading"><div><h2>In-app messaging</h2><p>{selected? "Chat with "+selected.display_name:"Select a contact from the directory to start a conversation."}</p></div><button className="secondary-btn" onClick={()=>setTab("directory")}>Find contacts</button></div>{selected&&<><div className="qcomms-chat">{messages.map(m=><div key={m.id} className={"qcomms-bubble "+(m.sender_id===uid?"mine":"")}>{m.message_type==="voicemail"?<><Voicemail size={15}/> Voice message <button type="button" onClick={async()=>{const {data,error}=await supabase.storage.from("qscans-comms-voicemail").createSignedUrl(m.file_path,300);if(error)setNotice(error.message);else{const a=new Audio(data.signedUrl);a.play().catch(()=>setNotice("Could not play this voicemail."));}}}>Play voicemail</button><small>{new Date(m.created_at).toLocaleString()}</small></>:m.body}<small>{new Date(m.created_at).toLocaleTimeString()}</small></div>)}</div><form className="qcomms-compose" onSubmit={sendMessage}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" maxLength={4000}/><button disabled={!draft.trim()}><Send size={16}/></button><button type="button" onClick={recordVoicemail}><Mic size={16}/></button></form></>}</section>}
  {tab==="history"&&<section className="feature-panel"><h2>Call history</h2><div className="qcomms-list">{history.map(c=><article key={c.id}><Clock/><div className="qcomms-person"><b>{c.caller_id===uid?"Outgoing":"Incoming"} · {c.status}</b><span>{new Date(c.created_at).toLocaleString()}</span></div><span>{c.call_type||"Audio"}</span></article>)}{!history.length&&<p>No calls recorded yet.</p>}</div></section>}
  {tab==="voicemail"&&<section className="feature-panel"><h2>Voicemail</h2><p>Record a voice message and send it privately to a QScans contact from the Messages tab.</p><button className="secondary-btn" onClick={()=>setTab("directory")}>Choose recipient</button><div className="qcomms-list">{voicemails.map(m=><article key={m.id}><Voicemail/><div className="qcomms-person"><b>Voice message from {directory.find(p=>p.user_id===m.sender_id)?.display_name||"QScans user"}</b><span>{new Date(m.created_at).toLocaleString()}</span></div><button onClick={async()=>{const {data,error}=await supabase.storage.from("qscans-comms-voicemail").createSignedUrl(m.file_path,300);if(error)setNotice(error.message);else new Audio(data.signedUrl).play().catch(()=>setNotice("Could not play this voicemail."));}}>Play</button></article>)}{!voicemails.length&&<p>No received voicemails yet.</p>}</div></section>}
  {tab==="profile"&&<section className="feature-panel"><h2>Your QScans extension</h2><p>Set a unique internal extension and choose whether other QScans users can find you.</p><form className="qcomms-profile" onSubmit={saveProfile}><label>Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={80} placeholder="Your name"/></label><label>Extension<input value={extension} onChange={e=>setExtension(e.target.value)} inputMode="numeric" maxLength={8} placeholder="e.g. 204"/></label><label className="qcomms-visibility"><input type="checkbox" checked={directoryVisible} onChange={e=>setDirectoryVisible(e.target.checked)}/> Show me in the QScans global user directory</label><button className="primary-btn" disabled={busy}>Save extension</button></form>{profile&&<p className="qcomms-foot"><ShieldCheck size={14}/> Your directory visibility setting has been saved.</p>}</section>}
  <p className="qcomms-foot"><ShieldCheck size={14}/> Calls and messages are only between registered QScans accounts. Invitations require the recipient to create an account and explicitly accept before they become contacts. Browser calls need microphone permission and may need TURN relay support on restrictive networks. This does not dial ordinary mobile or landline numbers.</p>
 </div>;
}
