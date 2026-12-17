"use client";
import {useEffect,useRef,useState} from "react";
import {supabase,isDemo} from "@/lib/supabase";
import {Phone,PhoneOff,Mic,MicOff} from "lucide-react";

// Sentence graph ranking for browsers without a local generative model.
function rankLines(lines:string[],full:boolean){
  const terms=lines.map(l=>new Set(l.replace(/^[^:]+: /,"").toLowerCase().match(/[\p{L}\d]{3,}/gu)?.filter(w=>!["the","that","this","and","for","are","you","with","have"].includes(w))));
  const graph=terms.map(a=>terms.map((b,i)=>a===b?0:[...a].filter(t=>b.has(t)).length/Math.sqrt((a.size||1)*(b.size||1))));
  const sums=graph.map(row=>row.reduce((s,v)=>s+v,0)||1);
  let scores=lines.map(()=>1);
  for(let n=0;n<12;n++)scores=graph.map(row=>.15+.85*row.reduce((s,v,j)=>s+v*scores[j]/sums[j],0));
  const ranked=lines.map((line,i)=>({line,i,score:scores[i]+(/\b(agreed|decided|will|due|next|todo|must|deadline|action|blocked|approved)\b/i.test(line)?1:0)+Math.min(.6,terms[i].size/20)}));
  return ranked.sort((a,b)=>b.score-a.score).slice(0,full?Math.max(3,Math.ceil(lines.length*.55)):Math.min(4,Math.ceil(lines.length*.3))).sort((a,b)=>a.i-b.i).map(r=>"• "+r.line).join("\n");
}
async function summarize(lines:string[],full:boolean){
  const api=(window as any).Summarizer;
  const chunks:string[][]=[];
  for(const line of lines){
    for(const piece of line.match(/[\s\S]{1,2400}/g)||[]){
      const last=chunks.at(-1);
      if(!last||last.length>=80||last.join("\n").length+piece.length>3000)chunks.push([piece]);
      else last.push(piece);
    }
  }
  let model;
  try{
    if(api&&await api.availability()==="available"){
      model=await api.create({type:full?"tldr":"key-points",length:full?"long":"short",format:"plain-text"});
      const results=[];
      for(const part of chunks)results.push(await model.summarize(part.join("\n")));
      return "On-device AI\n"+results.join("\n");
    }
  }catch{}finally{model?.destroy?.()}
  return "Local highlights · TextRank\n"+chunks.map(c=>rankLines(c,full)).join("\n");
}

