"use client";
import {useId,useState,useRef,useEffect,type ReactNode} from "react";
import MoodSticker from "./MoodSticker";
import {useBack} from "../lib/useBack";
import {tracks,moods,pack,unpack,photo,type Extras} from "../lib/day";
import {Ellipsis,Save,Camera,Images,FolderOpen,Frown,Meh,Smile,Angry,Palette,Music,Sticker,SlidersHorizontal} from "lucide-react";

const styles=[
 ["stamp","Stamp","#1e40af","#eff6ff","✉","Georgia, serif"],
 ["cool","Coastal","#153961","linear-gradient(145deg,#e0f5ff,#a7d8f7)","☼","sans-serif"],
 ["metal","Metal","#fafafa","repeating-linear-gradient(120deg,#191a1c,#45484c 2px,#202328 5px)","✠","Impact, fantasy"],
 ["vintage","Vintage","#653a21","radial-gradient(ellipse at center,#fff1cd,#e8c89a)","✉","Georgia, serif"],
 ["film","35mm","#ffd290","linear-gradient(130deg,#271c17,#121011)","◉","monospace"],
 ["love","Rose","#771743","linear-gradient(135deg,#ffe4eb,#f8bfd4)","♡","Georgia, serif"],
 ["dark","Midnight","#e0e7ff","radial-gradient(circle at top right,#40347b,#101529 65%)","☾","serif"],
 ["paper","Journal","#254367","repeating-linear-gradient(#fcfaf3 0 25px,#ccdbea 25px 26px)","✎","cursive"],
 ["mint","Botanical","#194636","linear-gradient(35deg,#b6d6b3,#eef6df)","❧","Georgia, serif"],
 ["pop","Pop art","#211832","repeating-radial-gradient(circle at top left,#ffdb45 0 20px,#ffcc39 21px 40px)","★","Impact, sans-serif"],
 ["neon","Neon","#83fff1","linear-gradient(115deg,#111827,#471263)","ϟ","monospace"],
 ["clay","Terracotta","#ffeed8","linear-gradient(145deg,#8b382b,#ac4c2a)","◒","Georgia, serif"],
 ["snow","Minimal","#212126","#fafafa","•","sans-serif"]
];
let stopCurrent:(()=>void)|undefined;
let feedAudio:HTMLAudioElement|undefined;
function Player({id,active}:{id:number;active?:boolean}){
 const [failure,warn]=useState("");
 const [playing,set]=useState(false);
 const stop=useRef<(()=>void)|null>(null);
 useEffect(()=>{
   if(active===undefined)return;
   stop.current?.();warn("");
   if(!active)return ()=>stop.current?.();
   const timer=window.setTimeout(()=>{if(!stop.current && !document.hidden)play(true)},180);
   return ()=>{window.clearTimeout(timer);stop.current?.()};
 },[active,id]);
 useEffect(()=>()=>stop.current?.(),[id]);
 const song=tracks[id];
 if(!song)return null;
 function play(automatic=false){
  if(!automatic && stop.current){stop.current();return}
  stopCurrent?.();
  warn("");
  const beat=60/([112,64,70,96,88,78,134,76][Math.floor(id/2)]+id%2*6);
  const root=[60,57,62,65,55,58,59,52][Math.floor(id/2)]+id%2*2;
  const minor=[1,4,7].includes(Math.floor(id/2));
  const chords=minor?[[0,3,7],[-4,0,3],[-9,-5,-2],[-2,2,5]]:[[0,4,7],[-5,-1,2],[-3,0,4],[-7,-3,0]];
  // Build a PCM clip synchronously so play() stays inside the user gesture on mobile.
  const rate=22050, frames=Math.ceil((32*beat+1)*rate);
  const pcm=new Float32Array(frames);
  function tone(n:number,t:number,length:number,v:number,bass=false){
   const omega=2*Math.PI*440*2**((n-69)/12)/rate;
   const offset=Math.round(t*rate),len=Math.min(frames-offset,Math.ceil(length*rate));
   const decay=Math.exp(-6/len);
   let amplitude=v;
   for(let i=0;i<len;i++){
    pcm[offset+i]+=Math.sin(i*omega)*amplitude*Math.min(1,i/(rate*.02))*(bass?1:.88);
    amplitude*=decay;
   }
  }
  const start=.02;
  for(let bar=0;bar<8;bar++){
   const c=chords[(bar*(id%2?3:1))%4],t=start+bar*4*beat;
   tone(root+c[0]-12,t,4*beat,.15,true);
   c.forEach(n=>tone(root+n,t,4*beat,.055));
   const motif=id%2?[2,1,0,1,2,0,1,0]:[0,1,2,1,0,2,1,2];
   motif.forEach((k,i)=>{if(i%2===0||beat<.6||bar%2)tone(root+12+c[(k+Math.floor(id/2)+bar)%3],t+i*beat/2,beat*1.4,.085)});
  }
  const buffer=new ArrayBuffer(44+frames*2),wav=new DataView(buffer);
  const tag=(i:number,s:string)=>[...s].forEach((c,j)=>wav.setUint8(i+j,c.charCodeAt(0)));
  tag(0,"RIFF");wav.setUint32(4,buffer.byteLength-8,true);tag(8,"WAVEfmt ");
  wav.setUint32(16,16,true);wav.setUint16(20,1,true);wav.setUint16(22,1,true);
  wav.setUint32(24,rate,true);wav.setUint32(28,2*rate,true);wav.setUint16(32,2,true);wav.setUint16(34,16,true);
  tag(36,"data");wav.setUint32(40,frames*2,true);
  pcm.forEach((v,i)=>wav.setInt16(44+i*2,Math.max(-1,Math.min(1,v*1.8))*32767,true));
  const url=URL.createObjectURL(new Blob([buffer],{type:"audio/wav"}));
  const audio=active===undefined ? new Audio() : (feedAudio??=new Audio());
 audio.src=url;
 audio.loop=active===true;
  const finish=()=>{
   if(stop.current!==finish)return;
   audio.onended=null;audio.pause();audio.removeAttribute("src");URL.revokeObjectURL(url);set(false);stop.current=null;
   if(stopCurrent===finish)stopCurrent=undefined;
  };
  stop.current=stopCurrent=finish;
  audio.onended=finish;
  set(true);
  audio.play().catch(()=>{if(stop.current===finish){finish();warn(active?"Tap to enable sound":"Playback failed. Tap to retry.")}});
 }
 return <button type="button" className="text-sm font-medium py-2" onClick={()=>play()}>{playing?"■ Stop":"▶ Play"} · {song.name} {failure}</button>
}

