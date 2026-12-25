"use client";
import DiagramEditor from "./DiagramEditor";
import type {DiagramNote} from "../lib/templates";
import {noteLink} from "../lib/products";
import Discussion from "./NoteCallPanel";
import { flushSync } from "react-dom";
import { useEffect, useRef, useState, useCallback } from "react";
import { Path, Shape, Stage, Arrow, Layer, Rect, Circle, Ellipse, Text, Line, RegularPolygon, Image as KonvaImage, Group, Transformer } from "react-konva";
import {autoTag} from "../lib/noteKinds";
import {useBack} from "../lib/useBack";
import Konva from "konva";
import type { ImageFrame } from "@/lib/imageFrames";
import {mediaRef,uploadMedia,useMedia} from "@/lib/noteMedia";
import useImage from "use-image";
import {supabase,isDemo} from "@/lib/supabase";
import { useCanvasSync } from "@/lib/useCanvasSync";
import { useNoteChat } from "@/lib/useNoteChat";
import { SaveAll, Undo2, Redo2, PaintBucket, Type, Heading, List, MousePointer2, Table, Image as ImageIcon, Brush, Eraser, Pencil, Shapes, Camera, Trash2, StickyNote, Save, Users, Send, Share2 } from "lucide-react";

const diagrams={
  Cylinder:"M4 5C4 1 20 1 20 5V19C20 23 4 23 4 19ZM4 5C4 9 20 9 20 5",
  Database:"M3 5C3 1 21 1 21 5V19C21 23 3 23 3 19ZM3 5C3 9 21 9 21 5M3 12C3 16 21 16 21 12",
  Decision:"M12 1L23 12L12 23L1 12Z",
  Terminator:"M8 5H16A7 7 0 0 1 16 19H8A7 7 0 0 1 8 5Z",
  "Input / output":"M6 5H23L18 19H1Z",
  Subprocess:"M2 4H22V20H2ZM6 4V20M18 4V20",
  Document:"M3 3H21V19C14 14 10 24 3 19Z",
  Preparation:"M6 4H18L23 12L18 20H6L1 12Z",
  Delay:"M3 4H13A8 8 0 0 1 13 20H3Z",
  "Manual input":"M2 8L22 3V20H2Z",
  "Off-page connector":"M4 2H20V15L12 22L4 15Z",
  Cloud:"M6 19C0 19 0 10 5 10C5 2 16 1 18 9C25 9 25 19 18 19Z",
  Server:"M2 3H22V11H2ZM2 13H22V21H2ZM5 7H7M5 17H7M11 7H18M11 17H18",
  Queue:"M1 6H23V18H1ZM6 6V18M12 6V18M18 6V18",
  Browser:"M2 3H22V21H2ZM2 8H22M5 5H7",
  Mobile:"M6 1H18V23H6ZM10 20H14",
  Service:"M2 6L12 1L22 6V18L12 23L2 18ZM2 6L12 11L22 6M12 11V23",
  Network:"M9 1H15V7H9ZM2 17H8V23H2ZM16 17H22V23H16ZM12 7V12M5 17V12H19V17",
  User:"M7 6A5 5 0 1 0 17 6A5 5 0 1 0 7 6ZM3 22C3 10 21 10 21 22Z",
  Gateway:"M12 1L23 12L12 23L1 12ZM7 12H17M12 7V17",
  Message:"M2 5H22V19H2ZM2 5L12 13L22 5",
  Callout:"M2 3H22V17H12L6 22V17H2Z"
};
type Diagram=keyof typeof diagrams;
type Tool = Diagram | "bucket" | "arrow" | "doubleArrow" | "curve" | "eraser" | "select" | "text" | "heading" | "bullet" | "brush" | "pencil" | "image" | "table" | "sticky" | "rect" | "circle" | "oval" | "line" | "triangle";

import {build, total, type Cell as TableCell, type Seed} from "../lib/templates";

const shapePaths:Partial<Record<Tool,string>>={
  ...diagrams,
  rect:"M3 5H21V19H3Z",circle:"M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
  oval:"M2 12a10 7 0 1 0 20 0a10 7 0 1 0 -20 0",triangle:"M12 3L22 20H2Z",
  line:"M4 20L20 4",arrow:"M3 12H21M15 6L21 12L15 18",
  doubleArrow:"M3 12H21M15 6L21 12L15 18M9 6L3 12L9 18",curve:"M2 16C8 -10 16 34 22 8"
};

// Fill connected transparent runs. An open path reaches the edge of the paper.
function enclosedRuns(pixels:Uint8ClampedArray,w:number,h:number,x:number,y:number){
  const open=(p:number)=>pixels[4*p+3]<24;
  if(x<0||x>=w||y<0||y>=h||!open(y*w+x))return [];
  const pending=[y*w+x], runs:number[]=[];
  while(pending.length){
    const p=pending.pop()!;
    if(!open(p))continue;
    const row=Math.floor(p/w),base=row*w;
    if(!row||row===h-1)return null;
    let left=p,right=p;
    while(left>base&&open(left-1))left--;
    while(right<base+w-1&&open(right+1))right++;
    if(left===base||right===base+w-1)return null;
    runs.push(left-base,row,right-left+1);
    for(let i=left;i<=right;i++){
      pixels[4*i+3]=255;
      for(const next of [i-w,i+w])if(open(next)&&(i===left||!open(next-1)))pending.push(next);
    }
  }
  return runs;
}

type CanvasObject = DiagramNote
  | { id: string; type: "rect"; x: number; y: number; width: number; height: number; diagram?:Diagram; spans?:number[]; fill: string }
  | { id: string; type: "circle"; x: number; y: number; radius: number; fill: string }
  | { id: string; type: "oval"; x: number; y: number; radiusX: number; radiusY: number; fill: string }
  | { id: string; type: "triangle"; x: number; y: number; radius: number; fill: string }
  | { id: string; type: "line"; variant?:"arrow"|"doubleArrow"|"curve"; points: number[]; stroke: string; strokeWidth: number }
  | { id: string; type: "text"; x: number; y: number; text: string; fontSize: number; fill: string; fontStyle?: string; fontWeight?: string }
  | { id: string; type: "freehand"; points: number[]; stroke: string; strokeWidth: number; tension: number }
  | { id: string; type: "image"; x: number; y: number; width: number; height: number; src: string }
  | {
      id: string;
      type: "table";
      x: number;
      y: number;
      cols: number;
      rows: number;
      colWidths: number[];
      rowHeights: number[];
      caption?:string;
      cells: TableCell[][];
    }
  | { id: string; type: "sticky"; x: number; y: number; width: number; height: number; title: string; body: string; fill: string };

type TaskTable=Extract<CanvasObject,{type:"table"}>;
function localDay(d=new Date()){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
function ExpenseCalendar({value,choose,close}:{value:string;choose:(day:string)=>void;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const parsed=new Date(/^\d{4}-\d\d-\d\d$/.test(value)?value+"T12:00:00":value);
  const selected=Number.isNaN(parsed.getTime())?new Date():parsed;
  const [month,move]=useState(()=>new Date(selected.getFullYear(),selected.getMonth(),1));
  const y=month.getFullYear(),m=month.getMonth();
  useEffect(()=>{const el=dialog.current;el?.showModal();return ()=>el?.close()},[]);
  useBack(true,close,10);
  return <dialog ref={dialog} aria-label="Expense date" onCancel={close} onKeyDown={e=>e.stopPropagation()}
    className="m-auto w-[min(94vw,22rem)] rounded-2xl bg-white p-4 text-zinc-900 shadow-xl backdrop:bg-black/50 dark:bg-zinc-900 dark:text-white">
    <div className="flex items-center justify-between">
      <button type="button" className="size-11 text-xl" aria-label="Previous month" onClick={()=>move(new Date(y,m-1,1))}>‹</button>
      <strong aria-live="polite">{month.toLocaleDateString("en-US",{month:"long",year:"numeric"})}</strong>
      <button type="button" className="size-11 text-xl" aria-label="Next month" onClick={()=>move(new Date(y,m+1,1))}>›</button>
    </div>
    <div className="grid grid-cols-7 text-center text-sm">
      {["Su","Mo","Tu","We","Th","Fr","Sa"].map(s=><span key={s} className="py-2 opacity-70">{s}</span>)}
      {Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>{
        const date=localDay(new Date(y,m,i+1)),active=date===localDay(selected);
        return <button type="button" key={date} aria-label={date} aria-pressed={active} style={{gridColumnStart:i===0?month.getDay()+1:undefined}}
          className={"h-11 rounded-xl "+(active?"bg-indigo-600 text-white":"hover:bg-indigo-500/15")} onClick={()=>choose(date)}>{i+1}</button>
      })}
    </div>
    <div className="mt-2 flex justify-between border-t border-zinc-400/30 pt-1">
      <button type="button" className="p-3" onClick={close}>Cancel</button>
      <button type="button" className="p-3 font-semibold text-indigo-600 dark:text-indigo-300" onClick={()=>choose(localDay())}>Today</button>
    </div>
  </dialog>;
}
function taskRows(table:TaskTable){
  return table.cells.slice(1).filter(row=>row.some(cell=>cell.text.length>0 || 'task' in cell));
}
function withTasks(table:TaskTable,rows:TableCell[][]):TaskTable{
  const cells=[table.cells[0],...rows.map(([check,item])=>[check,{...item,task:true}])];
  return {...table,cells,rows:cells.length,rowHeights:cells.map(()=>38)};
}
function Checklist({table,editable,change}:{table:TaskTable;editable:boolean;change:(rows:TableCell[][])=>void}){
  const rows=taskRows(table);
  const done=rows.filter(r=>r[0].text==="✓").length;
  const entry=useRef<HTMLInputElement>(null);
  const [draft,setDraft]=useState("");
  function add(){
    const text=draft.trim();
    if(text){change([...rows,[{text:""},{text}]]);setDraft("")}
    entry.current?.focus();
  }
  return <section className="max-w-xl mx-auto px-3 pt-12 pb-12 text-zinc-900 dark:text-zinc-100">
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-xl font-semibold tracking-tight">Checklist</h2>
      <span className="text-sm tabular-nums text-zinc-500 dark:text-zinc-400">{done} of {rows.length} done</span>
    </div>
    <div className="h-1 rounded-full bg-zinc-200 dark:bg-zinc-800 mt-3 mb-5"><div className="h-full rounded-full transition-all bg-indigo-500" style={{width:(rows.length?100*done/rows.length:0)+"%"}}/></div>
    {editable&&<form onSubmit={e=>{e.preventDefault();add()}} className="flex items-center gap-2 pl-4 pr-1 py-1 mb-3 rounded-2xl bg-indigo-50 dark:bg-indigo-400/10 focus-within:ring-2 ring-indigo-400">
      <input ref={entry} value={draft} onChange={e=>setDraft(e.target.value)} enterKeyHint="done" placeholder="Add an item…" aria-label="New checklist item" className="min-w-0 flex-1 text-base py-2 outline-none bg-transparent"/>
      <button type="submit" onMouseDown={e=>e.preventDefault()} aria-label="Add item" className="w-11 h-11 rounded-xl bg-indigo-600 text-white text-2xl">+</button>
    </form>}
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
    {rows.map((row,i)=>{
      const checked=row[0].text==="✓";
      const replace=(col:number,text:string)=>change(rows.map((r,j)=>j!==i?r:r.map((c,k)=>k===col?{...c,text}:c)));
      return <li key={i} className="flex items-center gap-1 py-1">
        <button disabled={!editable} role="checkbox" aria-checked={checked} aria-label={"Complete "+row[1].text} className="grid place-items-center shrink-0 w-11 h-12" onClick={()=>replace(0,checked?"":"✓")}>
          <span className={"grid place-items-center size-7 border-2 rounded-full transition-colors "+(checked?"bg-indigo-600 text-white border-indigo-600":"border-zinc-300 dark:border-zinc-600")}>{checked?"✓":""}</span>
        </button>
        <textarea rows={1} readOnly={!editable} aria-label={"Task "+(i+1)} value={row[1].text}
          ref={el=>{if(el){el.style.height="auto";el.style.height=el.scrollHeight+"px"}}}
          onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();entry.current?.focus()}}}
          onChange={e=>replace(1,e.target.value)}
          className={"min-w-0 flex-1 text-base leading-6 py-2 resize-none bg-transparent outline-indigo-400 rounded-lg "+(checked?"line-through text-zinc-500 dark:text-zinc-400":"")}/>
        {editable&&<button aria-label={"Remove "+row[1].text} onClick={()=>change(rows.filter((_,j)=>i!==j))} className="grid place-items-center size-11 text-zinc-400 hover:text-red-500"><Trash2 size={17}/></button>}
      </li>
    })}
    </ul>
  </section>
}
function taskImage(table:TaskTable){
  const canvas=document.createElement("canvas");
  canvas.width=960;
  const ctx=canvas.getContext("2d")!;
  ctx.font="32px sans-serif";
  const items=taskRows(table).map(row=>{
    const lines=[""];
    for(const char of row[1].text){
      if(char==="\n"||ctx.measureText(lines.at(-1)+char).width>800)lines.push("");
      if(char!=="\n")lines[lines.length-1]+=char;
    }
    return {done:row[0].text==="✓",lines};
  });
  canvas.height=160+items.reduce((sum,item)=>sum+item.lines.length*46+32,0);
  ctx.fillStyle="white";ctx.fillRect(0,0,960,canvas.height);
  ctx.fillStyle="#18181b";ctx.font="bold 42px sans-serif";ctx.fillText("Checklist",48,76);
  ctx.font="32px sans-serif";
  let y=154;
  for(const {done,lines} of items){
    ctx.beginPath();ctx.arc(68,y-10,21,0,2*Math.PI);ctx.lineWidth=3;ctx.strokeStyle="#4f46e5";ctx.stroke();
    if(done){ctx.fillStyle="#4f46e5";ctx.fillText("✓",55,y)}
    ctx.fillStyle=done?"#71717a":"#18181b";
    for(const line of lines){ctx.fillText(line,116,y);y+=46}
    y+=32;
  }
  return canvas.toDataURL();
}
function LoadingFrame({frame,failed=false}:{frame:ImageFrame;failed?:boolean}) {
  const {x,y,width,height}=frame;
  return <Group x={x} y={y} listening={false}>
    <Rect width={width} height={height} cornerRadius={9} fill="#f1f5f9" stroke={failed?"#dc2626":"#818cf8"} strokeWidth={1.5} dash={[7,5]}/>
    <Text width={width} height={height} align="center" verticalAlign="middle"
      text={failed?"Image unavailable":"Loading image…"} fontSize={Math.min(14,width/9,height/3)}
      fill={failed?"#b91c1c":"#4338ca"}/>
  </Group>;
}

