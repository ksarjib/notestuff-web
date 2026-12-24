"use client";
import {useEffect,useRef} from "react";
import type {DiagramNote} from "../lib/templates";

type Field="source"|"notes";

export default function DiagramEditor({note,editable,change}:{
 note:DiagramNote;editable:boolean;change:(field:Field,value:string)=>void;
}){
 const frame=useRef<HTMLIFrameElement>(null);
 const sent=useRef("");
 const latest=useRef({note,editable,change});
 function update(){
   const {note,editable}=latest.current;
   sent.current=JSON.stringify([note.id,note.source,note.notes,editable]);
   frame.current?.contentWindow?.postMessage({kind:"note",id:note.id,source:note.source,notes:note.notes,editable},"*");
 }
 useEffect(()=>{
   latest.current={note,editable,change};
   if(sent.current!==JSON.stringify([note.id,note.source,note.notes,editable]))update();
 },[note,editable,change]);
 useEffect(()=>{
   function receive(event:MessageEvent){
     if(!frame.current?.contentWindow||event.source!==frame.current.contentWindow)return;
     const data=event.data;
     if(data?.kind==="ready"){update();return}
     const {note,editable,change}=latest.current;
     if(!editable||data?.kind!=="edit"||data.id!==note.id)return;
     const {field,value}=data;
     if((field==="source"||field==="notes")&&typeof value==="string"&&value.length<=(field==="notes"?12000:20000)){
       const next={...note,[field]:value};
       sent.current=JSON.stringify([note.id,next.source,next.notes,editable]);
       change(field,value);
     }
   }
   window.addEventListener("message",receive);
   return ()=>window.removeEventListener("message",receive);
 },[]);
 return <iframe title="Diagram studio" ref={frame} sandbox="allow-scripts" onLoad={update} src="/diagrams/index.html" className="block h-full min-h-[350px] w-full border-0"/>;
}
