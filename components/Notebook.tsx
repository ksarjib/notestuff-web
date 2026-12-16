import { useEffect, useState } from "react";
import { Folder, FileText, ChevronRight, FolderPlus, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Note = { id: string; title: string; updated_at: string; tags?: string[] };
type Tree = { folders: Record<string, string>; locations: Record<string, string> };
const empty: Tree = { folders: {}, locations: {} };
const parent = (path: string) => path.split("/").slice(0,-1).join("/");
const leaf = (path: string) => path.split("/").pop();
const inside = (item: string, path: string) => item === path || item.startsWith(path + "/");

export default function Notebook({notes, open, create, tag, loading}: {
  notes: Note[]; open: (n: Note) => void; create: (folder: string) => void;
  tag: (id: string, name: string) => void; loading: boolean;
}) {
  const [tree, setTree] = useState<Tree>(empty);
  const [path, go] = useState("");
  const [query, search] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, fail] = useState("");
  const [az, sort] = useState(false);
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
  const shown = notes.filter(n => q ? [n.title,location(n),...(n.tags||[])].join(" ").toLowerCase().includes(q) : location(n) === path);
  if (az) shown.sort((a,b) => a.title.localeCompare(b.title));
  const children = paths.filter(p => q ? p.toLowerCase().includes(q) : parent(p) === path);
  const action = "rounded-lg border px-3 py-2 text-sm inline-flex gap-2 items-center disabled:opacity-50";
  const here = Object.keys(tree.folders).find(k => tree.folders[k] === path);
  return <section className="h-full overflow-auto p-4 sm:p-6 space-y-4">
    <div className="flex gap-2 flex-wrap">
      <input className="flex-1 min-w-36 rounded-lg border p-2 bg-transparent" placeholder="Search notes, tags and folders" value={query} onChange={e=>search(e.target.value)}/>
      <button className={action} onClick={()=>sort(!az)}>{az ? "A–Z" : "Recent"}</button>
      <button className={action} disabled={busy} onClick={()=>folder()}><FolderPlus size={18}/> Folder</button>
      <button className={action+" bg-indigo-600 text-white"} onClick={()=>create(here || "")}><Plus size={18}/> New note</button>
    </div>
    <nav className="flex gap-2 flex-wrap items-center text-sm">
      <button onClick={()=>{go("");search("");}}>My Notes</button>
      {path && path.split("/").map((part,i,all)=><button key={i} className="flex items-center gap-1" onClick={()=>{go(all.slice(0,i+1).join("/"));search("");}}><ChevronRight size={14}/>{part}</button>)}
      {here && !q && <><button disabled={busy} className="text-indigo-500 ml-auto" onClick={()=>folder(path)}>Rename</button>
      {!children.length && !shown.length && !loading && <button disabled={busy} onClick={()=>{
        const folders={...tree.folders}; delete folders[here]; void persist({...tree,folders},parent(path));
      }}>Remove empty folder</button>}</>}
    </nav>
    {error && <p role="alert" className="text-red-500">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {children.map(p=><button key={p} className="flex items-center gap-3 border rounded-xl p-4 text-left" onClick={()=>{go(p);search("");}}><Folder size={24} className="text-indigo-500 shrink-0"/><span className="truncate">{q?p:leaf(p)}</span></button>)}
      {shown.map(n=><article key={n.id} className="border rounded-xl p-4 min-w-0 space-y-3">
        <button className="text-left w-full" onClick={()=>open(n)}><FileText className="text-indigo-500 mb-2" size={22}/><div className="font-semibold truncate">{n.title || "Untitled"}</div><small>{new Date(n.updated_at).toLocaleString()}</small></button>
        <div className="flex flex-wrap text-xs gap-2">{n.tags?.map(t=><span key={t}>#{t}</span>)}<button onClick={()=>{const t=prompt("Add tag");if(t)tag(n.id,t);}}>+ tag</button></div>
        <label className="flex items-center gap-2 text-sm">Move to
          <select disabled={busy} value={tree.locations[n.id] || ""} className="flex-1 min-w-0 border rounded p-1 bg-transparent" onChange={e=>{
            const locations={...tree.locations};
            if(e.target.value) locations[n.id]=e.target.value; else delete locations[n.id];
            void persist({...tree,locations});
          }}><option value="">My Notes</option>{Object.entries(tree.folders).map(([id,p])=><option key={id} value={id}>{p}</option>)}</select>
        </label>
      </article>)}
    </div>
    {loading || busy && !error ? <p>Loading…</p> : !shown.length && !children.length && <p>{q ? "No matches." : "No notes here yet."}</p>}
  </section>;
}
