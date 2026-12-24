import {useBack} from "../lib/useBack";
import {useState} from "react";
import {Network,Workflow,ChevronRight,FolderOpen,FileText,ListChecks,Table2,Wallet,Users,CalendarDays} from "lucide-react";
import {categories,category,type Category,type Summary} from "../lib/noteKinds";
export const paint={
 "Mermaid":[Network,"#4338ca","#e9e7ff"],
 "Flowchart":[Workflow,"#0e7490","#cffafe"],
 "Freeform":[FileText,"#4f46e5","#eeedff"],
 "Checklist":[ListChecks,"#047857","#d8f8ec"],
 "Tables":[Table2,"#0369a1","#dff2ff"],
 "Expense tracker":[Wallet,"#a54a08","#ffefd2"],
 "Meeting notes":[Users,"#a42560","#ffe4f0"],
 "Weekly planner":[CalendarDays,"#7631ad","#f2e6ff"]
} as const;
export function TypeChip({kind}:{kind:Category}){
 const [Icon,color,background]=paint[kind];
 return <span style={{color,background}} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"><Icon size={15}/>{kind}</span>
}
export default function NoteTree({notes,active,current,browse,open}:{notes:Summary[];active:boolean;current:string|null; browse:(kind:Category|null)=>void;open:(note:Summary)=>void}){
 const [expanded,toggle]=useState(false);
 const [branch,expand]=useState<Category|null>(null);
 useBack(!!branch&&expanded,()=>expand(null),0);
 return <div>
  <div className={"flex items-center rounded-xl "+(active?"bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200":"hover:bg-zinc-100 dark:hover:bg-zinc-800")}>
   <button className="flex flex-1 items-center gap-3 px-3 py-3 font-medium" onClick={()=>{toggle(true);expand(null);browse(null)}}><FolderOpen size={18}/>My Notes</button>
   <button aria-label="Expand My Notes" aria-expanded={expanded} className="p-3" onClick={()=>toggle(!expanded)}><ChevronRight size={16} className={expanded?"rotate-90":""}/></button>
  </div>
  {expanded&&<div className="ml-3 pl-2 border-l border-slate-200 dark:border-zinc-700 my-2 text-sm">
   {categories.map(k=>{
    const rows=notes.filter(n=>category(n)===k);
    const [Icon,color,background]=paint[k],shown=branch===k;
    return <div key={k}>
     <button aria-expanded={shown} className="w-full flex gap-2 items-center p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800" onClick={()=>expand(shown?null:k)}>
      <span style={{color,background}} className="rounded-md p-1"><Icon size={15}/></span>
      <span className="truncate">{k}</span><span className="ml-auto text-xs opacity-60">{rows.length}</span><ChevronRight size={13} className={shown?"rotate-90":""}/>
     </button>
     {shown&&<div className="ml-6 border-l border-slate-200 dark:border-zinc-700 pl-2 pb-2">
      {!rows.length&&<p className="text-xs opacity-60 py-2">No notes yet</p>}
      {rows.map(n=><button key={n.id} onClick={()=>{expand(null);open(n)}} title={n.title} className={"block w-full text-left truncate p-1.5 rounded-md text-xs hover:bg-indigo-50 dark:hover:bg-zinc-800 "+(current===n.id?"font-bold text-indigo-500":"")}>{n.title||"Untitled"}</button>)}
     </div>}
    </div>
   })}
  </div>}
 </div>
}
