"use client";
import {useEffect,useState} from "react";
import {Bell,ChevronDown,History} from "lucide-react";
import {supabase} from "@/lib/supabase";
import MoodSticker from "./MoodSticker";

type Entry={id:string;mood:string;changed_at:string};
type Alert=Entry&{seen:boolean;day_date:string;member:{username:string}};
function Stamp({at}:{at:string}){
 return <time dateTime={at} className="block text-xs text-zinc-500 dark:text-zinc-400">{new Date(at).toLocaleString(undefined,{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",second:"2-digit",timeZoneName:"short"})}</time>
}
const panel="mb-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm";
const head="flex items-center w-full px-3 py-3 gap-2 text-left font-semibold";
export function MoodHistory({me,date,revision}:{me:string;date:string;revision:number}){
 const [items,set]=useState<Entry[]>([]);
 const [limit,more]=useState(20);
 const [error,failed]=useState(false);
 useEffect(()=>{
   let active=true;
   async function read(){
     const r=await supabase.from("ns_mood_history").select("id,mood,changed_at").eq("owner_id",me).eq("day_date",date).order("changed_at",{ascending:false}).limit(limit+1);
     if(active){failed(!!r.error);if(r.data)set(r.data)}
   }
   void read();window.addEventListener("focus",read);
   return ()=>{active=false;window.removeEventListener("focus",read)};
 },[me,date,revision,limit]);
 return <details className={panel}>
   <summary className={head+" cursor-pointer"}><History size={17}/>Mood history<span className="ml-auto text-xs font-normal">Only you</span><ChevronDown size={16}/></summary>
   <div className="px-3 pb-3 max-h-72 overflow-auto">
     {error?"Unable to load history.":!items.length?"New mood changes will appear here.":items.slice(0,limit).map(e=><div key={e.id} className="flex gap-3 py-2 items-center">
       <MoodSticker mood={e.mood} size={32}/><div><span className="capitalize">{e.mood}</span><Stamp at={e.changed_at}/></div>
     </div>)}
     {items.length>limit&&<button className="py-2 text-indigo-500" onClick={()=>more(n=>n+20)}>Show older changes</button>}
   </div>
 </details>
}
export function useMoodInbox(me:string|null,enabled:boolean){
 const [refresh,reload]=useState(0);
 const [limit,more]=useState(15);
 const [state,set]=useState<{owner:string;rows:Alert[];unread:number}>({owner:"",rows:[],unread:0});
 const [error,report]=useState("");
 useEffect(()=>{
   if(!me)return;
   let current=true,version=0;
   async function read(){
     if(document.hidden||!me)return;
     const token=++version;
     const source=()=>supabase.from("ns_mood_alerts");
     const [list,count]=await Promise.all([
       enabled?source().select("id,mood,day_date,changed_at,seen,member:ns_handles!sender(username)").eq("recipient",me).order("changed_at",{ascending:false}).limit(limit+1):null,
       source().select("id",{count:"exact",head:true}).eq("recipient",me).eq("seen",false)
     ]);
     if(!current||token!==version)return;
     if(list?.error||count.error){report("Could not refresh notifications.");return}
     report("");set({owner:me,rows:(list?.data||[]) as unknown as Alert[],unread:count.count||0});
   }
   void read();
   const channel=supabase.channel("moods:"+me).on("postgres_changes",{event:"*",schema:"public",table:"ns_mood_alerts",filter:"recipient=eq."+me},()=>void read()).subscribe();
   const timer=setInterval(read,30000);
   document.addEventListener("visibilitychange",read);
   return ()=>{current=false;clearInterval(timer);document.removeEventListener("visibilitychange",read);void supabase.removeChannel(channel)};
 },[me,enabled,refresh,limit]);
 async function mark(id?:string){
   if(!me)return;
   const q=supabase.from("ns_mood_alerts").update({seen:true}).eq("recipient",me).eq("seen",false);
   const {error}=await (id?q.eq("id",id):q);
   if(error)report("Could not mark as read.");else reload(n=>n+1);
 }
 return {rows:me===state.owner?state.rows:[],unread:me===state.owner?state.unread:0,mark,error,limit,more:()=>more(n=>n+15),retry:()=>reload(n=>n+1)};
}
export function MoodInbox({inbox}:{inbox:ReturnType<typeof useMoodInbox>}){
 const [open,toggle]=useState(false);
 const {rows,unread,mark,error,limit}=inbox;
 return <section className={panel}>
  <button className={head} aria-expanded={open} onClick={()=>toggle(!open)}><Bell size={17} className="text-indigo-500"/>Mood updates
    {unread>0&&<span className="rounded-full text-xs bg-indigo-600 text-white px-2 py-1">{unread} new</span>}
    <ChevronDown size={16} className={"ml-auto "+(open?"rotate-180":"")}/>
  </button>
  {open&&<div className="px-3 pb-3 max-h-80 overflow-auto">
   {error&&<button onClick={inbox.retry}>{error} Retry</button>}
   {!rows.length&&!error&&<p>Your friends’ shared moods will appear here.</p>}
   {unread>0&&<button className="text-indigo-600 dark:text-indigo-300 py-2" onClick={()=>void mark()}>Mark all as read</button>}
   {rows.slice(0,limit).map(e=><button key={e.id} disabled={e.seen} onClick={()=>void mark(e.id)} className={"w-full flex items-center gap-3 text-left p-2 rounded-xl mb-1 "+(e.seen?"":"bg-indigo-50 dark:bg-indigo-500/15")}>
     <MoodSticker mood={e.mood} size={34}/>
     <span className="min-w-0 flex-1 break-words"><strong>@{e.member.username}</strong> shared a {e.mood} mood<Stamp at={e.changed_at}/>
     {e.day_date!==new Date(e.changed_at).toLocaleDateString("sv-SE")&&<span className="text-xs">For {e.day_date}</span>}</span>
     {!e.seen&&<span className="text-xs text-indigo-600 dark:text-indigo-300">Mark read</span>}
   </button>)}
   {rows.length>limit&&<button className="py-2" onClick={inbox.more}>Show older notifications</button>}
  </div>}
 </section>
}