function ChatImage({src}:{src:string}){
  const url=useMedia(src);
  return url?<img src={url} alt="Chat attachment" className="mt-1 max-h-32 rounded-lg"/>:<span>{url===undefined?"Loading image…":"Image unavailable"}</span>;
}

function CanvasImage({ obj, common }: { obj: Extract<CanvasObject, { type: "image" }>; common: any }) {
  const url=useMedia(obj.src);
  const [image,status] = useImage(url||"", "anonymous");
  if (!image) return <LoadingFrame frame={obj} failed={url===""||status==="failed"}/>;
  return <KonvaImage {...common} x={obj.x} y={obj.y} width={obj.width} height={obj.height} image={image} />;
}

export default function Canvas({ openChat, seed, savedKind, userId, currentNoteId, title, displayName, onSaved, leave }: { openChat?:boolean; seed?:Seed; savedKind?:string; userId?: string | null; currentNoteId?: string | null; title?: string; displayName?: string; onSaved?: () => void; leave?: { current: (() => Promise<boolean>) | null } }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const textEditRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shapesMenuRef = useRef<HTMLDivElement>(null);

  const [mounted, setMounted] = useState(false);
  const [size, setSize] = useState({ width: 800, height: 500 });
  const [moreActions,setMoreActions]=useState(false);
  useBack(moreActions,()=>setMoreActions(false),6);
  const [showShapes, setShowShapes] = useState(false);

  const [templateTag]=useState(()=>seed?autoTag(seed):undefined);
  const [tool, setTool] = useState<Tool>("select");
  const [objects, setObjects] = useState<CanvasObject[]>(()=>seed??[]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<CanvasObject[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [strokeColor, setStrokeColor] = useState("#111827");
  const [fillColor, setFillColor] = useState("#3b82f6");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [showInvite, setShowInvite] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const lineStart=useRef<{id:string;x:number;y:number}|null>(null);
  const strokeId = useRef<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [resizing, setResizing] = useState<{ tableId: string; type: "col" | "row"; index: number; start: number; startSize: number } | null>(null);

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const [editPos, setEditPos] = useState({ x: 0, y: 0, fontSize: 18 });
  const [editingCell, setEditingCell] = useState<{ tableId: string; row: number; col: number } | null>(null);

  // Table resize drag state

  const [showSuccess, setShowSuccess] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [inviteStatus, setInviteStatus] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [chatPercent,setChatPercent]=useState(44);
  const splitRef=useRef<HTMLDivElement>(null);
  const resizeChat=(percent:number)=>setChatPercent(Math.max(22,Math.min(80,Math.round(percent))));
  const [chatOpen, setChatOpen] = useState(()=>{
    if(openChat)return true;
    if(!currentNoteId||typeof window==="undefined")return false;
    const params=new URLSearchParams(location.search);
    return params.get("note")===currentNoteId&&params.get("chat")==="1";
  });
  useEffect(()=>{
    if(!chatOpen)return;
    const url=new URL(location.href);
    if(url.searchParams.get("chat")==="1"){
      url.searchParams.delete("chat");
      window.history.replaceState(window.history.state,"",url);
    }
  },[chatOpen]);
  const [access, setAccess] = useState<"owner" | "read" | "write">("owner");
  const [shareAccess, setShareAccess] = useState<"read" | "write">("read");
  const [linkGrant,setLinkGrant]=useState<{mode:string;url:string}|null>(null);
  const [joinError,setJoinError]=useState("");
  const [sending,setSending]=useState(false);
  const [linkVersion,renew]=useState(0);
  const [authorized, setAuthorized] = useState(false);
  const [ready, setReady] = useState(false);
  const writable = access !== "read";
  const canEdit = !currentNoteId || (authorized && ready && writable);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const sharedId = authorized ? currentNoteId : null;
  const { messages, setMessages, post, chatError } = useNoteChat(sharedId);
  useEffect(() => {
    const viewport = window.visualViewport;
    const reveal = () => {
      const input = document.activeElement;
      if (input && (input===textEditRef.current||input.getAttribute("aria-label")==="Chat message"))
        input.scrollIntoView({ block: "nearest" });
    };
    viewport?.addEventListener("resize", reveal);
    return () => viewport?.removeEventListener("resize", reveal);
  }, []);
  const chatList = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = chatList.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length, chatOpen]);

  const showTableDropdown = tool === "table";
  const pendingText = useRef<Extract<CanvasObject,{type:"text"}> | null>(null);
  const stickyField = useRef<"title"|"body">("title");
  useEffect(() => {
    const dismiss = (event:KeyboardEvent) => {
      if(event.key === "Escape") { setTool("select"); setShowShapes(false); }
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, []);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [highlightedRow, setHighlightedRow] = useState<number | null>(null);
  const [highlightedCol, setHighlightedCol] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; type: "row" | "col"; index: number } | null>(null);
  const [elementMenu, setElementMenu] = useState<{ x: number; y: number; id: string } | null>(null);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!mounted) return;
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setSize({
          width: Math.max(100, rect.width - 10),
          height: Math.max(80, rect.height - 10),
        });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, [mounted,authorized]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest?.('button[title="Shapes"]') && shapesMenuRef.current && !shapesMenuRef.current.contains(e.target as Node)) setShowShapes(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const skipHistory = useRef(false);

  const pushHistory = (objs: CanvasObject[]) => {
    setHistory((h) => {
      const next = h.slice(0, historyIndex + 1);
      next.push(JSON.parse(JSON.stringify(objs)));
      return next.slice(-50);
    });
    setHistoryIndex((i) => Math.min(i + 1, 49));
  };

  const undo = () => {
    if (historyIndex <= 0) return;
    skipHistory.current = true;
    const prev = history[historyIndex - 1];
    setObjects(prev);
    setHistoryIndex(historyIndex - 1);
  };

  const redo = () => {
    if (historyIndex >= history.length - 1) return;
    skipHistory.current = true;
    const next = history[historyIndex + 1];
    setObjects(next);
    setHistoryIndex(historyIndex + 1);
  };

  // Snapshot history when objects change (skip undo/redo updates)
  useEffect(() => {
    if (skipHistory.current) {
      skipHistory.current = false;
      return;
    }
    if (!isDrawing && !resizing) pushHistory(objects);
  }, [objects, isDrawing, resizing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!canEdit || editingTextId || editingCell || (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable], [role=dialog]"))) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (canEdit && (e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        setObjects((prev) => prev.filter((o) => o.id !== selectedId));
        setSelectedId(null);
        transformerRef.current?.nodes([]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, editingTextId, editingCell, historyIndex, history, canEdit]);

  const stickyDraft=useRef<{original:string;last:string}|null>(null);
  function changeInlineValue(value:string){
    setEditingValue(value);
    if(!canEdit||!editingTextId||editingCell||active?.type!=="sticky")return;
    const field=stickyField.current;
    const draft=stickyDraft.current;
    if(!draft||draft.last!==active[field])stickyDraft.current={original:active[field],last:value};
    else draft.last=value;
    setObjects(prev=>prev.map(o=>o.id===editingTextId&&o.type==="sticky"?{...o,[field]:value}:o));
  }

  function changeList(input:HTMLTextAreaElement,enter:boolean){
    const {value,selectionStart:a,selectionEnd:b}=input;
    const start=value.slice(0,a).lastIndexOf("\n")+1;
    const end=value.indexOf("\n",a);
    const line=value.slice(start,end<0?undefined:end);
    let next:string,caret:number;
    if(enter){
      if(!line.startsWith("• "))return false;
      if(line.trim()==="•"){
        next=value.slice(0,start)+value.slice(start+line.length);
        caret=start;
      }else{
        const at=Math.max(a,start+2);
        next=value.slice(0,at)+"\n• "+value.slice(Math.max(at,b));caret=at+3;
      }
    }else{
      const block=value.slice(start,b);
      const remove=line.startsWith("• ");
      const changed=block.split("\n").map(s=>remove?s.replace(/^• /,""):s.startsWith("• ")?s:"• "+s).join("\n");
      if(remove&&b<start+2){next=value.slice(0,start)+value.slice(start+2);caret=start}
      else{next=value.slice(0,start)+changed+value.slice(b);caret=start+changed.length}
    }
    flushSync(()=>changeInlineValue(next));
    input.focus({preventScroll:true});input.setSelectionRange(caret,caret);
    return true;
  }

  const startTextEdit = (id: string, text: string, x: number, y: number, fontSize = 18, field: "title"|"body" = "title") => {
    if (!canEdit) return;
    stickyDraft.current=null;
    stickyField.current = field;
    const value = id.startsWith("demo-") && ["My Note Title","Double-click text to edit"].includes(text) ? "" : text;
    flushSync(()=>{
      setEditingCell(null);
      setEditingTextId(id);
      setEditingValue(value);
      setEditPos({x,y,fontSize});
    });
    textEditRef.current?.focus({preventScroll:true});
    textEditRef.current?.setSelectionRange(value.length,value.length);

  };

  const finishTextEdit = () => {
    const editedId = editingTextId;
    const draft = pendingText.current;
    pendingText.current = null;
    setEditingTextId(null);
    if(tool==="bullet")setTool("select");
    if (!canEdit || !editedId) return;
    if (draft) {
      setTool("select");
      if (editingValue.trim() && editingValue.trim() !== "•")
        setObjects(prev => [...prev, {...draft, text:editingValue}]);
      return;
    }
    // Sticky fields already participate in live sync. Blur must not replay stale text.
    if(active?.type==="sticky")return;
    setObjects(prev => prev.filter(o => o.id !== editedId || o.type !== "text" || editingValue.trim())
      .map(o => o.id !== editedId ? o : o.type === "text" ? {...o,text:editingValue}
        : o));
  };

  const createTextAt = (pos: { x: number; y: number }, style: "text" | "heading" | "bullet" = "text") => {
    const id = crypto.randomUUID();
    let text = "";
    let fontSize = 18;
    let fontWeight: string | undefined;
    if (style === "heading") { text = ""; fontSize = 32; fontWeight = "bold"; }
    else if (style === "bullet") { text = "• "; fontSize = 18; }
    else { text = ""; fontSize = 18; }
    const newObj: CanvasObject = { id, type: "text", x: Math.max(0,Math.min(pos.x,(stageRef.current?.width()||size.width)-72)), y: Math.max(0,pos.y - fontSize / 2), text, fontSize, fill: strokeColor, fontWeight };
    pendingText.current = newObj;

    startTextEdit(id, text, newObj.x, newObj.y, fontSize);
  };

  const createStickyAt = (pos: { x: number; y: number }) => {
    const id = crypto.randomUUID();
    setObjects((prev) => [
      ...prev,
      {
        id,
        type: "sticky",
        x: pos.x - 100,
        y: pos.y - 60,
        width: 200,
        height: 160,
        title:"", body:"",

        fill: "#fef08a",
      },
    ]);
    setTool("select");
    setSelectedId(id);
  };

  const createTableAt = (pos: { x: number; y: number }, rows = 3, cols = 3) => {
    const id = crypto.randomUUID();
    const safeRows = Math.max(1, Math.min(10, rows));
    const safeCols = Math.max(1, Math.min(10, cols));
    const cells: TableCell[][] = Array.from({ length: safeRows }, () => Array.from({ length: safeCols }, () => ({ text: "" })));
    setObjects((prev) => [
      ...prev,
      {
        id,
        type: "table",
        x: Math.max(0,Math.min(pos.x,size.width-safeCols*110)),
        y: Math.max(28,pos.y), caption:"Table title",
        cols: safeCols,
        rows: safeRows,
        colWidths: Array(safeCols).fill(110),
        rowHeights: Array(safeRows).fill(36),
        cells,
      },
    ]);
    setTool("select");
    setSelectedId(id);
  };

  const [uploads,setUploads]=useState<ImageFrame[]>([]);
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !canEdit) return;
    const id = crypto.randomUUID();
    const frame={id,x:80,y:140,width:220,height:160};
    setUploads(prev=>[...prev,frame]);
    setTool("select");
    try {
      const src=await uploadMedia(file,userId||"",currentNoteId,"canvas");
      setObjects((prev) => [...prev, { ...frame, type: "image", src }]);
    } catch {
      alert("The image could not be added. Please try again.");
    } finally {
      setUploads(prev=>prev.filter(item=>item.id!==id));
    }
  };

  const checkDeselect = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (e.target === e.target.getStage()) {
      setSelectedId(null);
      transformerRef.current?.nodes([]);
    }
  };

  const handleSelect = (id: string) => {
    if (tool !== "select") return;
    setSelectedId(id);
    const node = stageRef.current?.findOne("#" + id);
    if (node && transformerRef.current) {
      transformerRef.current.nodes([node]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  };

  const handleContextMenu = (e: Konva.KonvaEventObject<PointerEvent>, id: string) => {
    e.evt.preventDefault();
    e.cancelBubble = true;
    // Select the element first
    setSelectedId(id);
    const node = stageRef.current?.findOne("#" + id);
    if (node && transformerRef.current) {
      transformerRef.current.nodes([node]);
      transformerRef.current.getLayer()?.batchDraw();
    }
    setElementMenu({ x: e.evt.clientX, y: e.evt.clientY, id });
    setContextMenu(null);
  };

  const bringToFront = (id: string) => {
    setObjects((prev) => {
      const obj = prev.find((o) => o.id === id);
      if (!obj) return prev;
      return [...prev.filter((o) => o.id !== id), obj];
    });
    setElementMenu(null);
  };

  const sendToBack = (id: string) => {
    setObjects((prev) => {
      const obj = prev.find((o) => o.id === id);
      if (!obj) return prev;
      return [obj, ...prev.filter((o) => o.id !== id)];
    });
    setElementMenu(null);
  };

  const deleteObject = (id: string) => {
    setObjects((prev) => prev.filter((o) => o.id !== id));
    setSelectedId(null);
    transformerRef.current?.nodes([]);
    setElementMenu(null);
  };

  const editObject = (id: string) => {
    const obj = objects.find((o) => o.id === id);
    if (!obj) return;
    if (obj.type === "text") {
      startTextEdit(obj.id, obj.text, obj.x, obj.y, obj.fontSize);
    } else if (obj.type === "sticky") {
      startTextEdit(obj.id, obj.title, obj.x + 10, obj.y + 10, 16);
    }
    setElementMenu(null);
  };

  const getPointer = () => stageRef.current?.getPointerPosition() ?? null;

  const paintPaper=(spans?:number[])=>{
    const id=spans?"region-"+crypto.randomUUID():"canvas-background";
    setObjects(prev=>[...prev.filter(o=>o.id!==id&&!(spans&&o.type==="rect"&&o.spans&&
      o.spans.length===spans.length&&o.spans.every((v,i)=>v===spans[i]))),
      {type:"rect",id,x:0,y:0,width:0,height:0,fill:fillColor,spans}]);
  };
  const paintAt=(target:Konva.Node,pos:{x:number;y:number})=>{
    const stage=stageRef.current;
    if(!stage)return;
    if(target!==stage){
      setObjects(prev=>prev.map(o=>o.id===(target.id()||target.getParent()?.id())&&
        (o.type==="rect"||o.type==="triangle"||o.type==="oval"||o.type==="circle")?{...o,fill:fillColor}:o));
      return;
    }
    const ink=new Konva.Group();
    for(const node of stage.getLayers()[0].getChildren())if(node instanceof Konva.Line)ink.add(node.clone());
    if(!ink.getChildren().length){paintPaper();return}
    const width=Math.ceil(stage.width()),height=Math.ceil(stage.height());
    if(width*height>8000000){ink.destroy();window.alert("This drawing is too large for enclosed fill.");return}
    const mask=ink.toCanvas({x:0,y:0,width,height,pixelRatio:1});
    ink.destroy();
    const data=mask.getContext("2d")!.getImageData(0,0,width,height).data;
    mask.width=mask.height=0;
    const runs=enclosedRuns(data,width,height,Math.floor(pos.x),Math.floor(pos.y));
    if(runs===null)paintPaper();
    else if(runs.length)paintPaper(runs);
  };

  const handlePointerDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (!canEdit && tool !== "select") return;
    const pos = getPointer();
    if (!pos) return;

    if(editingTextId||editingCell){textEditRef.current?.blur();return;}
    if ("button" in e.evt && e.evt.button !== 0) return;
    if(tool==="bucket"){paintAt(e.target,pos);return}
    if (tool === "eraser") {
      setIsDrawing(true);
      eraseAt(pos);
      return;
    }
    if(tool==="bullet"){
      const id=e.target.id()||e.target.getParent()?.id();
      const obj=objects.find(o=>o.id===id);
      if(obj?.type==="sticky"||obj?.type==="text"){
        if(e.evt.cancelable)e.evt.preventDefault();
        const sticky=obj.type==="sticky";
        const raw=sticky?obj.body:obj.text;
        const body=/^Add notes…$/.test(raw)?"":raw;
        const value=body+(body&&!body.endsWith("\n")?"\n":"")+"• ";
        startTextEdit(obj.id,value,obj.x+(sticky?10:0),obj.y+(sticky?36:0),sticky?14:obj.fontSize,"body");
        return;
      }
      if(e.target!==stageRef.current||!free)return;
    }
    if (tool === "text" || tool === "heading" || tool === "bullet") {
      if(e.evt.cancelable)e.evt.preventDefault();
      createTextAt(pos, tool);
      return;
    }
    if(tool==="table"||tool==="sticky")return;
    if (tool === "select") { checkDeselect(e); return; }

    const id = crypto.randomUUID();

    if(Object.hasOwn(diagrams,tool)){
      const diagram=tool as Diagram;
      setObjects(prev=>[...prev,{id,type:"rect",diagram,x:Math.max(0,pos.x-48),y:Math.max(0,pos.y-36),width:96,height:72,fill:fillColor}]);
      setTool("select");
    }else if(tool==="rect"){
      setObjects((prev) => [...prev, { id, type: "rect", x: pos.x - 45, y: pos.y - 30, width: 90, height: 60, fill: fillColor }]);
      setTool("select");
    } else if (tool === "circle") {
      setObjects((prev) => [...prev, { id, type: "circle", x: pos.x, y: pos.y, radius: 36, fill: fillColor }]);
      setTool("select");
    } else if (tool === "oval") {
      setObjects((prev) => [...prev, { id, type: "oval", x: pos.x, y: pos.y, radiusX: 50, radiusY: 30, fill: fillColor }]);
      setTool("select");
    } else if (tool === "triangle") {
      setObjects((prev) => [...prev, { id, type: "triangle", x: pos.x, y: pos.y, radius: 40, fill: fillColor }]);
      setTool("select");
    } else if (tool==="line"||tool==="arrow"||tool==="doubleArrow"||tool==="curve") {
      const x=Math.max(55,pos.x), y=Math.max(45,pos.y);
      const points=tool==="curve"?[x-50,y,x,y-35,x+50,y]:[x-50,y,x+50,y];
      const variant=tool==="line"?undefined:tool;
      setObjects(prev=>[...prev,{id,type:"line",variant,points,stroke:strokeColor,strokeWidth}]);
      lineStart.current={id,x:pos.x,y:pos.y};
      setIsDrawing(true);
    } else if (tool === "brush" || tool === "pencil") {
      strokeId.current = id;
      setIsDrawing(true);
      setObjects((prev) => [
        ...prev,
        { id, type: "freehand", points: [pos.x, pos.y], stroke: strokeColor, strokeWidth: tool === "pencil" ? Math.max(1, Math.round(strokeWidth / 2)) : strokeWidth, tension: tool === "pencil" ? 0 : 0.4 },
      ]);
    }
  };

  const eraseAt = (pos:{x:number;y:number}) => {
    setObjects(prev => {
      const next = prev.filter(o => {
        if (!("points" in o)) return true;
        const p = o.points;
        for(let i=0;i<p.length;i+=2){
          const dx=(p[i+2]??p[i])-p[i], dy=(p[i+3]??p[i+1])-p[i+1];
          const x=pos.x-p[i], y=pos.y-p[i+1];
          const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy || 1)));
          if(Math.hypot(x-t*dx,y-t*dy)<=8+o.strokeWidth/2) return false;
        }
        return true;
      });
      return next.length === prev.length ? prev : next;
    });
  };

  const beginResize = (tableId:string, type:"row"|"col", index:number, startSize:number) =>
    (event:Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      event.cancelBubble = true;
      if (!canEdit || tool !== "select") return;
      const pos = getPointer();
      if (pos) setResizing({tableId,type,index,startSize,start:type==="row"?pos.y:pos.x});
    };

  const finishTransform = (node:Konva.Node) => {
    const id=node.id();
    const {x,y}=node.position();
    const sx=node.scaleX(), sy=node.scaleY();
    node.scale({x:1,y:1});
    if (!canEdit || tool!=="select" || !id) return;
    if (objects.some(o=>o.id===id && "points" in o)) node.position({x:0,y:0});
    setObjects(prev=>prev.map((o):CanvasObject=>{
      if (o.id!==id || o.type==="table" || !("radius" in o || "width" in o || "points" in o || o.type==="oval" || o.type==="text")) return o;
      if ("points" in o) return {...o,points:o.points.map((v,i)=>i%2 ? y+v*sy : x+v*sx)};
      if ("width" in o) return {...o,x,y,width:o.width*sx,height:o.height*sy};
      if (o.type==="oval") return {...o,x,y,radiusX:o.radiusX*sx,radiusY:o.radiusY*sy};
      if (o.type==="text") return {...o,x,y,fontSize:Math.max(8,o.fontSize*sx)};
      return {...o,x,y,radius:o.radius*sx};
    }));
  };

  const handlePointerMove = () => {
    if (!canEdit) return;
    if (tool==="eraser" && isDrawing) {
      const pos=getPointer();
      if(pos) eraseAt(pos);
      return;
    }
    if (resizing) {
      const pos = getPointer();
      if (!pos) return;
      setObjects((prev) =>
        prev.map((o) => {
          if (o.id !== resizing.tableId || o.type !== "table") return o;
          const delta = (resizing.type === "col" ? pos.x : pos.y) - resizing.start;
          const newSize = Math.max(resizing.type==="row"?24:40, resizing.startSize + delta);
          if (resizing.type === "col") {
            const colWidths = [...o.colWidths];
            colWidths[resizing.index] = newSize;
            return { ...o, colWidths };
          } else {
            const rowHeights = [...o.rowHeights];
            rowHeights[resizing.index] = newSize;
            return { ...o, rowHeights };
          }
        })
      );
      return;
    }

    const start=lineStart.current;
    if(start){
      const end=getPointer();
      if(!end)return;
      const dx=end.x-start.x,dy=end.y-start.y;
      if(Math.hypot(dx,dy)<6)return;
      const points=tool==="curve"?[start.x,start.y,start.x+dx/2+dy*.35,start.y+dy/2-dx*.35,end.x,end.y]:[start.x,start.y,end.x,end.y];
      setObjects(prev=>prev.map(o=>o.id===start.id&&o.type==="line"?{...o,points}:o));
      return;
    }
    if (!isDrawing || (tool !== "brush" && tool !== "pencil")) return;
    const pos = getPointer();
    if (!pos) return;
    const active = strokeId.current;
    setObjects(prev => prev.map(o => o.id === active && o.type === "freehand"
      ? { ...o, points: [...o.points, pos.x, pos.y] } : o));
  };

  const handlePointerUp = () => {
    if(lineStart.current){lineStart.current=null;setTool("select")}
    strokeId.current = null;
    setIsDrawing(false);
    setResizing(null);
  };

  const clearCanvas = () => {
    setObjects([]);
    setSelectedId(null);
    transformerRef.current?.nodes([]);
  };

  const [decision, ask] = useState<null | ((answer: "save" | "discard" | "stay") => void)>(null);
  const draftKey = "notestuff:draft:new:" + userId;
  const initialObjects = useRef(objects);
  const restored = useRef(!!seed);
  const [draftState, setDraftState] = useState("");
  const dirty = !currentNoteId && (initialObjects.current.length > 0 || objects !== initialObjects.current || title !== "Untitled Note");
  useEffect(() => {
    if (currentNoteId || !userId || restored.current) return;
    restored.current = true;
    try {
      const raw = isDemo?null:localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw);
      const data = Array.isArray(draft) ? draft : draft.items;
      if (!Array.isArray(data)) return;
      setObjects(deserializeCanvas(data));
      window.dispatchEvent(new CustomEvent("note-title", {detail:draft.title || "Untitled Note"}));
      setDraftState("Draft restored");
    } catch { setDraftState("Draft unavailable"); }
  }, [currentNoteId,userId]);

  useEffect(() => {
    if (!userId || !dirty) return;
    const persist = () => {
      try {
        if(!isDemo)localStorage.setItem(draftKey, JSON.stringify({title,items:objects,at:Date.now()}));
        setDraftState("Draft on device");
      } catch { setDraftState("Draft storage full · Save now"); }
    };
    persist();
    window.addEventListener("pagehide", persist);
    return () => window.removeEventListener("pagehide", persist);
  }, [objects,title,dirty,userId,draftKey]);

  useEffect(() => {
    if (!uploads.length && !dirty && saveStatus !== "saving" && saveStatus !== "error") return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty,saveStatus,uploads.length]);

  const loadedNoteId = useRef<string | null>(null);

  useEffect(() => {
    const close = () => {
      setContextMenu(null);
      setElementMenu(null);
    };
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, []);

  const [savingNow,setSavingNow]=useState(false);
  const quickSave=async(copy:boolean,startChat=false)=>{
    if(savingNow)return;
    setSavingNow(true);
    try{await performSave(copy||!currentNoteId,startChat)}
    finally{setSavingNow(false)}
  };

  const serializeCanvas = (objs: CanvasObject[]): CanvasObject[] => {
    return objs.map((o) => {
      switch (o.type) {
        case "rect": return {...o};
        case "circle": return { id: o.id, type: o.type, x: o.x, y: o.y, radius: o.radius, fill: o.fill };
        case "oval": return { id: o.id, type: o.type, x: o.x, y: o.y, radiusX: o.radiusX, radiusY: o.radiusY, fill: o.fill };
        case "triangle": return { id: o.id, type: o.type, x: o.x, y: o.y, radius: o.radius, fill: o.fill };
        case "line": return { variant:o.variant, id: o.id, type: o.type, points: o.points, stroke: o.stroke, strokeWidth: o.strokeWidth };
        case "freehand": return { id: o.id, type: o.type, points: o.points, stroke: o.stroke, strokeWidth: o.strokeWidth, tension: o.tension };
        case "text": return { id: o.id, type: o.type, x: o.x, y: o.y, text: o.text, fontSize: o.fontSize, fill: o.fill, fontStyle: o.fontStyle, fontWeight: o.fontWeight };
        case "image": return { id: o.id, type: o.type, x: o.x, y: o.y, width: o.width, height: o.height, src: mediaRef(o.src) };
        case "sticky": return { id: o.id, type: o.type, x: o.x, y: o.y, width: o.width, height: o.height, title: o.title, body: o.body, fill: o.fill };
        case "table": return { id: o.id, type: o.type, x: o.x, y: o.y, cols: o.cols, rows: o.rows, colWidths: o.colWidths, rowHeights: o.rowHeights, cells: o.cells, ...(o.caption?{caption:o.caption}:{}) };
        default: return o;
      }
    });
  };

  const deserializeCanvas = (data: any): CanvasObject[] => {
    let arr = data;
    if (typeof data === "string") {
      try { arr = JSON.parse(data); } catch { return []; }
    }
    if (!Array.isArray(arr)) return [];
    return arr.filter((o) => o && typeof o.id === "string" && typeof o.type === "string");
  };

  const [viewers, setViewers] = useState<string[]>([]);
  const { session: sync, visible, frames } = useCanvasSync(sharedId, objects, writable, viewers.length > 1, serializeCanvas, deserializeCanvas,
    items => {
      loadedNoteId.current = currentNoteId ?? null;
      setReady(true);
      setObjects(items);
      setSelectedId(null);
      setHistory([]);
      setHistoryIndex(-1);
      transformerRef.current?.nodes([]);
    },
    (state, reason) => { setSaveStatus(state); setSaveError(reason ?? ""); }, uploads
  );

  const performSave = async (asNew: boolean,startChat=false) => {
    if (uploads.length) { alert("Please wait for the image upload to finish."); return; }
    if (!userId) return;

    const clean = serializeCanvas(objectsRef.current.length ? objectsRef.current : objects);
    const payload = {
      title: title || "Untitled Note",
      canvas_data: clean,
      user_id: userId,
      updated_at: new Date().toISOString(),
    };
    let error;
    let savedId = currentNoteId;
    if (!asNew && currentNoteId) {
      if (!canEdit || !sync.current) return;
      try { await sync.current.save(payload.title); }
      catch (err) { alert(String(err)); return; }
    } else {
      let res = await supabase.from("notes").insert({...payload,tags:[templateTag||savedKind||autoTag(clean)]}).select("id").single();
      if(res.error?.code==="PGRST204" && res.error.message.includes("tags")){
        res=await supabase.from("notes").insert(payload).select("id").single();
      }
      error = res.error;
      if (res.data) savedId = res.data.id;
    }
    if (error) {
      alert("Could not save: " + error.message);
    } else {
      if (!currentNoteId) localStorage.removeItem(draftKey);
      if (savedId) window.dispatchEvent(new CustomEvent("note-saved", { detail: { id: savedId, title: payload.title, openChat:startChat } }));
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 2500);
      onSaved?.();
      return true;
    }
  };

  const [members,setMembers]=useState<{id:string;name:string;access:string}[]>([]);
  const [memberMessage,reportMembers]=useState("");
  const [changing,setChanging]=useState("");
  const [revision,reloadMembers]=useState(0);
  useEffect(()=>{
    if(!showInvite||!currentNoteId||!authorized||access!=="owner"||isDemo)return;
    let live=true;
    setMembers([]);reportMembers("Loading people…");
    void (async()=>{
      const {data,error}=await supabase.from("note_collaborators").select("user_id,access").eq("note_id",currentNoteId);
      if(!live)return;
      if(error||!data){reportMembers("Could not load people.");return}
      const people=data.filter(p=>p.user_id&&p.user_id!==userId);
      if(!people.length){reportMembers("People appear here after they open a link.");return}
      const names=await supabase.from("ns_handles").select("id,username").in("id",people.map(p=>p.user_id));
      if(!live)return;
      if(names.error){reportMembers("Could not load usernames.");return}
      setMembers(people.map(p=>({id:p.user_id,access:p.access,name:names.data?.find(h=>h.id===p.user_id)?.username||""})));
      reportMembers("");
    })();
    return ()=>{live=false};
  },[showInvite,currentNoteId,authorized,access,userId,revision]);
  const revokeMember=async(id:string)=>{
    if(changing||sending||!currentNoteId||access!=="owner"||!authorized)return;
    if(!confirm("Remove this person and expire all outstanding links and invitations for this note? Other members keep access. The canvas will reload."))return;
    setChanging(id);
    try{
      if(!sync.current)throw Error();
      await sync.current.save(title||"Untitled Note");
      const {error}=await supabase.rpc("ns_mobile_remove_member",{nid:currentNoteId,member_id:id});
      if(error)throw error;
      location.reload();
    }catch{reportMembers("Could not confirm removal. Refresh and check access.");setChanging("")}
  };
  const allowEditing=async(id:string)=>{
    if(changing||!currentNoteId||access!=="owner"||!authorized)return;
    setChanging(id);reportMembers("");
    try{
      const result=await supabase.from("note_collaborators").update({access:"write"}).eq("note_id",currentNoteId).eq("user_id",id).eq("access","read").select("access").single();
      if(result.error||result.data?.access!=="write")throw Error();
      setMembers(list=>list.map(p=>p.id===id?{...p,access:"write"}:p));
      reportMembers("Editing enabled.");
    }catch{reportMembers("Could not change access. Refresh and try again.")}
    finally{setChanging("")}
  };
  useEffect(()=>{
    if(!currentNoteId||!authorized||access==="owner"||isDemo)return;
    let live=true;
    const check=async()=>{
      if(document.hidden)return;
      const {data,error}=await supabase.from("note_collaborators").select("access").eq("note_id",currentNoteId).eq("user_id",userId).maybeSingle();
      if(live&&!error&&!data){setAuthorized(false);setReady(false);setJoinError("You no longer have access to this note.");return}
      if(live&&access==="read"&&data?.access==="write"){setReady(false);setAccess("write")}
    };
    const timer=setInterval(check,10000);
    window.addEventListener("focus",check);
    return ()=>{live=false;clearInterval(timer);window.removeEventListener("focus",check)};
  },[currentNoteId,userId,authorized,access]);
  const getShareLink=()=>linkGrant?.mode===shareAccess?linkGrant.url:"";
  useEffect(()=>{
    if(!showInvite||!currentNoteId||!authorized||access!=="owner")return;
    let stopped=false;
    setLinkGrant(null);setShareCopied(false);setInviteStatus("");
    const base=location.origin+noteLink(location.pathname,currentNoteId);
    if(isDemo){setLinkGrant({mode:shareAccess,url:base+"&access="+shareAccess});return}
    void supabase.rpc("ns_issue_link",{nid:currentNoteId,mode:shareAccess}).then(({data,error})=>{
      if(stopped)return;
      if(error||!data)setInviteStatus("Could not create link. Please retry.");
      else setLinkGrant({mode:shareAccess,url:base+"#invite="+encodeURIComponent(data)});
    });
    return ()=>{stopped=true};
  },[currentNoteId,authorized,access,showInvite,shareAccess,linkVersion]);

  const copyShareLink=async()=>{
    const link=getShareLink();
    if(!link)return;
    try{await navigator.clipboard.writeText(link);setShareCopied(true);setTimeout(()=>setShareCopied(false),2500)}
    catch{setInviteStatus("Select the link above and copy it manually.")}
  };
  const shareOutside=async()=>{
    const url=getShareLink();
    if(!url)return;
    if(typeof navigator.share!=="function"){await copyShareLink();return}
    try{await navigator.share({title:"NoteStuff",url})}
    catch(error){
      if(error instanceof Error && error.name==="AbortError")return;
      setInviteStatus("Sharing unavailable. Copy the link and paste it into your app.");
    }
  };
  const disableLinks=async()=>{
    if(!currentNoteId||!confirm("Cancel all pending invitations and links for this note? Existing members keep their access."))return;
    if(!isDemo){
      const {error}=await supabase.rpc("ns_disable_links",{nid:currentNoteId});
      if(error){setInviteStatus("Could not disable links.");return}
    }
    setLinkGrant(null);setShowInvite(false);
    alert("Outstanding links disabled. Reopen Invite to create a fresh link.");
  };
  const handleInvite=async()=>{
    const email=inviteEmail.trim();
    if(!email||!currentNoteId||sending)return;
    if(isDemo){setInviteStatus("Demo only. No email sent.");setInviteEmail("");return}
    setSending(true);setInviteStatus("Sending invitation…");
    try{
      const {data:secret,error}=await supabase.rpc("ns_issue_link",{nid:currentNoteId,mode:shareAccess,destination:email});
      if(error||!secret){setInviteStatus(error?.message||"Could not create invitation.");return}
      const result=await supabase.functions.invoke("send-invite",{body:{nid:currentNoteId,secret}});
      if(result.error||!result.data?.ok){setInviteStatus("Email was not sent. Retry or copy the shareable link.");return}
      setInviteEmail("");setInviteStatus("Invitation emailed to "+email);
      setCollaborators(prev=>[...new Set([...prev,email])]);setChatOpen(true);
    }catch{setInviteStatus("Could not send invitation. Please retry.")}
    finally{setSending(false)}
  };

  const sendChat = async () => {
    const text = chatInput.trim();
    if (!text || !currentNoteId || !userId) return;
    const sent = await post({
      note_id: currentNoteId,
      user_id: userId,
      author_name: displayName || "Someone",
      text,
    });
    if (sent) setChatInput(value => value.trim() === text ? "" : value);
  };

  const sendChatImage = async (file: File) => {
    if (!currentNoteId || !userId) return;
    let imageUrl:string;
    try{imageUrl=await uploadMedia(file,userId,currentNoteId,"chat")}
    catch{alert("The image could not be uploaded. Please try again.");return}
    await post({
      note_id: currentNoteId,
      user_id: userId,
      author_name: displayName || "Someone",
      text: "",
      image_url: imageUrl,
    });
  };

  const objectsRef = useRef(objects);
  useEffect(() => { objectsRef.current = objects; }, [objects]);

  // Only the server can establish a membership or select a role.
  useEffect(()=>{
    if(!currentNoteId||!userId)return;
    let cancelled=false;
    async function open(){
      if(isDemo){setAccess("owner");setAuthorized(true);return}
      const url=new URL(location.href);
      const secret=url.searchParams.get("note")===currentNoteId?new URLSearchParams(url.hash.slice(1)).get("invite"):null;
      const {data,error}=await supabase.rpc("ns_open_note",{nid:currentNoteId,secret});
      if(cancelled)return;
      if(error||!["owner","read","write"].includes(data)){
        setJoinError("Could not open this note. Check your account or ask the owner for a fresh invitation.");return;
      }
      if(secret){
        const current=new URL(location.href);
        if(current.hash===url.hash){current.hash="";window.history.replaceState(window.history.state,"",current)}
      }
      setAccess(data);setAuthorized(true);
    }
    void open().catch(()=>{if(!cancelled)setJoinError("Connection failed. Reload to try again.")});
    return ()=>{cancelled=true};
  },[currentNoteId,userId]);

  // Presence: track who is viewing

  useEffect(() => {
    if (!authorized || !currentNoteId || !userId) return;
    const channel = supabase.channel(`presence:${currentNoteId}`, {
      config: { presence: { key: userId } },
    });
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        // One entry per user, even if they opened the link in several tabs
        const names = Object.values(state).map((entries: any) => entries?.[0]?.name || "Someone");
        setViewers([...new Set(names)]);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ name: displayName || "Someone", online_at: new Date().toISOString() });
        }
      });
    return () => { supabase.removeChannel(channel); };
  }, [authorized,currentNoteId, userId]);

  useEffect(() => {
    if (!leave) return;
    leave.current = async () => {
      if (uploads.length) { alert("Please wait for the image upload to finish."); return false; }
      if (currentNoteId) {
        if (canEdit && (saveStatus === "saving" || saveStatus === "error")) {
          try { await sync.current!.save(title || "Untitled Note"); }
          catch { alert("Save failed. Your note is still open."); return false; }
        }
        return true;
      }
      if (!dirty) return true;
      const answer = await new Promise<"save" | "discard" | "stay">(resolve => ask(() => resolve));
      ask(null);
      if (answer === "save") {
        return (await performSave(true)) === true;
      }
      if (answer !== "discard") return false;
      localStorage.removeItem(draftKey);
      window.dispatchEvent(new CustomEvent("note-title", {detail:"Untitled Note"}));
      return true;
    };
    return () => { leave.current = null; };
  });

  const first=objects[0];
  const studio=first?.type==="mermaid"||first?.type==="flowchart"?first:null;
  const tasks=objects.length===1&&first?.type==="table"&&first.cols===2&&first.cells[0]?.[0]?.checkbox?first:null;
  const kind=(templateTag||savedKind||autoTag(objects)).replace("notestuff:type:","");
  const [dateCell,pickDate]=useState<{id:string;r:number;c:number;value:string}|null>(null);
  const dateColumn=(table:TaskTable)=>kind==="Expense tracker"?table.cells[0].findIndex(h=>h.text.trim().toLowerCase()==="date"):-1;
  const [today,refreshToday]=useState(()=>localDay());
  useEffect(()=>{
    if(kind!=="Expense tracker")return;
    const refresh=()=>refreshToday(localDay());
    refresh();
    const timer=setInterval(refresh,30000);
    window.addEventListener("focus",refresh);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",refresh)};
  },[kind]);
  const free=!tasks&&(!kind||kind==="Freeform");
  const allowed=studio?[]:free?null:tasks?[]:kind==="Meeting notes"?["select","text","heading","bullet","sticky"]:["select","table"];
  const context=tool==="select"?objects.find(o=>o.id===selectedId)?.type||"":tool;
  const ink=["brush","pencil","freehand","line","arrow","doubleArrow","curve"].includes(context);
  const stroke=ink||["text","heading","bullet"].includes(context);
  const fill=Object.hasOwn(diagrams,context)||["bucket","rect","circle","oval","triangle"].includes(context)||(tool==="select"&&context==="sticky");
  const takeSnapshot = () => {
    const stage = stageRef.current;
    if(tasks){const link=document.createElement("a");link.download="checklist.png";link.href=taskImage(tasks);link.click();return}
    if (!stage) return;
    const tr = transformerRef.current;
    const nodes = tr?.nodes() ?? [];
    tr?.nodes([]);
    tr?.getLayer()?.batchDraw();
    const dataURL = stage.toDataURL({ pixelRatio: 2 });
    const link = document.createElement("a");
    link.download = `notestuff-${Date.now()}.png`;
    link.href = dataURL;
    link.click();
    tr?.nodes(nodes);
    tr?.getLayer()?.batchDraw();
  };

  const selectShape = (shape: Tool) => {
    setTool(shape);
    setShowShapes(false);
    setSelectedId(null);
    transformerRef.current?.nodes([]);
  };

  const startCellEdit = (tableId: string, row: number, col: number, currentText: string, x: number, y: number) => {
    if (!canEdit) return;
    flushSync(()=>{
      setEditingTextId(null);
      setEditingCell({tableId,row,col});
      setEditingValue(currentText);
      setEditPos({x,y:Math.max(0,y),fontSize:row<0?15:14});
    });
    textEditRef.current?.focus({preventScroll:true});
    if(row<0)textEditRef.current?.select();

  };

  const finishCellEdit = () => {
    if (!canEdit || !editingCell) return;
    setObjects((prev) =>
      prev.map((o) => {
        if (o.id === editingCell.tableId && o.type === "table") {
          if(editingCell.row<0)return {...o,caption:editingValue.trim()||"Table title"};
          const newCells = o.cells.map((r, ri) =>
            r.map((c, ci) => (ri === editingCell.row && ci === editingCell.col ? { ...c, text: editingValue } : c))
          );
          const col=dateColumn(o);
          if(col>=0 && editingCell.row>0 && editingValue.trim() && !newCells[editingCell.row][col].text){
            newCells[editingCell.row][col]={...newCells[editingCell.row][col],text:localDay()};
          }
          return { ...o, cells: newCells };
        }
        return o;
      })
    );
    setEditingCell(null);
  };

  const deleteHighlightedRow = (tableId: string, index: number) => {
    updateTable(tableId, (t) => {
      if (t.rows <= 1 || (index===0 && t.cells[0].some(c=>c.sum||c.checkbox))) return t;
      return {
        ...t,
        rows: t.rows - 1,
        rowHeights: t.rowHeights.filter((_, i) => i !== index),
        cells: t.cells.filter((_, i) => i !== index),
      };
    });
    setHighlightedRow(null);
    setContextMenu(null);
  };

  const deleteHighlightedCol = (tableId: string, index: number) => {
    updateTable(tableId, (t) => {
      if (t.cols <= 1) return t;
      return {
        ...t,
        cols: t.cols - 1,
        colWidths: t.colWidths.filter((_, i) => i !== index),
        cells: t.cells.map((row) => row.filter((_, i) => i !== index)),
      };
    });
    setHighlightedCol(null);
    setContextMenu(null);
  };

  const insertRowAt = (tableId: string, index: number, before: boolean) => {
    const at = before ? index : index + 1;
    updateTable(tableId, (t) => {
      if(at===0 && t.cells[0].some(c=>c.sum||c.checkbox)) return t;
      const newCells = [...t.cells];
      newCells.splice(at, 0, Array.from({ length: t.cols }, () => ({ text: "" })));
      const newHeights = [...t.rowHeights];
      newHeights.splice(at, 0, 36);
      return { ...t, rows: t.rows + 1, cells: newCells, rowHeights: newHeights };
    });
    setContextMenu(null);
  };

  const insertColAt = (tableId: string, index: number, before: boolean) => {
    const at = before ? index : index + 1;
    updateTable(tableId, (t) => {
      const newCells = t.cells.map((row) => {
        const nr = [...row];
        nr.splice(at, 0, { text: "" });
        return nr;
      });
      const newWidths = [...t.colWidths];
      newWidths.splice(at, 0, 110);
      return { ...t, cols: t.cols + 1, cells: newCells, colWidths: newWidths };
    });
    setContextMenu(null);
  };

  const updateTable = (tableId: string, updater: (t: Extract<CanvasObject, { type: "table" }>) => Extract<CanvasObject, { type: "table" }>) => {
    setObjects((prev) => prev.map((o) => (o.id === tableId && o.type === "table" ? updater(o) : o)));
  };

  const activateCell = (t:Extract<CanvasObject,{type:"table"}>,r:number,c:number,x:number,y:number) => {
    if(!canEdit || tool!=="select") return;
    if(r>0 && c===dateColumn(t)){
      pickDate({id:t.id,r,c,value:t.cells[r][c].text});
      return;
    }
    if(r>0 && t.cells[0][c].checkbox){
      updateTable(t.id,table=>({...table,cells:table.cells.map((row,i)=>i!==r?row:row.map((cell,j)=>
        j===c?{...cell,text:cell.text==="✓"?"":"✓"}:cell))}));
    } else startCellEdit(t.id,r,c,t.cells[r][c].text,x,y);
  };

  const addRow = (tableId: string) => {
    updateTable(tableId, (t) => ({
      ...t,
      rows: t.rows + 1,
      rowHeights: [...t.rowHeights, 36],
      cells: [...t.cells, Array.from({ length: t.cols }, () => ({ text: "" }))],
    }));
  };

  const removeRow = (tableId: string) => {
    updateTable(tableId, (t) => {
      if (t.rows <= 1) return t;
      return {
        ...t,
        rows: t.rows - 1,
        rowHeights: t.rowHeights.slice(0, -1),
        cells: t.cells.slice(0, -1),
      };
    });
  };

  const addCol = (tableId: string) => {
    updateTable(tableId, (t) => ({
      ...t,
      cols: t.cols + 1,
      colWidths: [...t.colWidths, 110],
      cells: t.cells.map((row) => [...row, { text: "" }]),
    }));
  };

  const removeCol = (tableId: string) => {
    updateTable(tableId, (t) => {
      if (t.cols <= 1) return t;
      return {
        ...t,
        cols: t.cols - 1,
        colWidths: t.colWidths.slice(0, -1),
        cells: t.cells.map((row) => row.slice(0, -1)),
      };
    });
  };

  useBack(!!decision||showInvite||!!elementMenu||!!contextMenu||!!editingCell||!!editingTextId||showShapes||tool!=="select"||!!selectedId,()=>{
    if(decision){decision("stay");return}
    if(showInvite){setShowInvite(false);return}

    if(elementMenu||contextMenu){setElementMenu(null);setContextMenu(null);return}
    if(editingCell||editingTextId){textEditRef.current?.blur();return}
    if(showShapes||tool!=="select"){setShowShapes(false);setTool("select");return}
    setSelectedId(null);transformerRef.current?.nodes([]);
  },4);
  if (!mounted) return <div className="flex-1 flex items-center justify-center text-zinc-400">Loading note…</div>;

  const shapeTools: { id: Tool; label: string }[] = [
    { id: "rect", label: "Rectangle" },
    { id: "circle", label: "Circle" },
    { id: "oval", label: "Oval" },
    { id: "triangle", label: "Triangle" },
    { id: "line", label: "Line" },
    { id:"arrow",label:"Arrow →" },
    { id:"doubleArrow",label:"Double arrow ↔" },
    { id:"curve",label:"Curve ∿" },
    ...Object.keys(diagrams).map(label=>({id:label as Diagram,label})),
  ];

  const selectedTable = objects.find((o) => o.id === selectedId && o.type === "table") as Extract<CanvasObject, { type: "table" }> | undefined;
          const paperWidth=Math.max(size.width,...visible.map(o=>o.type==="table" ? o.x+o.colWidths.reduce((a,b)=>a+b,0)+8 : 0));
  const paperHeight=Math.max(size.height, ...frames.map(frame=>frame.y+frame.height+8), ...visible.map(o => "points" in o ?
            o.points.reduce((max, v, i) => i % 2 ? Math.max(max, v + 16) : max, 0)
            : o.y + (o.type==="table" ? o.rowHeights.reduce((a,b)=>a+b,0)+52 : o.type==="text" ? o.fontSize*o.text.split("\n").length+32 : "height" in o ? o.height : "radius" in o ? o.radius : 60)));
  const editCaption=(table:Extract<CanvasObject,{type:"table"}>)=>{
    if(tool==="select")startCellEdit(table.id,-1,0,table.caption||"",table.x,table.y-23);
  };
  const active=objects.find(o=>o.id===(editingCell?.tableId||editingTextId))||pendingText.current;
  const font=editPos.fontSize, scale=Math.min(1,font/16);
  const cell=editingCell&&editingCell.row>=0;
  let width=Math.min(Math.max(64,...editingValue.split("\n").map(line=>(line.length+2)*font*.7)),Math.max(48,paperWidth-editPos.x));
  let height=font*1.2*editingValue.split("\n").length+4;
  let bg="white",color="#111827",bold=false;
  if(active?.type==="table"&&editingCell){
    width=cell?active.colWidths[editingCell.col]:active.colWidths.reduce((a,b)=>a+b,0);
    height=cell?active.rowHeights[editingCell.row]:22;
    bold=editingCell.row<=0;
    if(editingCell.row===0)bg="#f3f4f6";
  }else if(active?.type==="sticky"){
    width=active.width-20;
    bold=stickyField.current==="title";
    height=bold?24:active.height-46;
    bg=active.fill;
  }else if(active?.type==="text"){
    bold=active.fontWeight==="bold"||active.fontStyle==="bold";
    color=active.fill;
    const paper=objects.find(o=>o.id==="canvas-background");
    if(paper&&paper.type==="rect")bg=paper.fill;
  }
  if(currentNoteId&&!authorized)return <div role="status" className="p-6 text-sm">{joinError||"Checking note access…"}</div>;

  return (
    <div data-note-editor className="flex flex-col h-full min-h-0 overflow-clip min-w-0 overscroll-contain [&_input:focus]:outline-blue-500 [&_textarea:not([data-inline-editor]):focus]:outline-blue-500">
      <style>{`@media (pointer:coarse){[class~="group/shell"]:has([data-note-editor]) :is(input,textarea,select):not([data-inline-editor]){font-size:16px!important}}`}</style>
      {dateCell && canEdit && <ExpenseCalendar value={dateCell.value} close={()=>pickDate(null)} choose={day=>{
        const {id,r,c}=dateCell;
        updateTable(id,t=>dateColumn(t)!==c?t:({...t,cells:t.cells.map((row,i)=>i!==r?row:row.map((cell,j)=>j===c?{...cell,text:day}:cell))}));
        pickDate(null);
      }}/>}
      {decision && <div className="fixed inset-0 z-[100] bg-black/45 grid place-items-center p-4" onKeyDown={e=>{if(e.key==="Escape") decision("stay");}}>
        <section role="dialog" aria-modal="true" aria-label="Save new note" className="bg-white dark:bg-zinc-900 rounded-2xl p-5 w-full max-w-sm shadow-xl">
          <h2 className="font-semibold text-lg">Save this note?</h2>
          <p className="text-sm my-3 break-words">{title || "Untitled Note"} is a draft on this device. Discarding removes the draft.</p>
          <div className="flex flex-wrap gap-2 justify-end items-center text-sm">
            <button className="p-2 text-red-600" onClick={()=>decision("discard")}>Discard</button>
            <button className="p-2" onClick={()=>decision("stay")}>Keep editing</button>
            <button autoFocus className="px-4 py-2 rounded-lg bg-indigo-600 text-white" onClick={()=>decision("save")}>Save</button>
          </div>
        </section>
      </div>}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />

      <div className="relative z-10 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1 p-1.5 border-b border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm shrink-0 lg:flex lg:flex-wrap">
        <div role="toolbar" aria-label={tasks?"Checklist actions":free?"Drawing tools":"Note tools"} className="min-w-0 flex gap-1 overflow-x-auto overscroll-x-contain touch-pan-x [&>*]:shrink-0 [&_button]:min-w-10 [&_button]:min-h-10 lg:flex-wrap">
          {[
            { id: "text" as Tool, icon: Type, label: "Text" },
            { id: "heading" as Tool, icon: Heading, label: "Heading" },
            { id: "bullet" as Tool, icon: List, label: "Bullet" },
            { id: "eraser" as Tool, icon: Eraser, label: "Erase ink and lines" },
            { id: "select" as Tool, icon: MousePointer2, label: "Select" },
            { id: "table" as Tool, icon: Table, label: "Table" },
            { id: "sticky" as Tool, icon: StickyNote, label: "Sticky Note" },
            {id:"bucket" as Tool, icon:PaintBucket,label:"Fill color"},
          ].filter(({id})=>!allowed||allowed.includes(id)).map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              disabled={!canEdit && id!=="select"}
              title={label}
              onPointerDown={event=>{if(id==="bullet"&&textEditRef.current)event.preventDefault()}}
              onMouseDown={event=>{if(id==="bullet"&&textEditRef.current)event.preventDefault()}}
              onClick={() => {
                if(id==="bullet"&&textEditRef.current){changeList(textEditRef.current,false);return}

                if(id==="sticky"){
                  const box=containerRef.current;
                  setShowShapes(false);
                  transformerRef.current?.nodes([]);
                  createStickyAt({x:(box?.scrollLeft||0)+Math.max(104,size.width/2),y:(box?.scrollTop||0)+80});
                  return;
                }
                if (id === "table") {
                  setTool(showTableDropdown ? "select" : "table");
                } else setTool(id);
                setSelectedId(null);
                transformerRef.current?.nodes([]);
                setShowShapes(false);
              }}
              className={`p-2 rounded-lg transition ${tool === id ? "bg-blue-600 text-white" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"}`}
            >
              <Icon size={18} />
            </button>
          ))}
          <button aria-label="Undo" title="Undo" disabled={!canEdit || historyIndex<=0} onClick={undo} className="p-2 text-indigo-700 dark:text-indigo-300 disabled:text-zinc-500 dark:disabled:text-zinc-400"><Undo2 size={21} strokeWidth={2.4}/></button>
          <button aria-label="Redo" title="Redo" disabled={!canEdit || historyIndex>=history.length-1} onClick={redo} className="p-2 text-indigo-700 dark:text-indigo-300 disabled:text-zinc-500 dark:disabled:text-zinc-400"><Redo2 size={21} strokeWidth={2.4}/></button>
          {["text","heading","bullet"].includes(tool) && <span className="self-center text-xs">{tool==="bullet"?"Tap a note or text":"Tap canvas to type"}</span>}
          {free&&<>          <div className="relative" >
            <button
              title="Shapes"
              onClick={() => {setTool("select"); setShowShapes(s => !s);}}
              className={`p-2 rounded-lg transition ${Object.hasOwn(diagrams,tool)||["rect","circle","oval","triangle","line","arrow","curve","doubleArrow"].includes(tool) ? "bg-blue-600 text-white" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"}`}
            >
              <Shapes size={18} />
            </button>

          </div>

          <button title="Image" onClick={() => fileInputRef.current?.click()} className="p-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700">
            <ImageIcon size={18} />
          </button>
          <button title="Brush" onClick={() => { setTool("brush"); setSelectedId(null); transformerRef.current?.nodes([]); }} className={`p-2 rounded-lg transition ${tool === "brush" ? "bg-blue-600 text-white" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"}`}>
            <Brush size={18} />
          </button>
          <button title="Pencil" onClick={() => { setTool("pencil"); setSelectedId(null); transformerRef.current?.nodes([]); }} className={`p-2 rounded-lg transition ${tool === "pencil" ? "bg-blue-600 text-white" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"}`}>
            <Pencil size={18} />
          </button></>}
        </div>

        {canEdit && selectedTable && (
          <div className="col-span-2 order-last flex items-center gap-1 overflow-x-auto whitespace-nowrap [&>*]:shrink-0">
            <button className="text-sm px-2" onClick={()=>editCaption(selectedTable)}>Edit title</button>
            <select aria-label="Toggle column total" className="max-w-36 text-xs p-1 bg-transparent" value="" onChange={e=>{
              const col=Number(e.target.value);
              updateTable(selectedTable.id,t=>({...t,cells:t.cells.map((row,i)=>i?row:row.map((c,j)=>j===col?{...c,sum:!c.sum}:c))}));
            }}>
              <option disabled value="">Σ Column totals</option>
              {selectedTable.cells[0]?.map((c,i)=>!c.checkbox && <option key={i} value={i}>{c.sum?"Remove":"Sum"} {c.text||"Column "+(i+1)}</option>)}
            </select>
            <button onClick={() => addRow(selectedTable.id)} className="px-2 py-1 text-xs rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800">+ Row</button>
            <button onClick={() => removeRow(selectedTable.id)} className="px-2 py-1 text-xs rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800">− Row</button>
            <button onClick={() => addCol(selectedTable.id)} className="px-2 py-1 text-xs rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800">+ Col</button>
            <button onClick={() => removeCol(selectedTable.id)} className="px-2 py-1 text-xs rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800">− Col</button>
          </div>
        )}

        {canEdit&&!tasks&&(stroke||fill||ink)&&<div className="col-span-2 row-start-2 flex items-center overflow-x-auto [&>*]:shrink-0 px-2 py-1 gap-2 lg:gap-3">
          {stroke&&          <label className="flex items-center gap-1 text-xs">
            Color
            <input
              type="color"
              value={strokeColor}
              onChange={(e) => {
                const newColor = e.target.value;
                setStrokeColor(newColor);
                if (selectedId) {
                  setObjects((prev) =>
                    prev.map((o) => {
                      if (o.id !== selectedId) return o;
                      if (o.type === "text") return { ...o, fill: newColor };
                      if (o.type === "line" || o.type === "freehand") return { ...o, stroke: newColor };
                      return o;
                      return o;
                    })
                  );
                }
              }}
              className="w-7 h-7 rounded cursor-pointer border"
            />
          </label>}
          {fill&&          <label className="flex items-center gap-1 text-xs">
            Fill
            <input
              type="color"
              value={fillColor}
              onChange={(e) => {
                const newColor = e.target.value;
                setFillColor(newColor);
                if (selectedId) {
                  setObjects((prev) =>
                    prev.map((o) => (o.id === selectedId && "fill" in o ? { ...o, fill: newColor } : o))
                  );
                }
              }}
              className="w-7 h-7 rounded cursor-pointer border"
            />
          </label>}
          {tool==="bucket"&&<><button className="rounded-lg px-3 py-1 text-sm bg-indigo-600 text-white" onClick={()=>paintPaper()}>Fill canvas</button><span className="text-xs">Tap a shape or closed area</span></>}
          {ink&&          <label className="flex items-center gap-1 text-xs">
            Size
            <input type="range" min={1} max={24} value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value))} className="w-14 sm:w-20" />
            <span className="w-5">{strokeWidth}</span>
          </label>}
        </div>}

        <div className="row-start-1 col-start-2 flex items-center gap-1 pl-1 border-l border-zinc-200 dark:border-zinc-700 lg:ml-auto">
          <button title="Save" disabled={!canEdit||savingNow} onClick={()=>quickSave(false)} aria-label="Save note" className="p-2.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300">
            <Save size={18} />
          </button>
          <button title="Save as new" aria-label="Save as new" disabled={savingNow||!!currentNoteId&&!authorized} onClick={()=>quickSave(true)} className="p-2.5 rounded-lg text-indigo-700 bg-indigo-50 dark:bg-indigo-950 dark:text-indigo-200"><SaveAll size={18}/></button>
          <button className="p-2 lg:hidden text-lg" aria-label="More note actions" aria-expanded={moreActions} onClick={()=>setMoreActions(!moreActions)}>•••</button>
        </div>
        <div className={(moreActions?"flex":"hidden")+" col-span-2 order-last overflow-x-auto [&>*]:shrink-0 gap-2 justify-around lg:flex"}>
          <button disabled={!authorized||access!=="owner"} title="Invite" onClick={() => {setLinkGrant(null);setShowInvite(true)}} className="p-2 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-900/30 dark:text-purple-300">
            <Users size={18} /><span className="text-xs lg:hidden">Invite</span>
          </button>

          {!studio&&<><button title="Snapshot" onClick={takeSnapshot} className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300">
            <Camera size={18} /><span className="text-xs lg:hidden">Snapshot</span>
          </button>
          <button disabled={!canEdit} title="Clear" onClick={()=>{if(tasks){if(confirm("Remove all checklist items?"))updateTable(tasks.id,t=>withTasks(t,[]))}else if(confirm("Clear the note canvas?"))clearCanvas()}} className="p-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300">
            <Trash2 size={18} /><span className="text-xs lg:hidden">Clear</span>
          </button></>}
        </div>
        {showShapes&&<div ref={shapesMenuRef} className="absolute z-40 top-full left-2 w-64 max-w-[95vw] max-h-[36dvh] overflow-auto grid grid-cols-6 gap-1 p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xl">
        {shapeTools.map(s=><button key={s.id} aria-label={s.label} title={s.label} className="grid place-items-center h-9 rounded-lg bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 hover:bg-indigo-100" onClick={()=>selectShape(s.id)}>
          <svg aria-hidden viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={shapePaths[s.id]}/></svg>
        </button>)}
        </div>}
      </div>

      {["line","arrow","doubleArrow","curve"].includes(tool)&&<p className="text-xs py-1 text-center">Drag to draw or tap for a standard size</p>}

      {showTableDropdown&&<div className="max-h-[42%] overflow-y-auto [&_input]:text-base [&_textarea]:text-base p-3 border-b bg-white dark:bg-zinc-900 shrink-0">
        <div className="max-w-sm mx-auto">
        <div className="text-xs font-medium mb-2">Table size</div>
              <div className="flex gap-2 mb-2">
                <div className="flex-1">
                  <label className="block text-[10px] text-zinc-500">Rows</label>
                  <input type="number" min={1} max={10} value={tableRows} onChange={(e) => setTableRows(Math.max(1, Math.min(10, Math.floor(Number(e.target.value)) || 1)))} className="w-full px-2 py-1 border rounded text-sm" />
                </div>
                <div className="flex-1">
                  <label className="block text-[10px] text-zinc-500">Columns</label>
                  <input type="number" min={1} max={10} value={tableCols} onChange={(e) => setTableCols(Math.max(1, Math.min(10, Math.floor(Number(e.target.value)) || 1)))} className="w-full px-2 py-1 border rounded text-sm" />
                </div>
              </div>

        <div className="flex justify-end gap-4 text-sm mt-2">
         <button onClick={()=>setTool("select")}>Cancel</button>
         <button className="px-4 py-2 rounded-lg bg-indigo-600 text-white" disabled={!canEdit} onClick={()=>{
          const box=containerRef.current;
          const x=(box?.scrollLeft||0)+Math.max(10,(size.width-tableCols*110)/2);
          const y=(box?.scrollTop||0)+44;
          createTableAt({x,y},tableRows,tableCols);
         }}>Add table</button>

        </div></div>
      </div>}
      <div ref={splitRef} className="flex flex-1 min-h-0 flex-col">
      <div ref={containerRef} className={"flex-1 min-h-0 min-w-0 relative overflow-auto overscroll-contain bg-white p-1 "+(studio?"pt-10 dark:bg-zinc-950":tasks?"dark:bg-zinc-950":"")}>
        {!canEdit && (
          <div className="absolute top-2 left-2 z-10 bg-amber-100 text-amber-800 text-xs px-2 py-1 rounded-full">Read-only</div>
        )}
        <div className="absolute top-2 right-2 z-10 flex items-center gap-2">
          {!currentNoteId && draftState && <span role="status" className="text-xs rounded-lg bg-white text-zinc-700 px-2 py-1 shadow">{draftState}</span>}
          {saveStatus !== "idle" && (
            <div className={`text-xs px-2 py-1 rounded-full border shadow ${saveStatus === "error" ? "bg-red-50 text-red-700" : saveStatus === "saving" ? "bg-zinc-50 text-zinc-500" : "bg-green-50 text-green-700"}`} title={saveError}>
              {saveStatus === "saving" ? "Saving…" : saveStatus === "error" ? "Save failed" : "Saved"}
            </div>
          )}
          {viewers.length > 1 && (
            <div className="flex items-center gap-1 bg-white/90 dark:bg-zinc-900/90 border rounded-full px-2 py-1 text-xs shadow">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              {viewers.length} viewing
            </div>
          )}
        </div>
        {canEdit && !objects.length && (title==="Mermaid"||title==="Flowchart") &&
          <button className="absolute top-16 left-4 z-20 bg-indigo-600 text-white rounded-xl px-4 py-3"
            onClick={()=>setObjects(prev=>prev.length?prev:build(title==="Mermaid"?"Mermaid":"Flowchart",[],false))}>
            Open {title} tools
          </button>}
        {studio?<DiagramEditor key={studio.id} note={studio} editable={canEdit} change={(field,value)=>{
          if(!canEdit)return;
          setObjects(prev=>prev.map(item=>item.id===studio.id&&(item.type==="mermaid"||item.type==="flowchart")?{...item,[field]:value}:item));
        }}/>:tasks?<Checklist table={tasks} editable={canEdit} change={rows=>updateTable(tasks.id,t=>withTasks(t,rows))}/>:<Stage
          ref={stageRef}
          width={paperWidth} height={paperHeight}

          onDragEnd={e => {
            if (!canEdit || tool !== "select" || !e.target.id()) return;
            const id = e.target.id();
            const { x, y } = e.target.position();
            if (!objects.some(o => o.id === id && "points" in o)) {
              setObjects(prev => prev.map(o => o.id === id && "x" in o ? {...o,x,y} : o));
              return;
            }
            e.target.position({ x: 0, y: 0 });
            setObjects(prev => prev.map(o => o.id === id && "points" in o
              ? { ...o, points: o.points.map((v, i) => v + (i % 2 ? y : x)) } : o));
          }}
          onMouseLeave={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDblClick={e=>{const p=getPointer(); if(canEdit && tool==="select" && p && e.target===stageRef.current) createTextAt(p);}}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onTouchStart={handlePointerDown}
          onTouchMove={handlePointerMove}
          onTouchEnd={handlePointerUp}
          onContextMenu={(e) => { e.evt.preventDefault(); }}
          style={{ background: "#ffffff", borderRadius: "0.5rem", boxShadow: "0 1px 3px rgb(0 0 0 / 0.08)", touchAction: !canEdit || tool==="select" ? "pan-x pan-y pinch-zoom" : "none" }}
        >
          <Layer listening={canEdit}>
            {visible.map(o=>o.type==="rect"&&o.id==="canvas-background"?<Rect key={o.id} listening={false} width={paperWidth} height={paperHeight} fill={o.fill}/>:null)}
            {visible.map(o=>o.type==="rect"&&o.spans?<Shape key={o.id} listening={false} fill={o.fill} perfectDrawEnabled={false} sceneFunc={(ctx,shape)=>{
              const runs=o.spans!;
              ctx.beginPath();
              for(let i=0;i<runs.length;i+=3)ctx.rect(runs[i],runs[i+1],runs[i+2],1);
              ctx.fillStrokeShape(shape);
            }}/>:null)}
            {visible.map((obj) => {
              if(obj.type==="mermaid"||obj.type==="flowchart")return null;
              if(obj.type==="rect"&&(obj.spans||obj.id==="canvas-background"))return null;
              const common = { id: obj.id, dragDistance: 6, onTransformEnd: (e:Konva.KonvaEventObject<Event>)=>finishTransform(e.target), draggable: canEdit && tool === "select" && !resizing, onClick: () => handleSelect(obj.id), onTap: () => handleSelect(obj.id), onContextMenu: (e: any) => handleContextMenu(e, obj.id) };
              if(obj.type==="rect"&&obj.diagram&&diagrams[obj.diagram])return <Group key={obj.id} {...common} x={obj.x} y={obj.y}>
                <Path data={diagrams[obj.diagram]} scaleX={obj.width/24} scaleY={obj.height/24} fill={obj.fill} stroke="#1e293b" strokeWidth={1.6} strokeScaleEnabled={false}/>
              </Group>;
              if (obj.type === "rect") return <Rect key={obj.id} {...common} x={obj.x} y={obj.y} width={obj.width} height={obj.height} fill={obj.fill} />;
              if (obj.type === "circle") return <Circle key={obj.id} {...common} x={obj.x} y={obj.y} radius={obj.radius} fill={obj.fill} />;
              if (obj.type === "oval") return <Ellipse key={obj.id} {...common} x={obj.x} y={obj.y} radiusX={obj.radiusX} radiusY={obj.radiusY} fill={obj.fill} />;
              if (obj.type === "triangle") return <RegularPolygon key={obj.id} {...common} x={obj.x} y={obj.y} sides={3} radius={obj.radius} fill={obj.fill} />;
              if(obj.type==="line"&&(obj.variant==="arrow"||obj.variant==="doubleArrow"))return <Arrow key={obj.id} {...common} points={obj.points} stroke={obj.stroke} fill={obj.stroke} strokeWidth={obj.strokeWidth} pointerAtBeginning={obj.variant==="doubleArrow"} hitStrokeWidth={16}/>;
              if (obj.type === "line") return <Line tension={obj.variant==="curve" ? 0.6 : 0} hitStrokeWidth={16} key={obj.id} {...common} points={obj.points} stroke={obj.stroke} strokeWidth={obj.strokeWidth} lineCap="round" />;
              if (obj.type === "freehand") return <Line key={obj.id} {...common} points={obj.points} stroke={obj.stroke} strokeWidth={obj.strokeWidth} tension={obj.tension} lineCap="round" lineJoin="round" />;
              if (obj.type === "text") return <Text key={obj.id} {...common} x={obj.x} y={obj.y} text={obj.text || " "} fontSize={obj.fontSize || 18} fill={obj.fill || "#111827"} fontStyle={obj.fontWeight || obj.fontStyle} onClick={() => tool==="select" && startTextEdit(obj.id, obj.text, obj.x, obj.y, obj.fontSize)} onTap={() => tool==="select" && startTextEdit(obj.id, obj.text, obj.x, obj.y, obj.fontSize)} />;
              if (obj.type === "image") return <CanvasImage key={obj.id} obj={obj} common={common} />;
              if (obj.type === "sticky") {
                return (
                  <Group key={obj.id} id={obj.id} dragDistance={6} onTransformEnd={e=>finishTransform(e.target)} x={obj.x} y={obj.y} draggable={canEdit && tool === "select"} onClick={() => handleSelect(obj.id)} onTap={() => handleSelect(obj.id)} onContextMenu={(e) => handleContextMenu(e, obj.id)}>
                    <Rect width={obj.width} height={obj.height} fill={obj.fill} cornerRadius={8} shadowBlur={4} shadowOpacity={0.15} />
                    <Text
                      height={24} text={obj.title||"Title"} opacity={obj.title?1:0.55}
                      fontSize={16}
                      fontStyle="bold"
                      fill="#111827"
                      x={10}
                      y={10}
                      width={obj.width - 20}
                      onClick={() => tool==="select" && startTextEdit(obj.id, obj.title, obj.x + 10, obj.y + 10, 16)}
                      onTap={() => tool==="select" && startTextEdit(obj.id, obj.title, obj.x + 10, obj.y + 10, 16)}
                    />
                    <Text
                      height={obj.height-46} text={obj.body||"Tap to write…"} opacity={obj.body?1:0.6}
                      fontSize={14}
                      fill="#374151"
                      x={10}
                      y={36}
                      width={obj.width - 20}
                      onClick={() => tool==="select" && startTextEdit(obj.id, obj.body, obj.x + 10, obj.y + 36, 14, "body")}
                      onTap={() => tool==="select" && startTextEdit(obj.id, obj.body, obj.x + 10, obj.y + 36, 14, "body")}
                    />
                  </Group>
                );
              }
              if (obj.type === "table") {
                let xAcc = 0;
                const colXs = obj.colWidths.map((w) => { const x = xAcc; xAcc += w; return x; });
                let yAcc = 0;
                const rowYs = obj.rowHeights.map((h) => { const y = yAcc; yAcc += h; return y; });

                return (
                  <Group key={obj.id} id={obj.id} x={obj.x} y={obj.y} draggable={canEdit && tool === "select" && !resizing} onClick={() => handleSelect(obj.id)} onTap={() => handleSelect(obj.id)} onContextMenu={(e) => handleContextMenu(e, obj.id)}>
                    <Text text={obj.caption||"Table title"} y={-23} height={22} fontSize={15} fontStyle="bold" fill="#334155" width={xAcc} wrap="none" ellipsis onClick={()=>editCaption(obj)} onTap={()=>editCaption(obj)}/>
                    {obj.cells[0]?.some(c=>c.sum) && obj.cells[0].map((cell,ci)=>
                      <Group key={"total"+ci} x={colXs[ci]} y={yAcc} listening={false}>
                        <Rect width={obj.colWidths[ci]} height={36} fill="#eef2ff" stroke="#c7d2fe"/>
                        <Text x={5} y={10} width={obj.colWidths[ci]-10} fontSize={14} fontStyle="bold" fill="#3730a3"
                          text={cell.sum?"Σ "+total(obj.cells,ci):ci===0?"Total":""}/>
                      </Group>)}
                    {obj.cells.map((row, ri) =>
                      row.map((cell, ci) => {
                        const isHeader = ri === 0;
                        const rowHighlighted = highlightedRow === ri && selectedId === obj.id;
                        const colHighlighted = highlightedCol === ci && selectedId === obj.id;
                        return (
                          <Group key={`${ri}-${ci}`}>
                            <Rect
                              // Let touch scroll through cells. The caption remains a drag handle.
                              preventDefault={tool!=="select"}
                              onTouchStart={e=>{if(tool==="select")e.cancelBubble=true}}
                              x={colXs[ci]}
                              y={rowYs[ri]}
                              width={obj.colWidths[ci]}
                              height={obj.rowHeights[ri]}
                              stroke={isHeader ? "#374151" : "#d1d5db"}
                              strokeWidth={isHeader ? 1.5 : 1}
                              fill={rowHighlighted || colHighlighted ? "#dbeafe" : isHeader ? "#f3f4f6" : "white"}
                              onClick={() => activateCell(obj, ri, ci, obj.x + colXs[ci], obj.y + rowYs[ri])}
                            />
                            <Text
                              x={colXs[ci] + 6}
                              y={rowYs[ri] + (isHeader ? 8 : 10)}
                              listening={false} text={ri>0 && obj.cells[0][ci].checkbox ? (cell.text==="✓"?"☑":"☐") : cell.text || (ri>0 && ci===dateColumn(obj) && row.every(v=>!v.text.trim()) ? today : "")}
                              fontSize={14}
                              fontStyle={isHeader ? "bold" : "normal"}
                              fill="#111827"
                              height={obj.rowHeights[ri]-10} ellipsis width={obj.colWidths[ci] - 12}
                            />
                          </Group>
                        );
                      })
                    )}
                    {/* Row selectors (left) and Column selectors (top) */}
                    {canEdit && selectedId === obj.id && tool === "select" && (
                      <>
                        {obj.rowHeights.map((h, ri) => (
                          <Rect
                            key={`row-sel-${ri}`}
                            x={-12}
                            y={rowYs[ri]}
                            width={12}
                            height={h}
                            fill={highlightedRow === ri ? "#3b82f6" : "#e5e7eb"}
                            onClick={(e) => { e.cancelBubble = true; setHighlightedRow(ri); setHighlightedCol(null); }}
                            onContextMenu={(e) => { e.evt.preventDefault(); e.cancelBubble = true; setHighlightedRow(ri); setContextMenu({ x: e.evt.clientX, y: e.evt.clientY, type: "row", index: ri }); setElementMenu(null); }}
                          />
                        ))}
                        {obj.colWidths.map((w, ci) => (
                          <Rect
                            key={`col-sel-${ci}`}
                            x={colXs[ci]}
                            y={-38}
                            width={w}
                            height={12}
                            fill={highlightedCol === ci ? "#3b82f6" : "#e5e7eb"}
                            onClick={(e) => { e.cancelBubble = true; setHighlightedCol(ci); setHighlightedRow(null); }}
                            onContextMenu={(e) => { e.evt.preventDefault(); e.cancelBubble = true; setHighlightedCol(ci); setContextMenu({ x: e.evt.clientX, y: e.evt.clientY, type: "col", index: ci }); setElementMenu(null); }}
                          />
                        ))}
                      </>
                    )}
                    {/* Resize handles */}
                    {canEdit && selectedId === obj.id && tool === "select" && (
                      <>
                        {obj.colWidths.map((w, ci) => {
                          const hx = colXs[ci] + w - 6;
                          return (
                            <Rect
                              key={`col-handle-${ci}`}
                              x={hx}
                              y={0}
                              width={12}
                              height={obj.rowHeights.reduce((a, b) => a + b, 0)}
                              fill="transparent"
                              onMouseDown={beginResize(obj.id,"col",ci,w)}
                              onTouchStart={beginResize(obj.id,"col",ci,w)}
                              style={{ cursor: "col-resize" }}
                            />
                          );
                        })}
                        {obj.rowHeights.map((h, ri) => {
                          const hy = rowYs[ri] + h - 6;
                          return (
                            <Rect
                              key={`row-handle-${ri}`}
                              x={0}
                              y={hy}
                              width={obj.colWidths.reduce((a, b) => a + b, 0)}
                              height={12}
                              fill="transparent"
                              onMouseDown={beginResize(obj.id,"row",ri,h)}
                              onTouchStart={beginResize(obj.id,"row",ri,h)}
                              style={{ cursor: "row-resize" }}
                            />
                          );
                        })}
                      </>
                    )}
                  </Group>
                );
              }
              return null;
            })}
            {frames.map(frame=><LoadingFrame key={"pending-"+frame.id} frame={frame}/>)}
            <Transformer ref={transformerRef} rotateEnabled={false} flipEnabled={false}
              resizeEnabled={canEdit && !selectedTable && tool==="select"}
              enabledAnchors={["top-left","top-right","bottom-left","bottom-right"]} anchorSize={14} boundBoxFunc={(oldBox, newBox) => (newBox.width < 8 || newBox.height < 8 ? oldBox : newBox)} />
          </Layer>
        </Stage>}

        {(editingTextId || editingCell) && (
          <div className="absolute z-20 overflow-hidden rounded-sm outline-2 outline-blue-500" style={{left:editPos.x+4,top:editPos.y+4,width,height,background:bg}}>
            <textarea
              data-inline-editor aria-label="Edit note content" ref={textEditRef}
              value={active?.type==="sticky"?active[stickyField.current]:editingValue}
              onChange={(e) => changeInlineValue(e.target.value)}
              onBeforeInput={e=>{if(["insertLineBreak","insertParagraph"].includes((e.nativeEvent as InputEvent).inputType)&&changeList(e.currentTarget,true))e.preventDefault()}}
              onBlur={() => (editingCell ? finishCellEdit() : finishTextEdit())}
              onKeyDown={(e) => {
                if(e.nativeEvent.isComposing) return;
                if(e.key==="Enter"&&!e.shiftKey&&!e.metaKey&&!e.ctrlKey&&changeList(e.currentTarget,true)){e.preventDefault();return}
                if (e.key === "Enter" && !e.shiftKey && (editingCell || e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (editingCell) finishCellEdit();
                  else finishTextEdit();
                }
                if (e.key === "Escape") {
                  if (editingCell) setEditingCell(null);
                  else {
                    const draft=stickyDraft.current,field=stickyField.current;
                    if(canEdit&&active?.type==="sticky"&&draft&&active[field]===draft.last){
                      setObjects(prev=>prev.map(o=>o.id===editingTextId&&o.type==="sticky"&&o[field]===draft.last?{...o,[field]:draft.original}:o));
                    }
                    setTool("select");pendingText.current=null;setEditingTextId(null);
                  }
                }
              }}
              rows={1} wrap={editingCell||active?.type==="text"?"off":"soft"}
              className="block border-0 outline-none resize-none bg-transparent rounded-none"
              style={{width:width/scale,height:height/scale,transform:"scale("+scale+")",transformOrigin:"top left",
                fontSize:font/scale,fontFamily:"Arial, sans-serif",fontWeight:bold?700:400,lineHeight:1.05,
                padding:cell?(bold?"8px 6px":"10px 6px"):"0",color,caretColor:color}}
            />

          </div>
        )}
      </div>

      {studio&&!currentNoteId&&<button type="button" disabled={savingNow} onClick={()=>quickSave(false,true)}
        className="shrink-0 border-t bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200 text-sm font-semibold text-left px-4 py-3">
        {savingNow?"Saving…":"Save & open chat and calls"}
      </button>}
      {/* Chat panel below canvas in collaborative mode */}
      {currentNoteId && (
        <div className="flex flex-col min-h-0 border-t bg-white dark:bg-zinc-900 shrink-0"
          style={chatOpen?{height:chatPercent+"%"}:{maxHeight:"40%"}}>
          {chatOpen&&<div role="separator" tabIndex={0} aria-label="Resize chat and canvas" aria-orientation="horizontal"
            aria-valuemin={22} aria-valuemax={80} aria-valuenow={chatPercent} aria-valuetext={chatPercent+"% chat"}
            title="Drag to resize · Double-click to reset"
            className="flex h-6 shrink-0 touch-none cursor-row-resize select-none items-center justify-center text-zinc-400 hover:text-indigo-500 focus-visible:text-indigo-500 active:bg-indigo-500/10"
            onPointerDown={e=>{if(e.isPrimary&&e.button===0)e.currentTarget.setPointerCapture(e.pointerId)}}
            onPointerMove={e=>{
              if(!e.isPrimary||!e.currentTarget.hasPointerCapture(e.pointerId))return;
              const bounds=splitRef.current?.getBoundingClientRect();
              if(bounds?.height)resizeChat(100*(bounds.bottom-e.clientY+e.currentTarget.offsetHeight/2)/bounds.height);
            }}
            onDoubleClick={()=>resizeChat(44)}
            onKeyDown={e=>{
              const next:Record<string,number>={ArrowUp:chatPercent+5,ArrowDown:chatPercent-5,Home:22,End:80,Enter:44};
              if(typeof next[e.key]==="number"){e.preventDefault();e.stopPropagation();resizeChat(next[e.key])}
            }}>
            <span className="h-1.5 w-14 rounded-full bg-current"/>
          </div>}
          <div className="flex flex-col min-h-0 grow overflow-auto overscroll-contain [&>section]:shrink-0">
          <button onClick={() => setChatOpen((o) => !o)} className="shrink-0 w-full px-4 py-2 text-left text-sm font-medium flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800">
            <span>{studio?"Chat & calls":"Chat"} {access !== "owner" ? `(${access})` : ""} {viewers.length > 1 ? `· ${viewers.length} online` : ""}</span>
            <span className="text-xs text-zinc-400">{chatOpen ? "Hide" : "Show"}</span>
          </button>
          {sharedId&&<Discussion key={sharedId} note={sharedId} open={chatOpen} messages={messages}/>}
          {chatOpen && (
            <div className="flex flex-col flex-1 min-h-32 px-4 pb-3">
              {chatError && <div role="alert" className="text-sm text-red-600">{chatError}</div>}
              <div ref={chatList} className="flex-1 min-h-12 overflow-y-auto overscroll-contain break-words border rounded-lg p-2 mb-2 text-sm space-y-1 bg-zinc-50 dark:bg-zinc-950">
                {messages.length === 0 && <div className="text-zinc-400 text-center py-4">No messages yet. Say hi!</div>}
                {messages.map((m) => (
                  <div key={m.id} className="flex gap-2">
                    <span className="font-medium text-xs w-24 shrink-0 truncate">{m.senderId && m.senderId === userId ? "You" : m.from}</span>
                    <span className="min-w-0 flex-1 break-all">
                      {m.text}
                      {m.image && <ChatImage src={m.image}/>}
                    </span>
                    <span className="text-xs text-zinc-400">{m.time}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && sendChat()}
                  placeholder="Type a message…"
                  aria-label="Chat message"
                  onFocus={e => e.currentTarget.scrollIntoView({ block: "nearest" })}
                  onKeyDownCapture={e => { if (e.key !== "Enter") e.stopPropagation(); }}
                  className="min-w-0 flex-1 px-3 py-1.5 text-base sm:text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <label className="p-2 rounded-lg border cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800" title="Share image">
                  <ImageIcon size={16} />
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) sendChatImage(f); e.target.value = ""; }} />
                </label>
                <button aria-label="Send message" onClick={sendChat} className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700">
                  <Send size={16} />
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      )}
      </div>

      {contextMenu && selectedId && (
        <div
          className="fixed z-50 bg-white dark:bg-zinc-900 border rounded-lg shadow-lg py-1 min-w-[160px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.type === "row" ? (
            <>
              <button onClick={() => insertRowAt(selectedId, contextMenu.index, true)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Insert row above</button>
              <button onClick={() => insertRowAt(selectedId, contextMenu.index, false)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Insert row below</button>
              <button onClick={() => deleteHighlightedRow(selectedId, contextMenu.index)} className="block w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">Delete row</button>
            </>
          ) : (
            <>
              <button onClick={() => insertColAt(selectedId, contextMenu.index, true)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Insert column left</button>
              <button onClick={() => insertColAt(selectedId, contextMenu.index, false)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Insert column right</button>
              <button onClick={() => deleteHighlightedCol(selectedId, contextMenu.index)} className="block w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">Delete column</button>
            </>
          )}
        </div>
      )}

      {elementMenu && (
        <div
          className="fixed z-50 bg-white dark:bg-zinc-900 border rounded-lg shadow-lg py-1 min-w-[160px]"
          style={{ left: elementMenu.x, top: elementMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {(() => {
            const obj = objects.find((o) => o.id === elementMenu.id);
            const canEdit = obj?.type === "text" || obj?.type === "sticky";
            return (
              <>
                <button onClick={() => bringToFront(elementMenu.id)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Bring to front</button>
                <button onClick={() => sendToBack(elementMenu.id)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Send to back</button>
                {canEdit && (
                  <button onClick={() => editObject(elementMenu.id)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Edit</button>
                )}
                <div className="border-t my-1" />
                <button onClick={() => deleteObject(elementMenu.id)} className="block w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">Delete</button>
              </>
            );
          })()}
        </div>
      )}

      {/* Success toast */}
      {showSuccess && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-lg flex items-center gap-2 animate-in fade-in">
          <span className="text-lg">✓</span>
          <span>Note saved successfully</span>
        </div>
      )}

      {/* Invite modal */}
      {showInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowInvite(false)}>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl p-5 w-full max-w-md max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold mb-1">Share & collaborate</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 mb-4">Choose access, then share the link or invite by email. Collaborators can chat below the canvas and see changes in real time.</p>

            <div className="mb-4">
              <label className="block text-xs font-medium mb-1">Access</label>
              <div className="flex gap-2">
                <button onClick={() => setShareAccess("read")} className={`flex-1 py-2 rounded-lg text-sm border ${shareAccess === "read" ? "bg-indigo-600 text-white border-indigo-600" : ""}`}>Read-only</button>
                <button onClick={() => setShareAccess("write")} className={`flex-1 py-2 rounded-lg text-sm border ${shareAccess === "write" ? "bg-indigo-600 text-white border-indigo-600" : ""}`}>Can edit</button>
              </div>
            </div>

            <div className="mb-4">
              <p className="text-xs mb-2">Anyone signed in with this link can join for 7 days. Edit links also upgrade existing readers. Read-only links keep existing editors unchanged. Email invitations require the matching verified address.</p>
              <label htmlFor="note-share-url" className="block text-xs font-medium mb-1">Shareable link ({shareAccess === "write" ? "can edit" : "read-only"})</label>
              <div className="flex flex-col gap-2">
                <textarea id="note-share-url" readOnly rows={3} spellCheck={false}
                  value={getShareLink() || "Preparing a secure link…"}
                  onFocus={e=>e.currentTarget.select()}
                  className="block w-full resize-none break-all rounded-xl border border-zinc-300 bg-zinc-50 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50 px-3 py-2 text-base leading-5 focus:outline-indigo-500"
                />
                {typeof navigator!=="undefined"&&typeof navigator.share==="function"&&
                  <button type="button" onClick={shareOutside} disabled={!getShareLink()} className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white py-3 text-sm font-semibold disabled:opacity-50"><Share2 size={17}/>Share via…</button>}
                <button onClick={copyShareLink} disabled={!getShareLink()} className="disabled:opacity-50 px-3 py-3 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">
                  {shareCopied ? "Copied!" : "Copy link"}
                </button>
              </div>
            </div>

            <div className="border-t pt-4">
              {authorized&&access==="owner"&&!isDemo&&<section className="mb-4 border-b pb-4">
                <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">People with access</h3>
                <button type="button" disabled={!!changing} onClick={()=>reloadMembers(n=>n+1)} className="p-2 text-xs underline">Refresh</button></div>
                {members.map(p=><div key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0 break-all">{p.name?"@"+p.name:"Unknown member"}<span className="block text-xs opacity-70">{p.access==="write"?"Can edit":"Read-only"}</span></span>
                  {p.name&&p.access==="read"&&<button type="button" disabled={!!changing} onClick={()=>allowEditing(p.id)} className="shrink-0 rounded-lg border px-3 py-2 text-sm font-medium">{changing===p.id?"Saving…":"Allow editing"}</button>}
                  <button type="button" disabled={!!changing||sending} className="shrink-0 p-2 text-red-600 dark:text-red-400" onClick={()=>revokeMember(p.id)}>Revoke</button>
                </div>)}
                {memberMessage&&<p className="text-xs" role="status">{memberMessage}</p>}
              </section>}
              <label className="block text-xs font-medium mb-1">Invite by email</label>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="friend@example.com"
                  className="flex-1 px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
                <button onClick={handleInvite} disabled={sending} className="px-3 py-2 rounded-lg bg-purple-600 text-white text-sm font-medium hover:bg-purple-700">
                  Send email
                </button>
              </div>
              <button className="py-2 text-xs text-red-500" onClick={disableLinks}>Disable all outstanding links</button>
              {!getShareLink()&&inviteStatus&&<button className="ml-3 text-sm" onClick={()=>renew(v=>v+1)}>Retry</button>}
              {inviteStatus && <p role="status" className="text-xs mt-2">{inviteStatus}</p>}
              <p className="text-xs text-zinc-400 mt-2">{isDemo?"Demo invitation only. No email will be sent.":"Sends the invite email automatically."}</p>
            </div>

            <button onClick={() => { setShowInvite(false); setInviteStatus(""); }} className="w-full mt-4 py-2 text-sm text-zinc-500 hover:underline">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
