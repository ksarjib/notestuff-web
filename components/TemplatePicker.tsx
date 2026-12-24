"use client";
import {useState,useRef,useEffect} from "react";

import {supabase} from "@/lib/supabase";
type Personal={name:string;kind:"mermaid"|"flowchart";source:string;notes:string;tools:string};
import {build,basic,choices,type Spec,type Kind,type Seed} from "../lib/templates";

export default function TemplatePicker({close,create}:{close:()=>void;create:(title:string,items:Seed)=>void}){
  const [personal,list]=useState<Personal[]>([]);
  const [error,warn]=useState("");
  useEffect(()=>{void supabase.from("diagram_templates").select("name,kind,source,notes,tools").order("name").then(({data,error})=>{
    if(error)warn("Personal templates unavailable.");else list(data as Personal[]);
  })},[]);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal()},[]);
  const [kind,choose]=useState<Kind>("Blank");
  const [title,rename]=useState("");
  const [tables,set]=useState<Spec[]>([basic(0)]);
  const [across,layout]=useState(false);
  const patch=(i:number,p:Partial<Spec>)=>set(prev=>prev.map((t,j)=>i===j?{...t,...p}:t));
  const field="rounded-lg border bg-transparent px-2 py-2 min-w-0";
  return <dialog ref={dialog} onCancel={close} aria-label="New note" className="m-auto w-[min(94vw,32rem)] rounded-2xl bg-white text-zinc-900 dark:bg-zinc-900 dark:text-white backdrop:bg-black/40">
    <form className="flex flex-col max-h-[88dvh] text-sm" onSubmit={e=>{e.preventDefault();create(title.trim()||(kind==="Blank"?"Untitled Note":kind),build(kind,tables,across))}}>
      <h2 className="px-5 pt-4 text-lg font-semibold">New note</h2>
      <div className="p-5 space-y-4 overflow-y-auto">
        <input className={field+" w-full"} aria-label="Note title" placeholder="Note title (optional)" value={title} onChange={e=>rename(e.target.value)}/>
        <div className="grid grid-cols-2 gap-2">{choices.map(k=><button type="button" key={k} aria-pressed={k===kind} onClick={()=>choose(k)} className={field+(k===kind?" border-indigo-500 text-indigo-600 dark:text-indigo-300 font-semibold":"")}>{k}</button>)}</div>
        {error&&<p role="status">{error}</p>}
        {personal.length>0&&<section><strong>My templates</strong>
        {personal.map(t=><div key={t.name} className="flex gap-2 items-center mt-2">
          <button type="button" className={field+" flex-1 text-left truncate"} onClick={()=>create(title.trim()||t.name,[{id:crypto.randomUUID(),x:0,y:0,type:t.kind,source:t.source,notes:t.notes,tools:t.tools}])}>{t.name} ↗</button>
          <button type="button" onClick={async()=>{
            if(!confirm("Delete this template? Existing notes will stay."))return;
            const {error}=await supabase.from("diagram_templates").delete().eq("name",t.name);
            if(error)warn("Could not delete template.");else list(prev=>prev.filter(p=>p.name!==t.name));
          }}>Delete</button>
        </div>)}</section>}
        <p className="text-xs opacity-75">Create a personal template from Tools &amp; templates in a Mermaid or Flowchart note.</p>
        {kind==="Tables" && <>
          <div className="flex gap-3 flex-wrap">
            <label>Tables <select className={field} value={tables.length} onChange={e=>set(Array.from({length:+e.target.value},(_,i)=>tables[i]||basic(i)))}>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select></label>
            {tables.length>1 && <label>Layout <select className={field} value={across?"across":"down"} onChange={e=>layout(e.target.value==="across")}><option value="down">Vertical</option><option value="across">Side by side</option></select></label>}
          </div>
          {tables.map((t,i)=><fieldset key={i} className="space-y-2 border-t pt-3">
            <input aria-label={"Table "+(i+1)+" name"} className={field+" w-full"} value={t.name} onChange={e=>patch(i,{name:e.target.value})}/>
            <div className="flex flex-wrap gap-2">
              <label>Rows <select className={field} value={t.rows} onChange={e=>patch(i,{rows:+e.target.value})}>{Array.from({length:20},(_,j)=><option key={j}>{j+1}</option>)}</select></label>
              <label>Columns <select className={field} value={t.headers.length} onChange={e=>{const n=+e.target.value;patch(i,{headers:Array.from({length:n},(_,j)=>t.headers[j]??""),sums:t.sums.filter(j=>j<n)})}}>{[1,2,3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>
            </div>
            {t.headers.map((h,j)=><div className="flex gap-3 items-center" key={j}>
              <input className={field+" flex-1"} aria-label={"Header "+(j+1)} placeholder={"Column "+(j+1)} value={h} onChange={e=>patch(i,{headers:t.headers.map((v,k)=>k===j?e.target.value:v)})}/>
              <label><input type="checkbox" checked={t.sums.includes(j)} onChange={e=>patch(i,{sums:e.target.checked?[...t.sums,j]:t.sums.filter(k=>k!==j)})}/> Sum</label>
            </div>)}
          </fieldset>)}
          <p>Sum adds numeric entries and ignores empty cells and text.</p>
        </>}
      </div>
      <div className="border-t p-4 flex gap-4 justify-end"><button type="button" onClick={close}>Cancel</button><button className="bg-indigo-600 text-white rounded-lg px-4 py-2">Create note</button></div>
    </form>
  </dialog>;
}
