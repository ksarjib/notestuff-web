"use client";
import {useEffect,useRef,useState} from "react";
import {Camera,X,Mail,LockKeyhole} from "lucide-react";
import {supabase,isDemo} from "@/lib/supabase";

const field="mt-1.5 block w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-transparent text-base font-normal p-3 focus:outline-indigo-500";
const action="rounded-xl px-4 py-3 text-sm font-semibold bg-indigo-600 text-white disabled:opacity-50";
const link="text-sm font-semibold text-indigo-600 dark:text-indigo-300 py-2";
export function Avatar({src,name,size="size-10"}:{src?:string|null;name:string;size?:string}){
 return <span className={size+" shrink-0 grid place-items-center rounded-full overflow-hidden bg-indigo-100 text-indigo-800 font-semibold"}>
  {src?.startsWith("data:image/jpeg;base64,")?<img src={src} className="size-full object-cover" alt=""/>:name.trim().slice(0,1).toUpperCase()||"?"}
 </span>
}
async function thumbnail(file:File){
 if(file.size>12*1024*1024||!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type))throw Error("Choose a photo under 12 MB.");
 const url=URL.createObjectURL(file);
 try{
   const image=new Image();image.src=url;await image.decode();
   const side=Math.min(image.naturalWidth,image.naturalHeight);
   const canvas=document.createElement("canvas");canvas.width=canvas.height=240;
   const ctx=canvas.getContext("2d")!;
   ctx.fillStyle="#fff";ctx.fillRect(0,0,240,240);
   ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,240,240);
   const jpg=canvas.toDataURL("image/jpeg",.82);
   return jpg.length<=90000?jpg:canvas.toDataURL("image/jpeg",.55);
 }finally{URL.revokeObjectURL(url)}
}

function Email({email,pending,refresh}:{email:string;pending:string;refresh:()=>Promise<void>}){
 const [edit,open]=useState(!!pending);
 const [next,setNext]=useState(pending);
 const [to,sent]=useState(pending);
 const [inbox,select]=useState(email);
 const [code,enter]=useState("");
 const [busy,work]=useState(false);
 const [message,say]=useState("");
 const [numeric,showCode]=useState(false);
 async function request(){
   const target=next.trim().toLowerCase();
   if(target===email.toLowerCase()){say("Enter a different address.");return}
   work(true);say("");
   try{
     const {error}=await supabase.auth.updateUser({email:target},{emailRedirectTo:window.location.origin+window.location.pathname});
     if(error){say(error.message);return}
     select(email);sent(target);enter("");say(isDemo?"Demo only. Use 123456 for both addresses. No email was sent.":"Check both inboxes for verification instructions.");
   }finally{work(false)}
 }
 async function verify(){
   work(true);say("");
   try{
     const {error}=await supabase.auth.verifyOtp({type:"email_change",email:inbox,token:code.trim()});
     if(error){say(error.message);return}
     enter("");select(inbox===email?to:email);
     say(isDemo?"Use 123456 for the second address.":"Code accepted. Confirm the other address if still pending.");
     await refresh();
   }finally{work(false)}
 }
 return <section className="border-t border-zinc-200 dark:border-zinc-800 mt-6 pt-4 text-sm">
   <div className="flex items-center gap-3"><Mail size={18}/><div className="min-w-0 flex-1">
    <h3 className="font-semibold">Email</h3><p className="break-all">{email}</p></div>
    <button className={link} onClick={()=>open(!edit)}>{edit?"Close":"Change"}</button></div>
   <p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400"><LockKeyhole size={13}/>Only visible to you</p>
   {edit&&<fieldset disabled={busy} className="min-w-0 mt-4 space-y-3">
    {!to?<form onSubmit={e=>{e.preventDefault();void request()}}>
      <label>New email<input className={field} autoComplete="email" type="email" required value={next} onChange={e=>setNext(e.target.value)}/></label>
      <p className="my-3">Confirm both addresses to change your sign-in email. Your username stays the same.</p>
      <button className={action}>Send verification</button>
    </form>:<>
      <p className="break-words">Pending change to <strong className="break-all">{to}</strong>. Follow the one-time link in each email, then check the status here.</p>
      <div className="flex gap-4 flex-wrap"><button className={action} onClick={()=>void refresh()}>Check status</button>
      <button className={link} onClick={()=>void request()}>Resend</button>
      <button className={link} onClick={()=>{sent("");say("");enter("")}}>Edit address</button></div>
      <button className={link} onClick={()=>showCode(!numeric)}>Received a code?</button>
      {numeric&&<form onSubmit={e=>{e.preventDefault();void verify()}}>
       <label>{isDemo?"Demo code for ":"Code sent to "}<select className={field} value={inbox} onChange={e=>{select(e.target.value);enter("")}}><option>{email}</option><option>{to}</option></select></label>
       <input className={field+" mb-2 tracking-widest"} aria-label="Verification code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{8}" maxLength={8} placeholder="8 digits" value={code} onChange={e=>enter(e.target.value.replace(/\D/g,""))}/>
       <button className={action}>Verify code</button>
      </form>}
    </>}
    <p role="status">{busy?"Please wait…":message}</p>
   </fieldset>}
 </section>
}