type Room={token:string;busy:boolean;mine:boolean;offer?:string;answer?:string};
type Call={pc:RTCPeerConnection;token:string;stream?:MediaStream;channel?:RTCDataChannel;recognizer?:any;poll?:number;timeout?:number;owner:boolean;joined?:boolean};
export default function Discussion({note,open,messages}:{note:string;open:boolean;messages:{from:string;text:string}[]}){
 const sample=note==="trail-map"?["Maya: Can we keep the last three trail maps offline?","Eli: Yes. The tile cache fits within our storage limit.","Theo: We should test a route without cell service.","Maya: Agreed. We will sync on Wi-Fi and add an offline badge.","Eli: I will deliver the tile endpoint by Thursday.","Theo: I’ll test airplane mode on Saturday and send a report."]:messages.map(m=>m.from+": "+m.text);
 const [room,setRoom]=useState<Room|null>(null);
 const [state,status]=useState("");
 const [info,tell]=useState("");
 const [muted,mute]=useState(false);
 const [captions,caption]=useState(false);
 const [peerCaptions,peerCaption]=useState(false);
 const [lines,update]=useState<string[]>([]);
 const [summary,show]=useState("");
 const [blocked,unblock]=useState(false);
 const current=useRef<Call|null>(null);
 const audio=useRef<HTMLAudioElement>(null);
 async function signal(action:string,token?:string,sdp?:string){
   const {data,error}=await supabase.rpc("ns_audio",{nid:note,action,token,sdp});
   if(error)throw new Error(error.message);
   return data as Room|null;
 }
 function stopSpeech(c:Call){
   const r=c.recognizer;c.recognizer=null;
   if(r){r.onend=null;r.abort()}
   if(c.channel?.readyState==="open")c.channel.send(JSON.stringify({enabled:false}));
   caption(false);
 }
 function end(c:Call|null,reason="Call ended"){
   if(!c||current.current!==c)return;
   current.current=null;
   clearInterval(c.poll);clearTimeout(c.timeout);
   stopSpeech(c);
   c.stream?.getTracks().forEach(t=>t.stop());
   c.pc.close();
   if(audio.current)audio.current.srcObject=null;
   if(c.owner||c.joined)void signal("leave",c.token).catch(()=>{});
   setRoom(null);status("");tell(reason);mute(false);peerCaption(false);unblock(false);
 }
 useEffect(()=>{
   const leave=()=>end(current.current);
   window.addEventListener("pagehide",leave);
   return ()=>{window.removeEventListener("pagehide",leave);leave()};
 },[note]);
 useEffect(()=>{
   if(isDemo||!open||state)return;
   let live=true;
   const check=()=>signal("peek").then(r=>{if(live)setRoom(r)}).catch(()=>{if(live)tell("Call availability unavailable")});
   check();const timer=setInterval(check,5000);
   return ()=>{live=false;clearInterval(timer)};
 },[open,state,note]);
 function wire(c:Call,ch:RTCDataChannel){
   c.channel=ch;
   ch.onmessage=event=>{
     if(current.current!==c)return;
     try{
       const data=JSON.parse(event.data);
       if(typeof data.enabled==="boolean")peerCaption(data.enabled);
       if(typeof data.line==="string")update(prev=>[...prev,"Peer: "+data.line.slice(0,4000)]);
     }catch{}
   };
 }
 async function play(){
   try{await audio.current?.play();unblock(false)}catch{unblock(true)}
 }
 async function start(join:boolean){
   if(isDemo){status("Simulated call");tell("No microphone access. Start the transcript to see a sample discussion.");update([]);show("");return}
   if(current.current)return;
   if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection){tell("Audio calls require microphone and WebRTC support.");return}
   const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
   const c:Call={pc,token:join?room!.token:crypto.randomUUID(),owner:!join};
   current.current=c;status("Connecting…");tell("");update([]);show("");
   try{
     const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
     if(current.current!==c){stream.getTracks().forEach(t=>t.stop());return}
     c.stream=stream;
     for(const track of stream.getAudioTracks())pc.addTrack(track,stream);
     pc.ontrack=e=>{if(audio.current&&current.current===c){audio.current.srcObject=e.streams[0]||new MediaStream([e.track]);void play()}};
     pc.onconnectionstatechange=()=>{
       if(current.current!==c)return;
       if(pc.connectionState==="connected"){clearTimeout(c.timeout);status("Live")}
       if(["failed","closed"].includes(pc.connectionState))end(c,"Connection failed. Try another network.");
     };
     c.timeout=window.setTimeout(()=>end(c,"Call timed out"),90000);
     if(join){
       pc.ondatachannel=e=>wire(c,e.channel);
       const incoming=await signal("join",c.token);
       if(!incoming?.offer||incoming.token!==c.token)throw Error("Call no longer available");
       await pc.setRemoteDescription({type:"offer",sdp:incoming.offer});
     }else wire(c,pc.createDataChannel("captions"));
     await pc.setLocalDescription(join?await pc.createAnswer():await pc.createOffer());
     if(pc.iceGatheringState!=="complete")await new Promise<void>(resolve=>{
       const timer=setTimeout(resolve,5000);
       pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==="complete"){clearTimeout(timer);resolve()}};
     });
     if(current.current!==c)return;
     await signal(join?"answer":"offer",c.token,pc.localDescription!.sdp);
     c.joined=true;
     if(current.current!==c){await signal("leave",c.token);return}
     if(!join)status("Waiting for collaborator…");
     let polling=false;
     const poll=async()=>{
       if(polling||current.current!==c)return;
       polling=true;
       try{
         const r=await signal("poll",c.token);
         if(current.current!==c)return;
         if(r?.token!==c.token){end(c);return}
         if(!join||!r.answer||pc.remoteDescription)return;
         await pc.setRemoteDescription({type:"answer",sdp:r.answer});
       }catch{end(c,"Signaling interrupted")}finally{polling=false}
     };
     c.poll=window.setInterval(poll,3500);
   }catch(e){end(c,e instanceof Error?e.message:"Unable to start audio")}
 }
 function transcribe(){
   const c=current.current;if(!c)return;
   if(c.recognizer){stopSpeech(c);return}
   const Speech=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
   if(!Speech){tell("Speech recognition is unavailable in this browser.");return}
   if(c.channel?.readyState!=="open"){tell("Waiting for the transcript channel. Try again shortly.");return}
   if(!confirm("Transcribe your microphone and share your words with the other caller? Your browser may process speech online. Use headphones to avoid picking up other voices."))return;
   const r=new Speech();c.recognizer=r;r.continuous=true;r.lang=navigator.language;
   r.onresult=(e:any)=>{
     if(current.current!==c||c.recognizer!==r||!c.stream?.getAudioTracks()[0]?.enabled)return;
     for(let i=e.resultIndex;i<e.results.length;i++){
       if(!e.results[i].isFinal)continue;
       const line=e.results[i][0].transcript.trim().slice(0,4000);
       if(!line)continue;
       update(prev=>[...prev,"Me: "+line]);
       if(c.channel?.readyState==="open")c.channel.send(JSON.stringify({line}));
     }
   };
   r.onend=()=>{if(c.recognizer===r){stopSpeech(c);tell("Transcription stopped. Tap Transcribe me to resume.")}};
   r.onerror=(e:any)=>{if(c.recognizer===r){stopSpeech(c);tell("Speech recognition stopped · "+e.error)}};
   try{r.start();caption(true);tell("");c.channel.send(JSON.stringify({enabled:true}))}
   catch{stopSpeech(c);tell("Unable to start speech recognition.")}
 }
 const [source,choose]=useState("Chat");
 const [working,busy]=useState(false);
 const content=source==="Chat"?messages.filter(m=>m.text?.trim()).map(m=>m.from+": "+m.text):lines;
 async function recap(full:boolean){
   busy(true);show("");
   try{show(await summarize(content,full))}catch{show("Could not summarize this discussion.")}finally{busy(false)}
 }
 const button="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 font-medium bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 disabled:opacity-50";
 return <section className="px-3 text-xs">
   <audio ref={audio} autoPlay playsInline/>
   {(open||state)&&<div className="flex flex-wrap gap-2 items-center pb-2">
     {state?<><span role="status" className="font-medium text-emerald-600">{state}</span>
       <button className={button} onClick={()=>{
         if(isDemo){mute(!muted);return}
         const c=current.current;if(!c?.stream)return;
         if(!muted)stopSpeech(c);
         for(const t of c.stream.getAudioTracks())t.enabled=muted;
         mute(!muted);
       }}>{muted?<MicOff size={15}/>:<Mic size={15}/>}{muted?"Unmute":"Mute"}</button>
       <button className="bg-red-600 text-white rounded-lg px-3 py-2 flex items-center gap-1" onClick={()=>{if(isDemo){status("");tell("Demo call ended");mute(false);caption(false)}else end(current.current)}}><PhoneOff size={15}/>Leave</button>
       {isDemo&&<button className={button} onClick={()=>{update(sample);choose("Call");caption(true);tell("Sample transcript ready");show("")}}>Show sample transcript</button>}
       {state==="Live"&&<button disabled={muted} onClick={transcribe} className={button}>{captions?"Stop transcription":"Transcribe me"}</button>}
       {peerCaptions&&<span>Peer sharing captions</span>}
       {blocked&&<button className={button} onClick={play}>Enable sound</button>}
     </>:<button className={button} disabled={room?.busy||room?.mine} onClick={()=>start(!!room)}><Phone size={15}/>{room?.busy?"Call full":room?.mine?"Call already open":room?"Join call":isDemo?"Try demo call":"Start audio call"}</button>}
     {info&&<span role="status">{info}</span>}
   </div>}
   {open&&<div className="pb-2 space-y-2">
     {state&&!isDemo&&<p>Two-person call · Open Chat on the same note to join. Each person controls their own transcription.</p>}
     {lines.length>0&&<details><summary>Shared transcript · available until you leave this note or start another call</summary>
       <pre className="max-h-32 overflow-auto whitespace-pre-wrap font-sans select-text">{lines.join("\n")}</pre></details>}
     <div className="flex items-center flex-wrap gap-1">
       <select aria-label="Summary source" disabled={working} value={source} onChange={e=>{choose(e.target.value);show("")}} className="bg-transparent p-1">
         <option>Chat</option><option>Call</option>
       </select>
       <button className={button} disabled={!content.length||working} onClick={()=>recap(true)}>Summarize everything</button>
       <button className={button} disabled={!content.length||working} onClick={()=>recap(false)}>Main points</button>
     </div>
     {source==="Call"&&!lines.length&&<p>Enable transcription during your call first.</p>}
     {working&&<span>Summarizing…</span>}
     {summary&&<div className="bg-zinc-100 dark:bg-zinc-800 rounded-lg p-3 whitespace-pre-wrap select-text max-h-44 overflow-auto text-sm"><button onClick={()=>show("")} className="float-right text-indigo-500">Close</button>{summary}</div>}
   </div>}
 </section>
}
