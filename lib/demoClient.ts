import {me,seed,type Row} from "./demoSeed";
export function demoClient(){
 const {db,user}=seed();
 const uuid=()=>crypto.randomUUID();
 const member=(id:string)=>db.ns_handles.find(h=>h.id===id);
 const friends=(id:string)=>id===me||db.ns_friends.some(f=>f.accepted&&[f.sender,f.recipient].includes(id));
 const channels=new Set<any>();
 const files=new Map<string,string>();
 const ok=(data:any)=>({data:structuredClone(data),error:null});
 const fail=(message:string)=>({error:{message},data:null});
 const now=()=>new Date().toISOString();
 function remove(table:string,test:(r:Row)=>boolean){
   const gone=db[table].filter(test);
   db[table]=db[table].filter(r=>!gone.includes(r));
   if(table==="social_posts")for(const key of ["social_likes","social_comments","ns_mood_alerts"])remove(key,r=>gone.some(g=>g.id===r.post_id));
   if(table==="my_day_posts"){
     remove("social_posts",r=>gone.some(g=>g.id===r.source_id));
     remove("ns_mood_history",r=>gone.some(g=>g.id===r.day_id));
   }
   if(table==="notes")remove("note_messages",r=>gone.some(g=>g.id===r.note_id));
 }
 function from(table:string){
   const filters:((r:Row)=>boolean)[]=[];
   const orders:[string,number][]=[];
   let first=0,end=Infinity,fields="",action="read",payload:Row={},single=false;
   const at=(row:Row,key:string)=>key.split("->>").reduce((v,k)=>v?.[k],row as any);
   function execute(){
     const list=db[table];if(!list)return fail("Unavailable in this demo");
     let rows=list.filter(r=>filters.every(test=>test(r)));
     if(table==="social_posts")rows=rows.filter(r=>friends(r.user_id));
     if(table==="ns_mood_alerts")rows=rows.filter(r=>friends(r.sender));
     if(action==="insert"){
       rows=(Array.isArray(payload)?payload:[payload]).map(v=>({id:uuid(),created_at:now(),updated_at:now(),...(table==="ns_friends"?{accepted:false}:{}),...structuredClone(v)}));
       list.push(...rows);
     }
     if(action==="delete")remove(table,r=>rows.includes(r));
     if(action==="insert"||action==="update"){
       for(const r of rows){
         const before=action==="insert"?null:r.mood;
         if(action==="update")Object.assign(r,structuredClone(payload));
         if(table==="my_day_posts"&&r.mood!==before)db.ns_mood_history.push({id:uuid(),day_id:r.id,owner_id:me,day_date:r.date,mood:r.mood,changed_at:now()});
       }
     }
     if(action!=="read"&&rows.length)for(const c of channels)for(const [t,f] of c.listeners)if(t===table)queueMicrotask(()=>f({new:rows[0]}));
     for(const [key,dir] of orders.reverse())rows.sort((a,b)=>a[key]===b[key]?0:a[key]<b[key]?-dir:dir);
     const count=rows.length;
     rows=rows.slice(first,end).map(r=>{
       if(table==="ns_friends")return {...r,from_user:member(r.sender),to_user:member(r.recipient)};
       if(table==="ns_mood_alerts")return {...r,member:member(r.sender)};
       if(table==="social_posts"&&fields.includes("day:content"))return {...r,...r.content,day:r.content.date,design:r.content.template};
       return r;
     });
     if(single&&!rows.length&&action==="update")return fail("This item changed. Reopen it and try again.");
     return {...ok(single?rows[0]||null:rows),count};
   }
   const q={
     select(s="*"){fields=s;return q},
     update(v:Row){action="update";payload=v;return q},
     insert(v:Row){action="insert";payload=v;return q},
     delete(){action="delete";return q},
     eq(k:string,v:any){filters.push(r=>at(r,k)===v);return q},
     neq(k:string,v:any){filters.push(r=>at(r,k)!==v);return q},
     is(k:string,v:any){filters.push(r=>at(r,k)==v);return q},
     in(k:string,v:any[]){filters.push(r=>v.includes(at(r,k)));return q},
     gte(k:string,v:any){filters.push(r=>at(r,k)>=v);return q},
     like(k:string,v:string){filters.push(r=>r[k].startsWith(v.slice(0,-1).replaceAll("\\","")));return q},
     or(){return q}, // All seeded friendship edges involve the visitor.
     order(k:string,o?:Row){orders.push([k,o?.ascending===false?-1:1]);return q},
     limit(n:number){end=n;return q},
     range(a:number,b:number){first=a;end=b+1;return q},
     single(){single=true;return q},maybeSingle(){single=true;return q},
     then(resolve:any,reject:any){return Promise.resolve().then(execute).then(resolve,reject)}
   };
   return q;
 }
 const session={user};
 const accepted=new Set<string>();
 return {from,
   auth:{
     getSession:async()=>ok({session}),getUser:async()=>ok({user}),refreshSession:async()=>ok({session}),
     onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
     signOut:async()=>{location.assign("/demo");return ok(null)},
     updateUser:async({data,email}:Row)=>{
       if(data)Object.assign(user.user_metadata,data);
       if(email){accepted.clear();Object.assign(user,{new_email:email})}
       return ok({user});
     },
     verifyOtp:async({email,token}:Row)=>{
       if(token!=="123456")return fail("Use 123456 for this demo.");
       accepted.add(email);
       if(accepted.size===2)Object.assign(user,{email:(user as Row).new_email,new_email:""});
       return ok({user});
     }
   },
   rpc:async(name:string,args:Row)=>{
     if(name==="ns_available")return ok(!db.ns_handles.some(r=>r.username===args.handle));
     if(name==="ns_archive_day"){remove("my_day_posts",r=>r.id===args.day_key);return ok(null)}
     if(name==="ns_audio"&&args.action==="peek")return ok(null);
     return fail("This action is unavailable in the public demo.");
   },
   storage:{from:()=>({upload:async(k:string,file:File)=>{files.set(k,URL.createObjectURL(file));return ok({path:k})},getPublicUrl:(k:string)=>ok({publicUrl:files.get(k)})})},
   functions:{invoke:async()=>fail("Demo mode — no email sent")},
   channel(name:string){
     const listeners:any[]=[];
     let presence=()=>{};
     const c={listeners,on(type:string,opts:Row,fn:any){if(type==="postgres_changes")listeners.push([opts.table,fn]);if(type==="presence")presence=fn;return c},
       subscribe(cb?:any){channels.add(c);queueMicrotask(()=>cb?.("SUBSCRIBED"));return c},
       track:async()=>presence(),send:async()=>"ok",
       presenceState:()=>({maya:[{name:"Maya Chen"}],...(name.endsWith("trail-map")?{theo:[{name:"Theo Brooks"}],eli:[{name:"Eli Rivera"}]}:{})})};
     return c;
   },removeChannel:async(c:any)=>channels.delete(c)
 };
}
