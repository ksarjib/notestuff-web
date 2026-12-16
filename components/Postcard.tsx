"use client";
import {useState,useRef,useEffect,type ReactNode} from "react";
import {tracks,moods,pack,unpack,photo,type Extras} from "../lib/day";
import {Camera,Images,FolderOpen,Frown,Meh,Smile,Angry,Palette,Music,Sticker,SlidersHorizontal} from "lucide-react";

const styles=[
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
function Player({id}:{id:number}){
 const [playing,set]=useState(false);
 const stop=useRef<(()=>void)|null>(null);
 useEffect(()=>()=>stop.current?.(),[id]);
 const song=tracks[id];
 if(!song)return null;
 function play(){
  if(playing){stop.current?.();return}
  stopCurrent?.();
  const ctx=new AudioContext();
  void ctx.resume();
  const beat=60/([112,64,70,96,88,78,134,76][Math.floor(id/2)]+id%2*6);
  const root=[60,57,62,65,55,58,59,52][Math.floor(id/2)]+id%2*2;
  const minor=[1,4,7].includes(Math.floor(id/2));
  const chords=minor?[[0,3,7],[-4,0,3],[-9,-5,-2],[-2,2,5]]:[[0,4,7],[-5,-1,2],[-3,0,4],[-7,-3,0]];
  function tone(n:number,t:number,length:number,v:number,bass=false){
   const osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type=bass?"sine":id%2?"triangle":"sine";
   osc.frequency.value=440*2**((n-69)/12);
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(v,t+.03);
   gain.gain.exponentialRampToValueAtTime(.0001,t+length);
   osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+length);
  }
  const start=ctx.currentTime+.08;
  for(let bar=0;bar<8;bar++){
   const c=chords[(bar*(id%2?3:1))%4],t=start+bar*4*beat;
   tone(root+c[0]-12,t,4*beat,.15,true);
   c.forEach(n=>tone(root+n,t,4*beat,.055));
   const motif=id%2?[2,1,0,1,2,0,1,0]:[0,1,2,1,0,2,1,2];
   motif.forEach((k,i)=>{if(i%2===0||beat<.6||bar%2)tone(root+12+c[(k+Math.floor(id/2)+bar)%3],t+i*beat/2,beat*1.4,.085)});
  }
  set(true);
  const finish=()=>{clearTimeout(timer);void ctx.close();set(false);stop.current=null;if(stopCurrent===finish)stopCurrent=undefined};
  const timer=setTimeout(finish,(beat*32+1)*1000);
  stop.current=stopCurrent=finish;
 }
 return <button type="button" className="text-sm font-medium py-2" onClick={play}>{playing?"■ Stop":"▶ Play"} · {song.name}</button>
}

type Props={template?:string;note?:string;image?:string|null;mood?:string;weather?:string;date?:string;children?:ReactNode;
 onEdit?:(text:string)=>void;onSave?:()=>void;change?:(value:Extras,save?:boolean)=>void};
