import {useEffect,useState} from "react";
import {supabase,isDemo} from "./supabase";

const legacy="https://hdqhmagigfmsufjnqkye.supabase.co/storage/v1/object/public/notestuff/";
export function mediaRef(src:string){
 if(typeof src!=="string")return "";
 if(!src.startsWith(legacy))return src;
 try{return "ns-legacy:"+decodeURIComponent(src.slice(legacy.length).split(/[?#]/)[0])}
 catch{return ""}
}
export async function uploadMedia(file:File,user:string,note:string|null|undefined,kind:"canvas"|"chat"){
 if(!file.type.startsWith("image/"))throw Error("Choose an image");
 if(isDemo)return new Promise<string>((resolve,reject)=>{
   const reader=new FileReader();
   reader.onerror=reader.onabort=()=>reject(Error("Read failed"));
   reader.onload=()=>resolve(String(reader.result));
   reader.readAsDataURL(file);
 });
 if(!user||(!note&&kind==="chat"))throw Error("Missing access");
 const path=[user,...(note?[kind,note]:["draft"]),crypto.randomUUID()].join("/");
 const {error}=await supabase.storage.from("note-media").upload(path,file,{contentType:file.type,cacheControl:"0",upsert:false});
 if(error)throw error;
 return "ns-file:"+path;
}
export function useMedia(src:string){
 const ref=mediaRef(src);
 const [result,set]=useState<{ref:string;url:string}>();
 const bucket=ref.startsWith("ns-file:")?"note-media":ref.startsWith("ns-legacy:")?"notestuff":"";
 useEffect(()=>{
   if(!bucket||isDemo)return;
   let live=true,url="";
   const path=ref.slice(ref.indexOf(":")+1);
   if(path.split("/").some(s=>!s||s==="."||s===".."))return;
   set(undefined);
   void supabase.storage.from(bucket).download(path).then(({data,error})=>{
     if(!live)return;
     if(!error&&data)url=URL.createObjectURL(data);
     set({ref,url});
   }).catch(()=>{if(live)set({ref,url:""})});
   return ()=>{live=false;if(url)URL.revokeObjectURL(url)};
 },[bucket,ref]);
 if(!bucket)return ref;
 return result?.ref===ref?result.url:undefined;
}