type Props={active?:boolean;template?:string;note?:string;image?:string|null;mood?:string;weather?:string;date?:string;children?:ReactNode;
 onEdit?:(text:string)=>void;onSave?:()=>void;change?:(value:Extras,save?:boolean)=>void};
export default function Postcard({active,template,note="",image,mood,weather,date,onEdit,onSave,change}:Props){
 const d=unpack(image);
 const [,name,ink,base,mark,fontFamily]=styles.find(s=>s[0]===template)||styles[1];
 const tint=d.colors?.[template||"cool"];
 const rgb=tint?.slice(1).match(/../g)?.map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 const color=rgb?(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.22?"#10131b":"#ffffff"):ink;
 const background=tint?"linear-gradient("+tint+"df,"+tint+"e8),"+base:base;
 const [full,view]=useState<string>();
 const board=useRef<HTMLDivElement>(null);
 const clip="stamp"+useId().replace(/[^a-z0-9_-]/gi,"");
 const holder=useRef<HTMLDivElement>(null);
 const [layout,resize]=useState({scale:1,height:0});
 useEffect(()=>{
   const box=holder.current,card=board.current;
   if(!box||!card)return;
   const measure=()=>{
     const scale=box.clientWidth/420,height=Math.ceil(card.offsetHeight*scale);
     if(scale>0)resize(old=>old.scale===scale&&old.height===height?old:{scale,height});
   };
   const observer=new ResizeObserver(measure);
   observer.observe(box);observer.observe(card);measure();
   return ()=>observer.disconnect();
 },[]);
 useBack(!!full,()=>view(undefined),20);
 const drag=useRef<{id:number;pointer:number;dx:number;dy:number;x:number;y:number}|null>(null);
 useEffect(()=>{
  const el=board.current;if(!el||!change)return;
  const lock=(e:TouchEvent)=>{if(drag.current&&e.cancelable)e.preventDefault()};
  el.addEventListener("touchmove",lock,{passive:false});
  return ()=>el.removeEventListener("touchmove",lock);
 },[!!change]);
 function finishDrag(pointer:number){
  const state=drag.current;
  if(!state||state.pointer!==pointer)return;
  drag.current=null;
  change?.({...d,stickers:d.stickers.map((v,i)=>i===state.id?{...v,x:state.x,y:state.y}:v)},true);
 }
 const frame=template==="metal"?"ridge":template==="vintage"?"double":template==="film"?"dashed":"solid";
 return <div className="my-3">
  {template==="stamp" && (<svg width="0" height="0" className="absolute">
        <defs>
          <clipPath id={clip} clipPathUnits="objectBoundingBox">
            <path d="M0.04,0.02 
              Q0.06,0 0.08,0.02 Q0.10,0 0.12,0.02 Q0.14,0 0.16,0.02 Q0.18,0 0.20,0.02 
              Q0.22,0 0.24,0.02 Q0.26,0 0.28,0.02 Q0.30,0 0.32,0.02 Q0.34,0 0.36,0.02 
              Q0.38,0 0.40,0.02 Q0.42,0 0.44,0.02 Q0.46,0 0.48,0.02 Q0.50,0 0.52,0.02 
              Q0.54,0 0.56,0.02 Q0.58,0 0.60,0.02 Q0.62,0 0.64,0.02 Q0.66,0 0.68,0.02 
              Q0.70,0 0.72,0.02 Q0.74,0 0.76,0.02 Q0.78,0 0.80,0.02 Q0.82,0 0.84,0.02 
              Q0.86,0 0.88,0.02 Q0.90,0 0.92,0.02 Q0.94,0 0.96,0.02 
              L0.98,0.04 
              Q1,0.06 0.98,0.08 Q1,0.10 0.98,0.12 Q1,0.14 0.98,0.16 Q1,0.18 0.98,0.20 
              Q1,0.22 0.98,0.24 Q1,0.26 0.98,0.28 Q1,0.30 0.98,0.32 Q1,0.34 0.98,0.36 
              Q1,0.38 0.98,0.40 Q1,0.42 0.98,0.44 Q1,0.46 0.98,0.48 Q1,0.50 0.98,0.52 
              Q1,0.54 0.98,0.56 Q1,0.58 0.98,0.60 Q1,0.62 0.98,0.64 Q1,0.66 0.98,0.68 
              Q1,0.70 0.98,0.72 Q1,0.74 0.98,0.76 Q1,0.78 0.98,0.80 Q1,0.82 0.98,0.84 
              Q1,0.86 0.98,0.88 Q1,0.90 0.98,0.92 Q1,0.94 0.98,0.96 
              L0.96,0.98 
              Q0.94,1 0.92,0.98 Q0.90,1 0.88,0.98 Q0.86,1 0.84,0.98 Q0.82,1 0.80,0.98 
              Q0.78,1 0.76,0.98 Q0.74,1 0.72,0.98 Q0.70,1 0.68,0.98 Q0.66,1 0.64,0.98 
              Q0.62,1 0.60,0.98 Q0.58,1 0.56,0.98 Q0.54,1 0.52,0.98 Q0.50,1 0.48,0.98 
              Q0.46,1 0.44,0.98 Q0.42,1 0.40,0.98 Q0.38,1 0.36,0.98 Q0.34,1 0.32,0.98 
              Q0.30,1 0.28,0.98 Q0.26,1 0.24,0.98 Q0.22,1 0.20,0.98 Q0.18,1 0.16,0.98 
              Q0.14,1 0.12,0.98 Q0.10,1 0.08,0.98 Q0.06,1 0.04,0.98 
              L0.02,0.96 
              Q0,0.94 0.02,0.92 Q0,0.90 0.02,0.88 Q0,0.86 0.02,0.84 Q0,0.82 0.02,0.80 
              Q0,0.78 0.02,0.76 Q0,0.74 0.02,0.72 Q0,0.70 0.02,0.68 Q0,0.66 0.02,0.64 
              Q0,0.62 0.02,0.60 Q0,0.58 0.02,0.56 Q0,0.54 0.02,0.52 Q0,0.50 0.02,0.48 
              Q0,0.46 0.02,0.44 Q0,0.42 0.02,0.40 Q0,0.38 0.02,0.36 Q0,0.34 0.02,0.32 
              Q0,0.30 0.02,0.28 Q0,0.26 0.02,0.24 Q0,0.22 0.02,0.20 Q0,0.18 0.02,0.16 
              Q0,0.14 0.02,0.12 Q0,0.12 0.02,0.10 Q0,0.08 0.02,0.06 Q0,0.04 0.02,0.02 Z" />
          </clipPath>
        </defs>
      </svg>)}
  <div ref={holder} className="relative overflow-hidden" style={{height:layout.height||220}}>
  <div ref={board} style={{width:420,transformOrigin:"top left",transform:"scale("+layout.scale+")",
   ...(template==="stamp"?{clipPath:"url(#"+clip+")",padding:28,boxShadow:"inset 0 0 0 19px #bfdbfe"}:{}),
   color,background,fontFamily,borderStyle:frame,borderWidth:frame==="solid"?1:5,borderColor:color+"55",borderRadius:template==="film"?3:18}} className="relative p-4 overflow-hidden shadow-sm">
   <div className="flex items-center justify-between gap-3 mb-3 text-xs uppercase tracking-widest">
    <span>{mark} {date||name}</span><span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 capitalize tracking-normal text-sm font-medium" style={{backgroundColor:color+"16"}}><MoodSticker mood={mood||"neutral"} size={32}/>{mood}</span>
   </div>
   {d.photos.length>0 && <div className="grid grid-cols-2 gap-1.5 mb-3">
    {d.photos.map((src,i)=><button type="button" key={i} onClick={()=>view(src)} className={i===0&&d.photos.length%2?"col-span-2":""}>
     <img alt={"Photo "+(i+1)} src={src} loading="lazy" className="w-full object-cover" style={{aspectRatio:d.photos.length===1?"4/3":i===0&&d.photos.length%2?"2/1":"1",borderRadius:template==="film"?0:8}}/>
    </button>)}
   </div>}
   {!!d.photos.length&&<hr className="my-4 border-t" style={{borderColor:color+"55"}}/>}
   <div className="relative min-h-28 text-lg leading-relaxed whitespace-pre-wrap break-words">
    <p style={{visibility:onEdit?"hidden":"visible"}}>{note+"\u200b"}</p>
    {onEdit&&<textarea aria-label="My Day message" className="absolute inset-0 w-full h-full resize-none overflow-hidden bg-transparent p-0 border-0 placeholder:text-current placeholder:opacity-60" style={{color,font:"inherit",lineHeight:"inherit",overflowWrap:"break-word"}} placeholder="What made today yours?" value={note} onChange={e=>onEdit(e.target.value)} onBlur={onSave}/>}
   </div>
   {d.updates?.map((entry,index)=><div key={index} className="pt-3 mt-3 border-t" style={{borderColor:color+"35"}}>
     <span className="text-xs font-medium opacity-75">{entry.time}</span>
     <p className="whitespace-pre-wrap break-words text-lg leading-relaxed">{entry.text}</p>
   </div>)}
   {d.signature && <p style={{fontFamily:"cursive"}} className="text-right text-xl break-words">— {d.signature}</p>}
   <div className="flex justify-between items-center flex-wrap text-xs gap-2 mt-2">
    <span>{[d.weather||weather,d.place].filter(Boolean).join(" · ")}</span>
    {d.song!==null && <Player id={d.song} active={active}/>}
   </div>
   {d.stickers.map((s,i)=><span key={i} className="absolute select-none text-3xl grid place-items-center" style={{width:60,height:60,WebkitTouchCallout:"none",WebkitUserSelect:"none",left:s.x+"%",top:s.y+"%",transform:"translate(-50%,-50%)",touchAction:"none",pointerEvents:change?"auto":"none",cursor:"grab"}}
    onContextMenu={e=>e.preventDefault()}
    onPointerDown={e=>{
     if(!change||drag.current)return;
     e.preventDefault();e.stopPropagation();
     const r=e.currentTarget.getBoundingClientRect();
     drag.current={id:i,pointer:e.pointerId,dx:e.clientX-r.left-r.width/2,dy:e.clientY-r.top-r.height/2,x:s.x,y:s.y};
     e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
     const state=drag.current;
     if(!state||state.pointer!==e.pointerId||!board.current)return;
     e.preventDefault();e.stopPropagation();
     const r=board.current.getBoundingClientRect();
     const clamp=(v:number)=>Math.min(94,Math.max(6,v*100));
     state.x=clamp((e.clientX-state.dx-r.left)/r.width);
     state.y=clamp((e.clientY-state.dy-r.top)/r.height);
     e.currentTarget.style.left=state.x+"%";e.currentTarget.style.top=state.y+"%";
    }} onPointerUp={e=>finishDrag(e.pointerId)} onPointerCancel={e=>finishDrag(e.pointerId)} onLostPointerCapture={e=>finishDrag(e.pointerId)}>{s.icon}</span>)}
  </div>
  </div>
  {full && <div role="dialog" aria-label="Photo viewer" className="fixed inset-0 z-[90] bg-black/95 flex items-center justify-center" onClick={e=>{e.stopPropagation();view(undefined)}}>
   <button autoFocus onKeyDown={e=>{if(e.key==="Escape")view(undefined)}} className="absolute right-4 top-4 text-white p-3">Close ×</button>
   <img alt="Full photo" src={full} className="max-h-[92dvh] max-w-full object-contain"/>
  </div>}
 </div>
}

