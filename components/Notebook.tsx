import {useBack} from "../lib/useBack";
import { useEffect, useState, useRef } from "react";
import { Folder, Ellipsis, Search, Tag, Clock, ArrowUpDown, ChevronRight, FolderPlus, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";

import {categories,category,userTags,type Category,type Summary as Note} from "../lib/noteKinds";
import {paint,TypeChip} from "./NoteTree";
type Tree = { folders: Record<string, string>; locations: Record<string, string> };
const empty: Tree = { folders: {}, locations: {} };
const parent = (path: string) => path.split("/").slice(0,-1).join("/");
const leaf = (path: string) => path.split("/").pop();
const inside = (item: string, path: string) => item === path || item.startsWith(path + "/");

export default function Notebook({notes, open, create, tag, loading,kind=null,clear,choose,remove,library}: {
  remove?:(n:Note)=>void;library?:{path:string;query:string;az:boolean;scroll:number};
  choose?:(kind:Category)=>void;kind?:Category|null;clear?:()=>void;
  notes: Note[]; open: (n: Note) => void; create: (folder: string, active: Category|null) => void;
  tag: (id: string, name: string) => void; loading: boolean;
}) {
  const [menu,options]=useState<string|null>(null);
  const [tree, setTree] = useState<Tree>(empty);
  const [path, go] = useState(library?.path||"");
  const [query, search] = useState(library?.query||"");
  const [busy, setBusy] = useState(true);
  const [error, fail] = useState("");
  const [az, sort] = useState(library?.az||false);
  useEffect(()=>{if(library)Object.assign(library,{path,query,az})},[path,query,az,library]);
  useBack(!!menu,()=>options(null),5);
  useBack(!!query||!!path,()=>query?search(""):go(parent(path)));
  useEffect(() => {
    let current = true;
    supabase.auth.getUser().then(({data,error}) => {
      if (!current) return;
      if (error) { fail(error.message); return; }
      setTree(data.user?.user_metadata?.noteLibrary ?? empty);
      setBusy(false);
    });
    return () => { current = false; };
  }, []);
  async function persist(next: Tree, target = path) {
    if (busy) return;
    setBusy(true);
    fail("");
    try {
      const {data,error} = await supabase.auth.getUser();
      if (error) throw error;
      const latest = data.user?.user_metadata?.noteLibrary ?? empty;
      if (JSON.stringify(latest) !== JSON.stringify(tree)) {
        setTree(latest); go(""); throw new Error("Folders changed elsewhere. Please retry.");
      }
      const result = await supabase.auth.updateUser({data:{noteLibrary:next}});
      if (result.error) throw result.error;
      setTree(result.data.user?.user_metadata?.noteLibrary ?? next);
      go(target);
    } catch(e) { fail(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  const paths = Object.values(tree.folders).sort();
  function folder(old = "") {
    const input = prompt(old ? "Rename folder" : "New folder", old ? leaf(old) : "")?.trim();
    if (!input) return;
    const next = [old ? parent(old) : path, input].filter(Boolean).join("/");
    if (input.includes("/") || input.length > 60 || paths.includes(next)) {
      fail("Use a unique name up to 60 characters without a slash."); return;
    }
    const folders = {...tree.folders};
    if (old) {
      for (const [id,p] of Object.entries(folders)) if (inside(p,old)) folders[id] = next + p.slice(old.length);
    } else folders[crypto.randomUUID()] = next;
    void persist({...tree, folders}, next);
    search("");
  }
  const q = query.toLowerCase().trim();
  const location = (n: Note) => tree.folders[tree.locations[n.id]] || "";
  const [local,setLocal]=useState<Category|null>(null);
  const home=!kind&&!path&&!q;
  const active=kind||local;
  const shown = notes.filter(n => (!active||category(n)===active)&&(q ? [n.title,category(n),location(n),...userTags(n)].join(" ").toLowerCase().includes(q) : kind || !path || location(n)===path));
  if (az) shown.sort((a,b) => (a.title||"").localeCompare(b.title||""));
  const children = kind?[]:paths.filter(p => q ? p.toLowerCase().includes(q) : parent(p) === path);
  const action = "rounded-xl ring-1 ring-slate-200 dark:ring-zinc-700 shadow-sm px-3 py-2.5 text-sm font-medium inline-flex gap-2 items-center disabled:opacity-50";
  const restored = useRef(false);
  const here = Object.keys(tree.folders).find(k => tree.folders[k] === path);
  return <section onScroll={e=>{if(library)library.scroll=e.currentTarget.scrollTop}} ref={el=>{if(el&&library&&!busy&&!loading&&!restored.current){restored.current=true;el.scrollTop=library.scroll}}} className="h-full overflow-auto p-4 sm:p-6 space-y-5 bg-gradient-to-br from-indigo-50/70 via-slate-50 to-sky-50/60 dark:from-zinc-950 dark:via-zinc-950 dark:to-indigo-950/40">
    <div className="flex gap-2 flex-wrap">
      <label className="flex items-center gap-2 px-3 bg-white dark:bg-zinc-900 rounded-xl ring-1 ring-slate-200 dark:ring-zinc-700 focus-within:ring-indigo-400 basis-full sm:basis-auto flex-1"><Search size={17} className="text-slate-400"/><input type="search" className="min-w-0 flex-1 py-3 text-sm bg-transparent outline-none" placeholder="Search notes, tags and folders" value={query} onChange={e=>search(e.target.value)}/></label>
      <button className={action} onClick={()=>sort(!az)}><ArrowUpDown size={15}/>{az ? "A–Z" : "Recent"}</button>
      {!kind&&<button className={action} disabled={busy} onClick={()=>folder()}><FolderPlus size={18}/> Folder</button>}
      <button className={action+" ml-auto bg-indigo-600 hover:bg-indigo-700 text-white"} onClick={()=>create(here || "",active)}><Plus size={18}/> New note</button>
    </div>
    <nav className="flex gap-2 flex-wrap items-center text-sm">
      <button onClick={()=>{clear?.();setLocal(null);go("");search("");}}>My Notes</button>
      {kind&&<><ChevronRight size={14}/><TypeChip kind={kind}/></>}
      <span className="text-slate-500 dark:text-slate-400 text-xs">{shown.length} {shown.length===1?"note":"notes"}</span>
      {path && path.split("/").map((part,i,all)=><button key={i} className="flex items-center gap-1" onClick={()=>{go(all.slice(0,i+1).join("/"));search("");}}><ChevronRight size={14}/>{part}</button>)}
      {here && !q && <><button disabled={busy} className="text-indigo-500 ml-auto" onClick={()=>folder(path)}>Rename</button>
      {!children.length && !shown.length && !loading && <button disabled={busy} onClick={()=>{
        const folders={...tree.folders}; delete folders[here]; void persist({...tree,folders},parent(path));
      }}>Remove empty folder</button>}</>}
    </nav>
    {error && <p role="alert" className="text-red-500">{error}</p>}
    {home&&!active&&<div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
      {categories.map(k=>{
        const [Icon,color,background]=paint[k];
        const count=notes.filter(n=>category(n)===k).length;
        return <button key={k} onClick={()=>choose?choose(k):setLocal(k)} className="group rounded-2xl shadow-sm ring-1 ring-black/5 p-4 sm:p-6 text-left transition hover:-translate-y-0.5 hover:shadow-md" style={{color,background}}>
          <span className="flex items-center justify-between mb-6"><span className="p-3 bg-white/80 rounded-2xl"><Icon size={24}/></span><ChevronRight size={18}/></span>
          <span className="block font-semibold sm:text-lg">{k}</span>
          <span className="text-sm opacity-80">{loading?"…":count+" "+(count===1?"note":"notes")}</span>
        </button>
      })}
    </div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {children.map(p=><button key={p} className="flex items-center gap-3 rounded-2xl p-4 text-left bg-amber-50 text-amber-900 ring-1 ring-amber-200" onClick={()=>{go(p);search("");}}><Folder size={24} className="text-amber-500 shrink-0"/><span className="truncate">{q?p:leaf(p)}</span></button>)}
      {(!home||active)&&shown.map(n=>{
        const type=category(n),[,color,background]=paint[type];
        return <article key={n.id} className="relative min-w-0 rounded-2xl bg-white dark:bg-zinc-900 ring-1 ring-slate-200/70 dark:ring-zinc-800 shadow-sm hover:shadow-md transition-shadow flex flex-col">
          <div className="rounded-t-2xl px-4 pt-4 pb-2 flex items-center justify-between" style={{backgroundImage:"linear-gradient(140deg,"+color+"12,transparent)"}}>
            <TypeChip kind={type}/>
            <button className="relative z-10 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800" aria-label={"Options for "+n.title} aria-expanded={menu===n.id} onClick={()=>options(menu===n.id?null:n.id)}><Ellipsis size={18}/></button>
          </div>
          <button onClick={()=>open(n)} className="text-left mx-4 mb-2 font-semibold text-lg tracking-tight truncate after:absolute after:inset-0 after:rounded-2xl" title={n.title}>{n.title||"Untitled"}</button>
          <div className="flex flex-wrap items-center text-xs gap-1.5 px-4 pb-4">
            {userTags(n).map(t=><span key={t} style={{color,background}} className="truncate rounded-md px-2 py-1">#{t}</span>)}
            <button className="relative z-10 flex gap-1 items-center px-1 py-1 text-slate-500 dark:text-slate-400 hover:text-indigo-500" onClick={()=>{const t=prompt("Add tag");if(t)tag(n.id,t);}}><Tag size={12}/> Add tag</button>
          </div>
          <div className="mt-auto mx-4 py-3 border-t border-slate-100 dark:border-zinc-800 flex gap-2 items-center text-xs text-slate-500 dark:text-slate-400">
            <Clock size={13} className="shrink-0"/><time className="shrink-0" title={new Date(n.updated_at).toLocaleString()}>{new Date(n.updated_at).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</time>
            <Folder size={13} className="ml-auto shrink-0"/><span className="truncate">{location(n)||"My Notes"}</span>
          </div>
          {menu===n.id&&<><label className="relative z-10 p-3 text-xs border-t border-slate-100 dark:border-zinc-800">Move to
          <select disabled={busy} value={tree.locations[n.id] || ""} className="block w-full mt-1 rounded-lg p-2 bg-slate-100 dark:bg-zinc-800" onChange={e=>{
            const locations={...tree.locations};
            if(e.target.value) locations[n.id]=e.target.value; else delete locations[n.id];
            options(null);void persist({...tree,locations});
          }}><option value="">My Notes</option>{Object.entries(tree.folders).map(([id,p])=><option key={id} value={id}>{p}</option>)}</select>
        </label><button className="relative z-10 py-3 text-sm font-medium text-red-600" onClick={()=>{options(null);remove?.(n)}}>Delete note</button></>}
      </article>})}
    </div>
    {loading || busy && !error ? <p>Loading…</p> : !home && !shown.length && !children.length && <p>{q ? "No matches." : "No notes here yet."}</p>}
  </section>;
}
