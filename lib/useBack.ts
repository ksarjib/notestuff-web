import {useEffect,useRef} from "react";

const layers=new Map<symbol,{priority:number;close:()=>void}>();
export function useBack(active:boolean,close:()=>void,priority=1){
 const latest=useRef(close);
 latest.current=close;
 useEffect(()=>{
  if(!active)return;
  const key=Symbol();
  layers.set(key,{priority,close:()=>latest.current()});
  return ()=>{layers.delete(key)};
 },[active,priority]);
}
export function dismissLayer(){
 const top=Array.from(layers.values()).sort((a,b)=>a.priority-b.priority).pop();
 if(!top)return false;
 top.close();return true;
}
export function useBrowserBack(enabled:boolean,back:()=>void){
 const action=useRef(back);
 action.current=back;
 useEffect(()=>{
  if(!enabled)return;
  function guard(){
   history.pushState({...history.state,noteStuffGuard:true},"",location.href);
  }
  if(!history.state?.noteStuffGuard)guard();
  function pop(){
   guard();
   action.current();
  }
  window.addEventListener("popstate",pop);
  return ()=>window.removeEventListener("popstate",pop);
 },[enabled]);
}