type Day={mood:string;template:string;note:string;image:string|null};
type LinkedNote={id:string;title:string};
export function Studio({value,update,date,shared,saveDay,notes=[],openNote,noteHref}:{noteHref?:(id:string)=>string;notes?:LinkedNote[];openNote?:(id:string)=>void;saveDay:()=>void;value:Day;update:(patch:Partial<Day>,save?:boolean)=>void;date:string;shared:boolean}){
 const {mood,template,image}=value;
 const d=unpack(image);
 const change=(data:Extras,save=true)=>update({image:pack(data)},save);
 const [category,filter]=useState("");
 const [busy,working]=useState(false);
 const [notice,report]=useState("");
 const active=useRef(true);
 const latest=useRef({d,change});
 latest.current={d,change};
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 async function add(files:File[]){
  if(!files.length||busy)return;
  working(true);report("");
  const space=8-d.photos.length;
  const added:string[]=[];
  const rejected:string[]=[];
  for(const f of files.slice(0,space)){
   try{added.push(await photo(f))}catch{rejected.push(f.name)}
  }
  if(!active.current)return;
  const now=latest.current;
  if(added.length)now.change({...now.d,photos:[...now.d.photos,...added]});
  report([files.length>space?"Up to 8 photos per day.":"",rejected.length?"Could not open "+rejected.join(", "):""].join(" ").trim());
  working(false);
 }
 const field="rounded-lg border px-2 py-2 bg-transparent min-w-0";
 const selected="bg-indigo-600 text-white border-indigo-600";
 const group=category||moods.find(m=>m.toLowerCase()===mood)||(mood==="angry"?"Energetic":"Peaceful");
 const [panel,open]=useState("");
 const [addition,compose]=useState("");
 const [editing,edit]=useState<number|null>(null);
 const [query,search]=useState("");
 const linked=d.noteIds||[];
 const entries=d.updates||[];
 const closeExtra=()=>{open("");compose("");edit(null);search("")};
 const startExtra=(name:string,index:number|null=null)=>{
  if(panel==="add"&&addition.trim()&&!confirm("Discard your unsaved update?"))return;
  edit(index);compose(index===null?"":entries[index].text);search("");open(name);
 };
 const [more,showMore]=useState(false);
 useBack(more||!!panel,()=>more?showMore(false):startExtra(""),3);
 const extras=["Peaceful","Creative","Focused","Romantic","Energetic","Reflective"];
 const other=extras.find(label=>label.toLowerCase()===mood);
 const tones=["#3663b6","#64748b","#b45309","#c43746"];
 const feelings=[["Sad",Frown],["Neutral",Meh],["Happy",Smile],["Angry",Angry]] as const;
 const tools=[["Photos",Images],["Design",Palette],["Music",Music],["Stickers",Sticker],["Details",SlidersHorizontal]] as const;
 return <div className="space-y-3 text-sm">
  <div className="flex items-center justify-between">
   <span className="font-medium">Mood</span>
   <button type="button" onMouseDown={e=>e.preventDefault()} disabled={busy} className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 hover:brightness-110 active:scale-95 disabled:opacity-50" onClick={saveDay}><Save size={16}/>Save day</button>
  </div>
  <div role="group" aria-label="Mood" className="grid grid-cols-5 gap-1">
   {feelings.map(([label,Icon],i)=>{
    const id=label.toLowerCase(),active=mood===id;
    return <button type="button" key={id} aria-pressed={active} onClick={()=>{showMore(false);update({mood:id})}}
     className="flex flex-col items-center gap-1.5 rounded-2xl py-2 text-xs transition active:scale-95" style={{background:active?tones[i]+"20":undefined,fontWeight:active?700:400}}>
     <MoodSticker mood={id} size={44}/>{label}
    </button>
   })}
   <button type="button" aria-label="More moods" aria-expanded={more} onClick={()=>showMore(!more)} className={"flex flex-col items-center gap-1.5 rounded-2xl py-2 text-xs "+(other||more?"bg-indigo-500/15 font-semibold":"")}>
    <span className="rounded-full p-2 bg-indigo-500/10"><Ellipsis size={24}/></span><span className="max-w-full truncate">{other||"More"}</span>
   </button>
  </div>
  {more&&<div className="grid grid-cols-3 gap-1 rounded-xl border p-2">{extras.map(label=><button key={label} aria-pressed={label===other} className={"rounded-lg text-xs py-2 "+(other===label?selected:"hover:bg-indigo-500/10")} onClick={()=>{update({mood:label.toLowerCase()});showMore(false)}}><span className="flex flex-col items-center gap-1"><MoodSticker mood={label}/>{label}</span></button>)}</div>}
  <Postcard {...value} date={date} change={change} onEdit={note=>update({note},false)} onSave={()=>update({})}/>
  <div className="flex gap-2 flex-wrap">
   <button type="button" className="flex-1 rounded-xl bg-indigo-600 text-white px-3 py-2.5 font-medium" onClick={()=>startExtra("add")}>+ Add update</button>
   <button type="button" className="flex-1 rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200 px-3 py-2.5 font-medium" onClick={()=>startExtra(panel==="notes"?"":"notes")}>Attach note</button>
  </div>
  {panel==="add"&&<section className="space-y-2">
   <textarea autoFocus value={addition} onChange={e=>compose(e.target.value)} className={field+" w-full"} placeholder="What happened next?" rows={3}/>
   <div className="flex justify-end gap-3">
    <button onClick={closeExtra}>Cancel</button>
    <button className={field+" "+selected+" disabled:opacity-50"} disabled={!addition.trim()} onClick={()=>{
     const text=addition.trim();
     const updates=editing===null?[...entries,{time:new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}),text}]:entries.map((item,i)=>i===editing?{...item,text}:item);
     change({...d,updates});closeExtra();
    }}>{editing===null?"Add to day":"Save update"}</button>
   </div>
  </section>}
  {entries.length>0&&<details><summary className="cursor-pointer text-xs">Manage updates ({entries.length})</summary>
   {entries.map((entry,i)=><div className="flex py-2 items-center gap-2" key={i}>
    <span className="flex-1 truncate">{entry.time} · {entry.text}</span>
    <button onClick={()=>startExtra("add",i)}>Edit</button>
    <button className="text-red-500" onClick={()=>{if(confirm("Remove this update?")){change({...d,updates:entries.filter((_,j)=>j!==i)});closeExtra()}}}>Remove</button>
   </div>)}
  </details>}
  {panel==="notes"&&<div className="space-y-2 rounded-xl border border-zinc-200 dark:border-zinc-700 p-3">
    <input type="search" autoFocus placeholder="Find a saved note" className={field+" w-full"} value={query} onChange={e=>search(e.target.value)}/>
    <p className="text-xs opacity-70">Only you can see attached notes. They stay private when you share.</p>
    <div className="max-h-44 overflow-auto">
    {notes.filter(n=>!linked.includes(n.id)&&(n.title||"Untitled").toLowerCase().includes(query.trim().toLowerCase())).map(n=>
      <button key={n.id} className="block text-left truncate w-full py-2" onClick={()=>{change({...d,noteIds:[...linked,n.id]});closeExtra()}}>＋ {n.title||"Untitled"}</button>)}
    {!notes.some(n=>!linked.includes(n.id)&&(n.title||"Untitled").toLowerCase().includes(query.trim().toLowerCase()))&&<p className="text-sm">No other matching notes.</p>}
    </div>
    <button onClick={closeExtra}>Close</button>
  </div>}
  {!!linked.length&&<div><p className="text-xs opacity-70">Attached notes · Private</p>
   {linked.map(id=>{const n=notes.find(note=>note.id===id);return <div key={id} className="flex items-center gap-3 py-1">
     {n&&noteHref?<a href={noteHref(id)} target="_blank" rel="noopener noreferrer" title="Open in NoteStuff" className="flex-1 truncate text-left font-medium text-indigo-500 py-2">{n.title||"Untitled"} ↗</a>:<button disabled={!n} className="flex-1 truncate text-left font-medium text-indigo-500 py-2" onClick={()=>openNote?.(id)}>{n?n.title||"Untitled":"Note unavailable"}</button>}
     <button aria-label={"Detach "+(n?.title||"note")} onClick={()=>change({...d,noteIds:linked.filter(v=>v!==id)})}>Detach</button>
   </div>})}
  </div>}
  <div role="group" aria-label="Customize postcard" className="grid grid-cols-5 gap-0.5">
   {tools.map(([name,Icon])=><button type="button" key={name} aria-expanded={panel===name}
    onClick={()=>startExtra(panel===name?"":name)}
    className={"flex flex-col gap-1 items-center py-2 rounded-lg text-[11px] font-medium "+(panel===name?"bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200":"hover:bg-black/5 dark:hover:bg-white/10")}>
     <Icon size={19} strokeWidth={1.7}/>{name}
   </button>)}
  </div>
  {!!d.photos.length&&panel!=="Photos"&&<button type="button" className="text-indigo-600 dark:text-indigo-300 font-medium" onClick={()=>startExtra("Photos")}>Edit photos · {d.photos.length}/8</button>}
  {panel==="Photos" && <>
  <div className="flex gap-2 flex-wrap">
   {(["Camera","Photo library","Files"] as const).map((label,i)=>{
    const Icon=[Camera,Images,FolderOpen][i];
    return <label key={label} className={field+" flex gap-1 items-center cursor-pointer focus-within:ring-2"}>
     <Icon size={16}/>{label}
     <input type="file" className="sr-only" aria-label={label} accept={i===2?undefined:"image/*"} capture={i===0?"environment":undefined} multiple={i!==0} disabled={busy||d.photos.length>=8}
      onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value="";void add(files)}}/>
    </label>
   })}
  </div>
  <p role="status" className="text-xs">{busy?"Preparing photos…":notice||d.photos.length+" / 8 photos · Tap to enlarge"}</p>
  <div className="flex gap-2 overflow-x-auto">{d.photos.map((src,i)=><div key={i} className="relative shrink-0">
   <button type="button" aria-label={"Remove photo "+(i+1)} className="absolute right-0 rounded-full bg-black/80 text-white w-6 h-6" onClick={()=>change({...d,photos:d.photos.filter((_,j)=>i!==j)})}>×</button>
   <img src={src} className="rounded-lg w-20 h-16 object-cover" alt=""/>
   <button className="text-xs w-full py-1" disabled={!i} onClick={()=>change({...d,photos:[src,...d.photos.filter((_,j)=>i!==j)]})}>{i?"Set cover":"Cover"}</button>
  </div>)}</div>
  </>}
  {panel==="Design" && <>
  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">{styles.map(([id,name,color,background,mark,fontFamily])=>
   <button key={id} type="button" aria-pressed={template===id} onClick={()=>update({template:id})} style={{background,color,fontFamily,...(id==="stamp"?{border:"4px dotted #93c5fd"}:{})}} className={"rounded-lg h-16 border text-sm "+(id===template?"ring-2 ring-offset-1 ring-indigo-500":"")}>
    <span className="block text-xl">{mark}</span>{name}
   </button>)}</div>
  <div className="flex flex-wrap items-center gap-2">
   <label className="flex items-center gap-2">Template color
    <input type="color" value={d.colors?.[template]||"#6366ff"} onChange={e=>change({...d,colors:{...d.colors,[template]:e.target.value}},false)} onBlur={()=>update({})}/>
   </label>
   {["#282741","#2563eb","#047857","#fde68a","#fac5d6","#e4daff"].map(c=><button key={c} aria-label={"Use "+c} className="w-7 h-7 rounded-full shadow-sm" style={{background:c}} onClick={()=>change({...d,colors:{...d.colors,[template]:c}})}/>)}
   <button onClick={()=>{const colors={...d.colors};delete colors[template];change({...d,colors})}}>Reset</button>
  </div>
  </>}
  {panel==="Music" && <section className="border-y py-3 space-y-2">
   <div className="flex justify-between items-center"><h3 className="font-semibold">Music</h3>
    <select aria-label="Music mood" className={field} value={group} onChange={e=>filter(e.target.value)}>{moods.map(m=><option key={m}>{m}</option>)}</select>
   </div>
   {d.song!==null && <button className="text-indigo-600 dark:text-indigo-300" onClick={()=>change({...d,song:null})}>♫ {tracks[d.song].name} · Remove ×</button>}
   {tracks.filter(t=>t.mood===group).map(t=><div key={t.id} className="flex justify-between items-center"><Player id={t.id}/>
    <button className={field+(t.id===d.song?" "+selected:"")} onClick={()=>change({...d,song:t.id})}>{t.id===d.song?"Added":"Add"}</button>
   </div>)}
  </section>}
  {panel==="Stickers" && <>
  <h3 className="font-semibold">Stickers <span className="font-normal text-xs">· Drag on the postcard</span></h3>
  <div className="flex flex-wrap gap-1">{["❤️","🌙","🌻","⚡","✨","🦋","🎸","🔥","☕","🌧️","💀","🌈"].map(icon=>
   <button className="text-xl p-1" key={icon} disabled={d.stickers.length>=12} onClick={()=>change({...d,stickers:[...d.stickers,{icon,x:18+20*(d.stickers.length%4),y:25+20*Math.floor(d.stickers.length/4)}]})}>{icon}</button>)}</div>
  {d.stickers.length>0 && <div className="flex gap-1 flex-wrap">Remove {d.stickers.map((s,i)=><button key={i} className="border px-2 rounded" onClick={()=>change({...d,stickers:d.stickers.filter((_,j)=>j!==i)})}>{s.icon} ×</button>)}</div>}
  </>}
  {panel==="Details" && <div className="grid grid-cols-2 gap-2 pb-4">{(["signature","weather","place"] as const).map(k=>
   <label key={k} className={k==="signature"?"col-span-2":""}>{k==="place"?"Location":k==="weather"?"Weather":"Personal signature"}
    <input className={field+" w-full mt-1"} maxLength={60} placeholder="Optional" value={d[k]} onChange={e=>change({...d,[k]:e.target.value},false)} onBlur={()=>update({})}/>
   </label>)}</div>}
 </div>
}
