"use client";
import {useEffect,useState} from "react";
import {Avatar} from "./Profile";
import {Users,Search,ChevronDown} from "lucide-react";
import {supabase} from "@/lib/supabase";

type Person={id:string;username:string;avatar:string|null;bio:string};
type Link={sender:string;recipient:string;accepted:boolean;from_user:Person;to_user:Person};
export const normalize=(s:string)=>s.trim().toLowerCase();
export async function checkHandle(raw:string){
 const handle=normalize(raw);
 if(!/^[a-z0-9][a-z0-9_.-]{2,29}$/.test(handle))return "Use 3–30 letters, numbers, dots, hyphens or underscores. Start with a letter or number.";
 const {data,error}=await supabase.rpc("ns_available",{handle});
 if(error)return "Username verification unavailable. Please try again later.";
 return data===true?"":"Username taken. Try another.";
}
export function UsernameHint({value}:{value:string}){
 const [hint,setHint]=useState("");
 useEffect(()=>{
   let current=true;
   setHint("");
   const timer=setTimeout(async()=>{
     if(!value)return;
     const message=await checkHandle(value);
     if(current)setHint(message||"Username available");
   },350);
   return ()=>{current=false;clearTimeout(timer)};
 },[value]);
 return <p aria-live="polite" className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{hint||"Public username for friend searches"}</p>;
}
export default function Friends({me,changed}:{me:string;changed?:()=>void}){
 const [notice,notify]=useState("");
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>notify(""),4000);return ()=>clearTimeout(t)},[notice]);
 const [open,toggle]=useState(false);
 const [query,type]=useState("");
 const [links,update]=useState<Link[]>([]);
 const [mine,setMine]=useState("");
 const [results,show]=useState<Person[]>([]);
 const [busy,working]=useState(false);
 const [refresh,reload]=useState(0);
 const [error,report]=useState("");
 const [offline,failed]=useState(false);
 const [searching,wait]=useState(false);
 const [searchError,setSearchError]=useState(false);
 const term=normalize(query).replace(/^@/,"");
 useEffect(()=>{
   let current=true;
   async function load(){
     const [profile,edges]=await Promise.all([
       supabase.from("ns_handles").select("username").eq("id",me).single(),
       supabase.from("ns_friends").select("sender,recipient,accepted,from_user:ns_handles!sender(id,username,bio,avatar),to_user:ns_handles!recipient(id,username,bio,avatar)").or("sender.eq."+me+",recipient.eq."+me)
     ]);
     if(!current)return;
     failed(!!profile.error||!!edges.error);
     if(profile.data)setMine(profile.data.username);
     if(edges.data)update(edges.data as unknown as Link[]);
   }
   void load();
   const focus=()=>{if(!document.hidden)reload(n=>n+1)};
   const timer=setInterval(focus,open?15000:60000);
   window.addEventListener("focus",focus);
   return ()=>{current=false;clearInterval(timer);window.removeEventListener("focus",focus)};
 },[me,open,refresh]);
 useEffect(()=>{
   show([]);wait(false);setSearchError(false);
   if(!open||!term)return;
   let current=true;
   wait(true);
   const timer=setTimeout(async()=>{
     const prefix=term.replace(/[\\_%]/g,c=>"\\"+c);
     const {data,error}=await supabase.from("ns_handles").select("id,username,bio,avatar").neq("id",me)
       .like("username",prefix+"%").order("username").limit(20);
     if(current){show(data||[]);setSearchError(!!error);wait(false)}
   },250);
   return ()=>{current=false;clearTimeout(timer)};
 },[me,open,term]);
 async function act(person:Person,edge?:Link,remove=false){
   if(busy)return;
   if(remove&&edge?.accepted&&!confirm("Remove @"+person.username+" from friends?"))return;
   working(true);report("");notify("");
   try{
     const table=supabase.from("ns_friends");
     const result=await (!edge?table.insert({sender:me,recipient:person.id}):
       (remove?table.delete():table.update({accepted:true})).eq("sender",edge.sender)
       .eq("recipient",edge.recipient).eq("accepted",edge.accepted)).select("sender").single();
     if(result.error)report(result.error.code==="23505"?"A request already exists.":"Unable to change this friendship. Please try again.");
     else{
       if(!edge){
         update(old=>[...old,{sender:me,recipient:person.id,accepted:false,from_user:{id:me,username:mine,avatar:null,bio:""},to_user:person}]);
         notify("Friend request sent to @"+person.username);
       }else{
         update(old=>remove?old.filter(item=>item.sender!==edge.sender||item.recipient!==edge.recipient):old.map(item=>item.sender===edge.sender&&item.recipient===edge.recipient?{...item,accepted:true}:item));
         notify(!remove?"You and @"+person.username+" are now friends.":edge.accepted?"Friend removed.":edge.sender===me?"Friend request canceled.":"Request declined.");
         if(edge.accepted||!remove)changed?.();
       }
     }
   }catch{report("Could not update this request. Try again.")}finally{working(false);reload(n=>n+1)}
 }
 const incoming=links.filter(e=>!e.accepted&&e.recipient===me);
 const sent=links.filter(e=>!e.accepted&&e.sender===me);
 const friends=links.filter(e=>e.accepted);
 const other=(e:Link)=>e.sender===me?e.to_user:e.from_user;
 function row(p:Person){
   const edge=links.find(e=>other(e).id===p.id);
   const button=(label:string,remove=false)=><button disabled={busy||offline} className={"shrink-0 rounded-xl px-3 py-2.5 text-sm font-medium disabled:opacity-50 "+(remove?"text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800":"text-white bg-indigo-600")} onClick={()=>void act(p,edge,remove)}>{label}</button>;
   return <li key={p.id} className="flex items-center gap-2 py-2">
     <Avatar name={p.username} src={p.avatar} size="size-9"/>
     <span className="flex-1 min-w-0 break-all text-sm">@{p.username}{p.bio&&<span className="block break-words text-xs text-zinc-500 dark:text-zinc-400">{p.bio}</span>}</span>
     {!edge?button("Add friend"):edge.accepted?button("Unfriend",true):edge.sender===me?<span className="text-center"><span className="block text-xs text-indigo-600 dark:text-indigo-300 mb-1">Request sent</span>{button("Cancel request",true)}</span>:<>{button("Accept")}{button("Decline",true)}</>}
   </li>
 }
 function section(title:string,items:Link[]){
   return items.length>0&&<><h4 className="mt-4 text-sm font-semibold">{title} · {items.length}</h4><ul className="divide-y divide-zinc-200 dark:divide-zinc-800">{items.map(e=>row(other(e)))}</ul></>
 }
 return <section className="mb-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
  <button className="flex items-center gap-2 w-full p-3 text-sm font-semibold" aria-expanded={open} onClick={()=>toggle(!open)}>
    <Users size={18} className="text-indigo-500"/>Friends · {friends.length}
    {incoming.length>0&&<span className="bg-indigo-600 text-white text-xs px-2 py-1 rounded-full">{incoming.length} pending</span>}
    <span className="ml-auto text-indigo-600 dark:text-indigo-300">Find friends</span><ChevronDown size={16} className={open?"rotate-180":""}/>
  </button>
  <div role="status" aria-live="polite">{notice&&<div className="mx-3 mb-3 rounded-xl px-3 py-2 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100 text-sm break-words">✓ {notice}</div>}</div>
  {open&&<div className="px-3 pb-3">
    {mine&&<p className="text-xs mb-3 break-all">Your username is @{mine}</p>}
    <label className="flex items-center gap-2 bg-zinc-100 dark:bg-zinc-800 p-2.5 rounded-xl"><Search size={18}/><input type="search" aria-label="Search by username" autoCapitalize="none" autoCorrect="off" value={query} onChange={e=>{type(e.target.value);report("")}} className="bg-transparent min-w-0 flex-1 text-base" placeholder="Search by username"/></label>
    {offline?<button className="text-sm py-3" onClick={()=>reload(n=>n+1)}>Friends unavailable · Retry</button>:<>
      {error&&<p role="alert" className="text-sm text-red-500">{error}</p>}
      {term?<ul aria-live="polite">{results.map(row)}{!results.length&&<li className="pt-3 text-sm">{searching?"Searching…":searchError?"Search unavailable":term===mine?"That’s your username.":"No matching usernames"}</li>}</ul>:<>
        {section("Requests",incoming)}{section("Friends",friends)}{section("Sent requests",sent)}
        {!links.length&&<p className="text-sm pt-3">Search for a username to send your first request.</p>}
      </>}
    </>}
  </div>}
 </section>
}