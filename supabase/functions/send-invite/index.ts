import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Content-Type":"application/json"};
const reply=(status:number,body:object)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply(405,{error:"POST required"});
 const key=Deno.env.get("RESEND_API_KEY");
 if(!key)return reply(503,{error:"Email delivery unavailable"});
 try{
  const auth=req.headers.get("Authorization")||"";
  const client=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{
   global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}
  });
  const {nid,secret}=await req.json();
  const valid=(s:unknown)=>typeof s==="string"&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
  if(!valid(nid)||!valid(secret))return reply(400,{error:"A new invitation is required"});
  const {data,error}=await client.rpc("ns_dispatch_invite",{nid,secret});
  if(error||!data)return reply(403,{error:"Invitation unavailable"});
  const url=new URL("/notes",Deno.env.get("NOTESTUFF_SITE_URL")||"https://notestuff-preview.vercel.app");
  url.searchParams.set("note",nid);
  url.hash="invite="+secret;
  const title=String(data.title||"Untitled note").replace(/[\r\n]/g," ").slice(0,120);
  const result=await fetch("https://api.resend.com/emails",{
    method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify({from:Deno.env.get("FROM_EMAIL")||"NoteStuff <onboarding@resend.dev>",to:[data.recipient],
     subject:"NoteStuff invitation · "+title,
     text:"You are invited to "+(data.permission==="write"?"edit":"view")+" a note in NoteStuff. Sign in with this verified email address within 7 days. Existing permissions stay the same.\n\n"+url.href})
  });
  return result.ok?reply(200,{ok:true}):reply(502,{error:"Email delivery failed"});
 }catch{return reply(400,{error:"Unable to send invitation"})}
});