export default function Postcard({template,note="",image,mood,weather,date,onEdit,onSave,change}:Props){
 const d=unpack(image);
 const [,name,color,background,mark,fontFamily]=styles.find(s=>s[0]===template)||styles[0];
 const [full,view]=useState<string>();
 const board=useRef<HTMLDivElement>(null);
 const drag=useRef<number|null>(null);
 const frame=template==="metal"?"ridge":template==="vintage"?"double":template==="film"?"dashed":"solid";
 return <div className="my-3">
  <div ref={board} style={{color,background,fontFamily,borderStyle:frame,borderWidth:frame==="solid"?1:5,borderColor:color+"55",borderRadius:template==="film"?3:18}} className="relative p-4 overflow-hidden shadow-sm">
   <div className="flex items-center justify-between gap-3 mb-3 text-xs uppercase tracking-widest">
    <span>{mark} {mood}</span><span>{date||name}</span>
   </div>
   {d.photos.length>0 && <div className="grid grid-cols-2 gap-1.5 mb-3">
    {d.photos.map((src,i)=><button type="button" key={i} onClick={()=>view(src)} className={i===0&&d.photos.length%2?"col-span-2":""}>
     <img alt={"Photo "+(i+1)} src={src} loading="lazy" className="w-full object-cover" style={{aspectRatio:d.photos.length===1?"4/3":i===0&&d.photos.length%2?"2/1":"1",borderRadius:template==="film"?0:8}}/>
    </button>)}
   </div>}
   {onEdit?<textarea aria-label="My Day message" className="block w-full min-h-28 bg-transparent text-lg leading-relaxed placeholder:text-current placeholder:opacity-60" style={{color}} placeholder="What made today yours?" value={note} onChange={e=>onEdit(e.target.value)} onBlur={onSave}/>:<p className="text-lg whitespace-pre-wrap break-words">{note}</p>}
   {d.signature && <p style={{fontFamily:"cursive"}} className="text-right text-xl break-words">— {d.signature}</p>}
   <div className="flex justify-between items-center flex-wrap text-xs gap-2 mt-2">
    <span>{[d.weather||weather,d.place].filter(Boolean).join(" · ")}</span>
    {d.song!==null && <Player id={d.song}/>}
   </div>
   {d.stickers.map((s,i)=><span key={i} className="absolute select-none text-3xl" style={{left:s.x+"%",top:s.y+"%",transform:"translate(-50%,-50%)",touchAction:"none",pointerEvents:change?"auto":"none",cursor:"grab"}}
    onPointerDown={e=>{drag.current=i;e.currentTarget.setPointerCapture(e.pointerId)}}
    onPointerMove={e=>{
     if(drag.current!==i||!board.current)return;
     const r=board.current.getBoundingClientRect();
     const pos=(v:number)=>Math.min(94,Math.max(6,v*100));
     change?.({...d,stickers:d.stickers.map((a,j)=>j===i?{...a,x:pos((e.clientX-r.left)/r.width),y:pos((e.clientY-r.top)/r.height)}:a)},false);
    }} onLostPointerCapture={()=>{if(drag.current===i){drag.current=null;onSave?.()}}}>{s.icon}</span>)}
  </div>
  {full && <div role="dialog" aria-label="Photo viewer" className="fixed inset-0 z-[90] bg-black/95 flex items-center justify-center" onClick={e=>{e.stopPropagation();view(undefined)}}>
   <button autoFocus onKeyDown={e=>{if(e.key==="Escape")view(undefined)}} className="absolute right-4 top-4 text-white p-3">Close ×</button>
   <img alt="Full photo" src={full} className="max-h-[92dvh] max-w-full object-contain"/>
  </div>}
 </div>
}

type Day={mood:string;template:string;note:string;image:string|null};
export function Studio({value,update,date,shared}:{value:Day;update:(patch:Partial<Day>,save?:boolean)=>void;date:string;shared:boolean}){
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
 const feelings=[["Sad",Frown],["Neutral",Meh],["Happy",Smile],["Angry",Angry]] as const;
 const tools=[["Photos",Images],["Design",Palette],["Music",Music],["Stickers",Sticker],["Details",SlidersHorizontal]] as const;
 return <div className="space-y-3 text-sm">
  {shared && <p className="text-xs text-amber-700 dark:text-amber-300">Shared to Social · Changes are visible to others.</p>}
  <div className="flex items-center justify-between">
   <span className="font-medium">Mood</span>
   <button type="button" className="text-xs font-medium text-indigo-600 dark:text-indigo-300 py-1" onClick={()=>update({})}>Save day</button>
  </div>
  <div role="group" aria-label="Mood" className="grid grid-cols-4 gap-1 rounded-2xl bg-black/5 dark:bg-white/5 p-1">
   {feelings.map(([label,Icon])=>{
    const id=label.toLowerCase();
    return <button type="button" key={id} aria-pressed={mood===id} onClick={()=>update({mood:id})}
     className={"flex flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium "+(mood===id?"bg-white text-indigo-700 shadow-sm dark:bg-zinc-700 dark:text-indigo-200":"text-zinc-600 dark:text-zinc-300")}>
     <Icon size={22} strokeWidth={1.7}/>{label}
    </button>
   })}
  </div>
  <Postcard {...value} date={date} change={change} onEdit={note=>update({note},false)} onSave={()=>update({})}/>
  <div role="group" aria-label="Customize postcard" className="grid grid-cols-5 gap-0.5">
   {tools.map(([name,Icon])=><button type="button" key={name} aria-expanded={panel===name}
    onClick={()=>open(panel===name?"":name)}
    className={"flex flex-col gap-1 items-center py-2 rounded-lg text-[11px] font-medium "+(panel===name?"bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200":"hover:bg-black/5 dark:hover:bg-white/10")}>
     <Icon size={19} strokeWidth={1.7}/>{name}
   </button>)}
  </div>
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
  {panel==="Design" &&
  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">{styles.map(([id,name,color,background,mark,fontFamily])=>
   <button key={id} type="button" aria-pressed={template===id} onClick={()=>update({template:id})} style={{background,color,fontFamily}} className={"rounded-lg h-16 border text-sm "+(id===template?"ring-2 ring-offset-1 ring-indigo-500":"")}>
    <span className="block text-xl">{mark}</span>{name}
   </button>)}</div>
  }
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
