// Public login endpoint. Supabase Auth verifies the password. Never return lookup results.
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"apikey, authorization, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const reply=(status:number,data:unknown={})=>Response.json(data,{status,headers});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return reply(405);
 try{
  const {username,password}=await req.json();
  if(typeof username!=="string"||!/^[a-z0-9_.-]{1,64}$/i.test(username)||typeof password!=="string"||!password||password.length>4096)return reply(400);
  const url=Deno.env.get("SUPABASE_URL")!, key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const lookup=await fetch(url+"/rest/v1/rpc/ns_login_target",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify({handle:username,client_key:username.toLowerCase()})});
  if(!lookup.ok)return reply(503);
  const email=await lookup.json();
  if(email==="limited")return reply(429);
  if(!email)return reply(401);
  const auth=await fetch(url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:Deno.env.get("SUPABASE_ANON_KEY")!,"Content-Type":"application/json"},body:JSON.stringify({email,password})});
  if(!auth.ok)return reply(auth.status===429?429:auth.status>=500?503:401);
  const {access_token,refresh_token}=await auth.json();
  return reply(200,{access_token,refresh_token});
 }catch{return reply(503)}
});