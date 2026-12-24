"use client";
import {useState,type FormEvent} from "react";
import {Eye,EyeOff,Sun,StickyNote,ArrowRight,LoaderCircle,MailCheck} from "lucide-react";
import {supabase} from "@/lib/supabase";
import {products,type Product} from "@/lib/products";
import {checkHandle,UsernameHint,normalize} from "./Friends";

type Mode="login"|"register"|"forgot"|"verify"|"reset";
const field="block w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-base font-normal text-zinc-950 outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white";
const link="text-sm font-semibold text-[var(--accent)] hover:underline disabled:opacity-60";
const invalid="Check your email or username and password, then try again.";
const limited="Too many attempts. Wait a few minutes and try again.";
function Password({confirm=false,fresh=false}){
 const [shown,toggle]=useState(false);
 const id=confirm?"confirm":"password";
 const label=confirm?"Confirm password":fresh?"New password":"Password";
 return <div>
   <label htmlFor={id}>{label}</label>
   <div className="relative mt-1.5">
    <input className={field+" pr-14"} type={shown?"text":"password"} id={id} name={id} required
     minLength={fresh?8:undefined} autoComplete={fresh?"new-password":"current-password"} autoCapitalize="none" spellCheck={false}/>
    <button type="button" aria-label={(shown?"Hide ":"Show ")+label.toLowerCase()} aria-pressed={shown}
     className="absolute right-0 inset-y-0 grid w-12 place-items-center rounded-xl text-zinc-500 dark:text-zinc-300" onClick={()=>toggle(!shown)}>
     {shown?<EyeOff size={20}/>:<Eye size={20}/>}
    </button>
   </div>
   {fresh&&!confirm&&<p className="mt-1.5 text-xs font-normal text-zinc-500 dark:text-zinc-400">Use at least 8 characters. A longer passphrase works well.</p>}
 </div>
}

