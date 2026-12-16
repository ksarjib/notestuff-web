import {useBack} from "../lib/useBack";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildThread, emoji, encode, type Item, type Row } from "@/lib/thread";
import { supabase } from "@/lib/supabase";

type Props = {postId:string; ids:string[]; user:string; name:string; refresh:()=>void};

export default function Discussion({postId,ids,user,name,refresh}:Props) {
  const [rows,setRows] = useState<Row[]>([]);
  const [draft,setDraft] = useState("");
  const [reply,setReply] = useState<string>();
  const [picker,pick] = useState<string>();
  const [hidden,hide] = useState<Set<string>>(new Set());
  const [busy,setBusy] = useState(false);
  const [error,fail] = useState("");
  useBack(!!reply||!!picker,()=>picker?pick(undefined):setReply(undefined),7);
  const [revision,reload] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const key = ids.join(",");
  const {roots,nodes} = useMemo(()=>buildThread(rows),[rows]);
  const label = (item:Item) => item.user===user ? "You" : item.author || "Member";

  useEffect(()=>{
    let stopped=false;
    let request=0;
    const load=async()=>{
      const token=++request;
      const result:Row[]=[];
      for(let start=0; ;start+=500){
        const {data,error}=await supabase.from("social_comments").select("id,user_id,post_id,text,created_at")
          .in("post_id",key.split(",")).order("created_at").order("id").range(start,start+499);
        if(stopped || token!==request) return;
        if(error){fail(error.message);return;}
        result.push(...data);
        if(data.length<500) break;
      }
      setRows(result);
    };
    void load();
    const channel=supabase.channel("discussion:"+postId)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"social_comments",filter:"post_id=eq."+postId},()=>void load())
      .subscribe(status=>{if(status==="SUBSCRIBED")void load();});
    const timer=setInterval(()=>{if(!document.hidden)void load();},15000);
    return ()=>{stopped=true;clearInterval(timer);void supabase.removeChannel(channel);};
  },[key,postId,revision]);

  async function send(item?:Item, reaction=""){
    if(busy || (!item && !draft.trim())) return;
    setBusy(true);fail("");
    const text=item ? encode({target:item.id,reaction:item.reactions.get(user)===reaction?"":reaction})
      : encode({body:draft.trim(),author:name || "Member",parent:reply});
    try {
      const result=await supabase.from("social_comments").insert({user_id:user,post_id:postId,text});
      if(result.error){fail(result.error.message);return;}
      if(!item){
        if(reply) hide(prev=>{const next=new Set(prev);next.delete(reply);return next;});
        setDraft("");setReply(undefined);refresh();
      }
      pick(undefined);reload(n=>n+1);
    } finally {setBusy(false);}
  }

  function render(item:Item,depth:number):React.ReactNode {
    const mine=item.reactions.get(user);
    const collapsed=hidden.has(item.id);
    const parent=item.parent && nodes.get(item.parent);
    return <li key={item.id} className="mt-3 min-w-0 text-sm">
      <div className="font-semibold break-words">{label(item)}
        {parent && <span className="font-normal text-xs text-zinc-500"> ↪ {label(parent)}</span>}
      </div>
      <p className="whitespace-pre-wrap break-words">{item.body}</p>
      <div className="flex gap-3 flex-wrap items-center text-xs mt-1">
        <button disabled={busy} onClick={()=>{setReply(item.id);input.current?.focus();}}>Reply</button>
        <button aria-expanded={picker===item.id} onClick={()=>pick(picker===item.id?undefined:item.id)}>React</button>
        {emoji.map(e=>{
          const count=Array.from(item.reactions.values()).filter(v=>v===e).length;
          return count>0 && <button disabled={busy} key={e} aria-pressed={mine===e} className={"border rounded-full px-2 py-1 "+(mine===e?"border-indigo-500":"")} onClick={()=>send(item,e)}>{e} {count}</button>;
        })}
        {!!item.children.length && <button aria-expanded={!collapsed} onClick={()=>hide(prev=>{
          const next=new Set(prev);if(collapsed)next.delete(item.id);else next.add(item.id);return next;
        })}>{collapsed?"Show":"Hide"} replies ({item.children.length})</button>}
      </div>
      {picker===item.id && <div className="flex flex-wrap mt-1">{emoji.map(e=><button key={e} className="text-lg p-2" disabled={busy} aria-pressed={mine===e} onClick={()=>send(item,e)}>{e}</button>)}</div>}
      {!collapsed && !!item.children.length && <ul className={depth<3?"border-l ml-1 pl-3":""}>{item.children.map(child=>render(child,depth+1))}</ul>}
    </li>;
  }
  const target=reply && nodes.get(reply);
  return <section className="mt-3 pt-2 border-t">
    <ul>{roots.map(item=>render(item,0))}</ul>
    {error && <p role="alert" className="text-red-500 text-sm">{error}</p>}
    {target && <div className="text-xs flex justify-between mt-3">Replying to {label(target)}<button onClick={()=>setReply(undefined)}>Cancel</button></div>}
    <form className="flex gap-2 mt-3" onSubmit={e=>{e.preventDefault();void send();}}>
      <input ref={input} value={draft} disabled={busy} onChange={e=>setDraft(e.target.value)} placeholder={target?"Write a reply…":"Write a comment…"} className="flex-1 min-w-0 px-3 py-2 border rounded-lg bg-transparent"/>
      <button disabled={busy||!draft.trim()} className="px-3 py-2 rounded-lg bg-indigo-600 text-white disabled:opacity-50">{target?"Reply":"Post"}</button>
    </form>
  </section>;
}