export default function Profile({id,initial,close,saved}:{id:string;initial:string;close:()=>void;saved:(name:string,avatar:string|null)=>void}){
 const [name,rename]=useState(initial),[bio,write]=useState(""),[username,setUsername]=useState("");
 const [email,setEmail]=useState(""),[pending,setPending]=useState("");
 const [avatar,setAvatar]=useState<string|null>(null);
 const [busy,work]=useState(false),[message,say]=useState(""),[status,notice]=useState("");
 const file=useRef<HTMLInputElement>(null);
 const modal=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
   const dialog=modal.current!;dialog.showModal();
   let active=true;
   void Promise.all([supabase.auth.getUser(),supabase.from("ns_handles").select("username,bio,avatar").eq("id",id).single()]).then(([session,row])=>{
     if(!active)return;
     const user=session.data.user;
     if(!user||user.id!==id||!row.data){say("Unable to load your profile. Close and reopen to retry.");return}
     setEmail(user.email||"");setPending(user.new_email||"");setUsername(row.data.username);
     setAvatar(row.data.avatar);write(row.data.bio);
   });
   return ()=>{active=false;dialog.close()};
 },[id]);
 async function refresh(){
   const {data}=await supabase.auth.getUser();
   if(data.user?.id!==id){notice("Could not check your account.");return}
   if(data.user.email&&data.user.email!==email){
     setEmail(data.user.email);setPending("");notice("Email verified and updated.");
     await supabase.auth.refreshSession();
   }else notice("Verification is still pending. Check both inboxes.");
 }
 async function save(){
   if(!name.trim()||busy)return;
   work(true);say("");
   try{
     if(name.trim()!==initial){
       const auth=await supabase.auth.updateUser({data:{full_name:name.trim()}});
       if(auth.error){say(auth.error.message);return}
     }
     const result=await supabase.from("ns_handles").update({bio:bio.trim(),avatar}).eq("id",id).select("id").single();
     if(result.error){say("Could not save bio and avatar. Try again.");return}
     saved(name.trim(),avatar);
   }catch{say("Could not save your profile. Check your connection and try again.")
   }finally{work(false)}
 }
 return <dialog ref={modal} onCancel={e=>{e.preventDefault();close()}} aria-label="My profile" className="m-auto w-full max-w-md max-h-[94dvh] overflow-auto bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 rounded-3xl backdrop:bg-black/50">
  <header className="sticky top-0 z-10 flex justify-between items-center bg-white dark:bg-zinc-900 px-5 py-2 border-b border-zinc-200 dark:border-zinc-800"><h2 className="font-semibold text-lg">My profile</h2><button onClick={close} className="p-3" aria-label="Close profile"><X size={20}/></button></header>
  <div className="px-5 pt-5 pb-8">
    {!username?<p role="status">{message||"Loading profile…"}</p>:<>
    <form onSubmit={e=>{e.preventDefault();void save()}}><fieldset disabled={busy} className="min-w-0 space-y-4">
     <div className="flex gap-4 items-center">
      <button type="button" className="relative text-3xl" aria-label="Change avatar" onClick={()=>file.current?.click()}><Avatar size="size-20" name={name} src={avatar}/><span className="absolute bottom-0 right-0 bg-indigo-600 text-white p-1.5 rounded-full"><Camera size={15}/></span></button>
      <input ref={file} hidden type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={async e=>{
       const item=e.target.files?.[0];e.target.value="";if(!item)return;
       work(true);say("");try{setAvatar(await thumbnail(item))}catch{say("Choose a supported photo under 12 MB, such as JPEG or PNG.")}finally{work(false)}
      }}/>
      <div className="min-w-0"><div className="font-semibold break-all">@{username}</div>
      <button type="button" className={link} onClick={()=>file.current?.click()}>Change photo</button>
      {avatar&&<button type="button" className="ml-3 text-sm text-red-500" onClick={()=>{setAvatar(null);say("")}}>Remove</button>}</div>
     </div>
     <label className="block text-sm font-medium">Display name<input required maxLength={60} className={field} value={name} onChange={e=>{rename(e.target.value);say("")}}/></label>
     <label className="block text-sm font-medium">Bio <span className="float-right text-xs tabular-nums">{bio.length}/160</span><textarea rows={3} maxLength={160} className={field+" resize-none"} placeholder="A little about you…" value={bio} onChange={e=>{write(e.target.value);say("")}}/></label>
     <p className="text-xs text-zinc-500 dark:text-zinc-400">Other members can see your photo and bio.</p>
     <button className={action+" w-full"} disabled={busy||!name.trim()}>{busy?"Working…":"Save profile"}</button>
    </fieldset></form>
    <p role="alert" className="text-sm mt-2 text-red-600 dark:text-red-300">{message}</p>
    <Email key={email} email={email} pending={pending} refresh={refresh}/>
    <p role="status" className="text-sm mt-2">{status}</p>
    </>}
  </div>
 </dialog>
}