export default function Account({product,recovering,finish}:{product:Product;recovering:boolean;finish:()=>void}){
 const [page,go]=useState<Mode>("login");
 const mode=recovering?"reset":page;
 const [handle,setHandle]=useState("");
 const [address,email]=useState("");
 const [login,setLogin]=useState("");
 const [error,fail]=useState("");
 const [notice,tell]=useState("");
 const [busy,wait]=useState(false);
 const day=product==="myday", Logo=day?Sun:StickyNote;
 const registering=mode==="register", signing=mode==="login";
 const title={login:"Welcome back",register:"Create your account",forgot:"Forgot your password?",verify:"Check your inbox",reset:"Choose a new password"}[mode];
 const action={login:"Sign in",register:"Create account",forgot:"Send reset link",verify:"Resend confirmation",reset:"Save new password"}[mode];
 function change(next:Mode){go(next);fail("");tell("")}
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();
   if(busy)return;
   const form=new FormData(e.currentTarget);
   const value=(key:string)=>String(form.get(key)??"");
   const password=value("password"),identifier=value("login").trim().toLowerCase();
   const target=value("email").trim().toLowerCase()||address.trim().toLowerCase();
   const redirect=location.origin+location.pathname;
   fail("");tell("");wait(true);
   try{
     if(registering||recovering){
       if(!password.trim()||password.length<8)return fail("Choose a password with at least 8 characters.");
       if(password!==value("confirm"))return fail("The passwords don’t match. Check both fields.");
     }
     if(recovering){
       const {error}=await supabase.auth.updateUser({password});
       if(error)throw error;
       finish();return;
     }
     if(mode==="forgot"){
       const {error}=await supabase.auth.resetPasswordForEmail(target,{redirectTo:redirect});
       if(error)throw error;
       tell("If there’s an account for that email, check your inbox for a reset link.");return;
     }
     if(mode==="verify"){
       const {error}=await supabase.auth.resend({type:"signup",email:target,options:{emailRedirectTo:redirect}});
       if(error)throw error;
       tell("If verification is still needed, check your inbox and spam folder for a new link.");return;
     }
     if(registering){
       const full_name=value("name").trim(),username=normalize(value("handle"));
       if(!full_name)return fail("Enter your name.");
       const issue=await checkHandle(username);
       if(issue)return fail(issue);
       const {data,error}=await supabase.auth.signUp({email:target,password,options:{emailRedirectTo:redirect,data:{full_name,username}}});
       if(error && error.code!=="user_already_exists" && error.code!=="email_exists")throw error;
       if(error || (!data.session && data.user?.identities?.length===0)){
         email(target);
         setLogin(target);
         change("login");
         tell("If you already verified this email in NoteStuff or My Day, no new link will arrive. Sign in with your original password or choose Forgot password.");
         return;
       }
       if(!data.session){email(target);setLogin(target);change("verify")}
       return;
     }
     if(!identifier)return fail("Enter your username or email.");
     if(identifier.includes("@")&&!identifier.startsWith("@")){
       const {error}=await supabase.auth.signInWithPassword({email:identifier,password});
       if(error?.code==="email_not_confirmed"){email(identifier);change("verify");return}
       if(error)throw error;
     }else{
       const {data,error}=await supabase.functions.invoke("username-login",{body:{username:identifier.replace(/^@/,""),password}});
       if(error){
         const status=error.context?.status;
         return fail(status===429?limited:status===401||status===400?invalid:"Username sign-in is unavailable. Try your email instead.");
       }
       const result=await supabase.auth.setSession({access_token:data.access_token,refresh_token:data.refresh_token});
       if(result.error)throw result.error;
     }
   }catch(err){
     const reason=err as {status?:number;message?:string;code?:string};
     fail(reason.status===429?limited:!reason.status||reason.status>=500?"Couldn’t reach the sign-in service. Please try again.":signing?invalid:reason.message||"Please try again.");
   }finally{wait(false)}
 }
 return <main className={"min-h-dvh w-full overflow-y-auto grid place-items-center px-4 py-7 text-zinc-950 dark:text-zinc-50 "+(day?"[--accent:#c2410c] dark:[--accent:#fdba74] bg-orange-50 dark:bg-stone-950":"[--accent:#4f46e5] dark:[--accent:#a5b4fc] bg-indigo-50 dark:bg-zinc-950")}
  style={{backgroundImage:"radial-gradient(ellipse at top, color-mix(in srgb,var(--accent) 14%,transparent), transparent 65%)",height:"100dvh"}}>
  <section className="my-auto w-full max-w-[430px] rounded-[28px] border border-black/5 bg-white p-6 shadow-xl shadow-black/5 sm:p-8 dark:border-white/10 dark:bg-zinc-900">
   <div className="mb-6 flex items-center gap-3 text-lg font-bold tracking-tight"><span className={"grid size-11 place-items-center rounded-2xl text-white shadow-sm "+(day?"bg-orange-700":"bg-indigo-600")}><Logo size={24}/></span>{products[product].name}</div>
   {mode==="verify"&&<MailCheck className="mb-3 text-[var(--accent)]" size={32}/>}
   <h1 className="text-[26px] font-bold tracking-tight leading-tight">{title}</h1>
   <p className="mt-2 mb-5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 break-words">{signing?products[product].description:registering?"One account for NoteStuff and My Day.":mode==="forgot"?"Enter your account email to get a reset link.":mode==="verify"?"If verification is needed, check your inbox and spam folder for a link at "+address+". If you already have an account, sign in or reset your password.":"Choose a password you haven’t used before."}</p>
   <form key={mode} onSubmit={submit} aria-busy={busy}>
    <fieldset disabled={busy} className="space-y-4 text-sm font-medium min-w-0">
     {registering&&<>
      <label className="block">Full name<input className={field+" mt-1.5"} required name="name" autoComplete="name" maxLength={100}/></label>
      <div><label>Username<input className={field+" mt-1.5"} name="handle" autoComplete="username" autoCapitalize="none" spellCheck={false} autoCorrect="off" required maxLength={30} value={handle} onChange={e=>setHandle(e.target.value)}/></label><UsernameHint value={handle}/></div>
     </>}
     {(registering||mode==="forgot")&&<label className="block">Email<input className={field+" mt-1.5"} name="email" type="email" autoComplete="email" autoCapitalize="none" required value={address} onChange={e=>email(e.target.value)}/></label>}
     {signing&&<label className="block">Username or email<input className={field+" mt-1.5"} name="login" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={login} onChange={e=>setLogin(e.target.value)}/></label>}
     {(signing||registering||recovering)&&<Password fresh={!signing}/>}
     {(registering||recovering)&&<Password confirm fresh/>}
     {signing&&<div className="text-right"><button type="button" className={link} onClick={()=>{if(login.includes("@"))email(login);change("forgot")}}>Forgot password?</button></div>}
     {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
     {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
     <button type="submit" className={"flex w-full min-h-12 items-center justify-center gap-2 rounded-xl text-base font-semibold text-white disabled:opacity-60 "+(day?"bg-orange-700 hover:bg-orange-800":"bg-indigo-600 hover:bg-indigo-700")} disabled={busy}>{busy?"Please wait…":action}{busy?<LoaderCircle className="animate-spin" size={18}/>:<ArrowRight size={18}/>}</button>
    </fieldset>
   </form>
   {!recovering&&<div className="mt-6 border-t border-zinc-200 pt-5 text-center text-sm dark:border-zinc-700">{signing?"New here? ":registering?"Already have an account? ":""}<button type="button" disabled={busy} className={link} onClick={()=>change(signing?"register":"login")}>{signing?"Create account":registering?"Sign in":"Back to sign in"}</button></div>}
  </section>
 </main>
}
