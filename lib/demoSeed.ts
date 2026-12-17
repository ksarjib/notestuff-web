import {build, type Kind} from "./templates";
import {archiveDay,pack,publicMedia,emptyDay} from "./day";
import {localDay} from "./postSearch";
import {encode} from "./thread";
export type Row=Record<string,any>;
export const me="demo-maya";
export function seed(){
 const now=new Date();
 const ago=(min:number)=>new Date(+now-min*60000).toISOString();
 const day=(i:number)=>{const d=new Date(now); d.setDate(d.getDate()-i);return localDay(d)};
 const img=(id:string)=>"https://images.unsplash.com/photo-"+id+"?auto=format&fit=crop&w=840&q=82";
 const photos=[
 "1470770841072-f978cf4d019e","1509042239860-f550ce710b93","1470071459604-3b5ec3a7fe05","1513364776144-60967b0f800f","1519681393784-d120267933ba","1498837167922-ddd27525d352","1511818966892-d7d671e672a2","1476514525535-07fb3b4ae5f1","1497366754035-f200968a6e72","1490750967868-88aa4486c946","1500530855697-b586d89ba3ee","1500534623283-312aade485b7","1516979187457-637abb4f9353","1464822759023-fed622ff2c3b","1517248135467-4c7edcad34c4","1473448912268-2022ce9509d8","1495474472287-4d71bcdd2085","1488646953014-85cb44e25828","1518837695005-2083093ee35b","1469474968028-56623f02e42e"
 ].map(img);
 const people=[
 ["Maya Chen","maya","Product designer. Weekend hikes, tiny cafés and a camera full of clouds."],
 ["Theo Brooks","theob","Trail maps & train rides. Building Fieldnotes with Maya."],
 ["Noor Ali","noor.draws","Illustrator and collector of old postcards."],
 ["June Park","junep","Always saving room for dessert."],
 ["Eli Rivera","eli.codes","Backend engineer. Ask me about offline maps."],
 ["Ana Silva","anasilva","Pottery on Thursdays, plants every day."],
 ["Sam Reed","samreads","Book club organizer and part-time barista."],
 ["Kai Morgan","kai.photo","Film, street photography and climbing."],
 ["Lina Rossi","linar","I make travel guides for people who walk everywhere."],
 ["Alex Patel","alexruns","Slow miles before breakfast."],
 ["Marisol Vega","marisol","Community garden volunteer."]
 ];
 const person=(i:number)=>i?"demo-"+i:me;
 const handles=people.map(([name,username,bio],i)=>{
   const canvas=document.createElement("canvas");canvas.width=canvas.height=112;
   const ctx=canvas.getContext("2d")!;
   ctx.fillStyle=["#ffe3ab","#a4dbfa","#cfc9ff","#ffcccc","#a3ead9"][i%5];ctx.fillRect(0,0,112,112);
   ctx.font="74px sans-serif";ctx.textAlign="center";ctx.fillText(["👩🏻","🧔🏽","👩🏽‍🎨","👩🏻‍🍳","👨🏽‍💻","👩🏾‍🦱","👨🏻‍🦰","🧑🏽","👩🏼","👨🏾","👩🏽"][i],56,89);
   return {id:person(i),username,name,bio,avatar:canvas.toDataURL("image/jpeg",.9)}
 });
 const db:Record<string,Row[]>={ns_handles:handles,ns_friends:handles.slice(1,9).map((h,i)=>({sender:i%2?me:h.id,recipient:i%2?h.id:me,accepted:i<6})),notes:[],note_messages:[],note_invites:[],note_collaborators:[],my_day_posts:[],social_posts:[],social_comments:[],social_likes:[],ns_mood_history:[],ns_mood_alerts:[]};
 const user={id:me,email:"maya@example.com",user_metadata:{full_name:"Maya Chen",username:"maya",noteLibrary:{folders:{one:"Fieldnotes",two:"Travel"},locations:{colors:"two",launch:"one",meeting1:"two",week0:"one"}}}};
 const note=(id:string,title:string,kind:string,tag:string,canvas_data:Row[],chat:string[])=>{
   const mins=db.notes.length*109+9;
   db.notes.push({id,title,user_id:me,canvas_data,tags:["notestuff:type:"+kind,tag],created_at:ago(mins+4200),updated_at:ago(mins)});
   chat.forEach((text,i)=>{const j=[1,0,4,0,1,4,0][i%7];db.note_messages.push({id:id+"-m"+i,note_id:id,user_id:person(j),author_name:people[j][0],text,created_at:ago(mins+(chat.length-i)*5)})});
 };
 const text=(x:number,y:number,value:string,fontSize=15,fill="#233452")=>({id:crypto.randomUUID(),type:"text",x,y,text:value,fontSize,fill,fontWeight:"bold"});
 const shape=(x:number,y:number,width:number,height:number,fill:string,diagram?:string)=>({id:crypto.randomUUID(),type:"rect",x,y,width,height,fill,diagram});
 const arrow=(...points:number[])=>({id:crypto.randomUUID(),type:"line",variant:"arrow",points,stroke:"#64748b",strokeWidth:2});
 const sticky=(title:string,body:string,x:number,y:number,fill:string,width=300,height=115)=>({id:crypto.randomUUID(),type:"sticky",x,y,width,height,title,body,fill});
 note("trail-map","Fieldnotes · Offline architecture","Freeform","Fieldnotes",[
 text(16,18,"Offline trail maps",23),text(16,51,"FIELDNOTES   /   SYSTEM DESIGN",12,"#6366f1"),
 shape(21,87,108,80,"#c7d2fe","Mobile"),shape(183,87,108,80,"#bae6fd","Cloud"),arrow(112,127,184,127),text(35,172,"Trail app"),text(205,172,"Map API"),
 arrow(237,199,237,232),shape(186,235,102,74,"#a7f3d0","Database"),text(198,318,"Tile store"),
 arrow(74,198,74,232),shape(24,235,102,74,"#fde68a","Database"),text(28,318,"Local cache"),arrow(180,270,130,270),
 sticky("Decision · offline first","Save the last three routes on device.\nSync trail changes on Wi-Fi.\nKeep GPS available in airplane mode.",14,362,"#fef3c7")
 ],["Can we keep the trail open when cell service drops?","Yes. Let’s cache the last three routes.","Map tiles are the expensive part. I can compress them before download.","Agreed. Only auto-sync on Wi-Fi.","I’ll test airplane mode on Saturday’s hike.","I will ship the tile endpoint by Thursday.","Perfect. I’ll add the offline badge and the retry state."]);
 note("colors","Cabin weekend · Visual direction","Freeform","Travel",[text(16,20,"Alpine mornings",24),...["#254c46","#8caba0","#efd6ae","#cd6847","#422e35"].map((c,i)=>shape(16+i*60,72,54,58,c)),sticky("What to capture","• Mist rising off the lake\n• The first cup on the porch\n• Orange light on pine needles",16,158,"#e2f2e8"),sticky("Type & texture","Warm paper, forest green ink.\nLeave a wide border for handwritten\ncoordinates.",16,289,"#fff1cf")],["I like the rust accent.","Let’s use it for the trail markers.","I’ll bring the film camera."]);
 function list(id:string,title:string,items:string[],done:number,chat:string[]){
   const t:any=build("Checklist",[],false)[0];t.cells=[t.cells[0],...items.map((v,i)=>[{text:i<done?"✓":""},{text:v}])];t.rows=t.cells.length;t.rowHeights=t.cells.map(()=>38);
   note(id,title,"Checklist",id==="pack"?"Travel":"Fieldnotes",[t],chat);
 }
 list("pack","Two nights at the lake",["Reserve the cabin","Download the trail map","Charge headlamps","Pack coffee and filters","Rain shells & wool socks","Pick up June at the station","Leave a key with Sam","Check the trail closure board"],4,["I have a spare headlamp.","Bring it please, June needs one.","I’ll pack the filters."]);
 list("launch","Beta launch · Final checks",["Set up feedback inbox","Review map credits","Invite 12 hikers","Test low battery mode","Check screen reader labels","Publish release notes","Send the weekend survey"],3,["The invite list is ready.","I’ll review accessibility tonight.","We agreed to launch Friday."]);
 function grid(id:string,title:string,kind:Kind,headers:string[],rows:string[][],chat:string[]){
  const t:any=build(kind,[{name:title,headers,rows:rows.length,sums:[]}],false)[0];
  t.cells=[t.cells[0],...rows.map(row=>row.map(text=>({text})))];t.rows=t.cells.length;t.rowHeights=t.cells.map(()=>42);
  note(id,title,kind,kind==="Expense tracker"?"Budget":"Planning",[t],chat);
 }
 grid("expenses","Cabin trip · Split three ways","Expense tracker",[],[["Fri","Cabin","315"],["Fri","Groceries","68.40"],["Sat","Kayaks","72"],["Sat","Parking","12"],["Sun","Brunch","54.60"],["Sun","Gas","39"]],["I paid for the kayaks.","Thanks. Total is $561.","That’s $187 each. I’ll settle up tonight."]);
 grid("gear","Photography budget","Expense tracker",[],[["Apr 3","Film","24"],["Apr 7","Lab scans","38"],["Apr 9","Lens rental","45"],["Apr 12","Prints","19.50"]],["Can we print two sets?","Yes, there’s room in the budget."]);
 grid("routes","Trail shortlist","Tables",["Trail","Miles","Grade"],[["Pine Loop","3.2","Easy"],["Ridge","6.4","Steep"],["Cove","4.8","Moderate"],["Meadow","2.1","Easy"]],["Which one has lake access?","Cove. Let’s start there at eight."]);
 grid("people","Beta interviews","Tables",["Name","Focus","Status"],[["Tess","GPS","Done"],["Ravi","Routes","Booked"],["Kim","Search","Booked"],["Jo","Offline","Pending"]],["Kim can do noon.","I’ll send the guide."]);
 const week=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
 for(const [i,plans] of [["Kickoff & milestones","Sketch map icons","Review with Eli","Offline QA","Invite beta group","Trail test","Sort feedback"],["Meal prep","Lunch with Noor","Photo walk","Pottery class","Pack bags","Cabin check-in","Cove trail"]].entries())grid("week"+i,i?"A week away from screens":"Fieldnotes · Sprint 04","Weekly planner",[],week.map((d,j)=>[d,plans[j]]),["Can we keep Friday light?","Yes, I moved the review up to Wednesday."]);
 for(const [i,bodies] of [["• Review first hike feedback\n• Compare saved trail designs\n• Assign launch owners","• Keep offline maps free\n• Add distance to search results\n• Start with twelve testers","• Maya — update flow by Tuesday\n• Eli — ship tile endpoint\n• Theo — plan Saturday test"],["• Final route and weather\n• Food and driving schedule","• Take the early train\n• Use the south entrance","• Theo — reserve kayaks\n• Maya — download route"]].entries())note("meeting"+i,i?"Weekend planning call":"Fieldnotes · Design review","Meeting notes",i?"Travel":"Fieldnotes",build("Meeting notes",[],false).map((v,j)=>({...v,body:bodies[j]})),["I added the agenda.","Let’s start with the route.","The offline test is ready.","Agreed. We’ll review results on Monday."]);

 const journal=[
 ["happy","stamp","First morning at the cabin. We took our coffee down to the water and watched the whole lake turn gold.","Lakeside cabin","☀️  58°F","✨"],
 ["neutral","vintage","Missed the early train by two minutes. Found a window seat at a tiny café and finished the last chapter instead.","Union Station","Light rain","☕"],
 ["happy","mint","The fog finally lifted halfway up the ridge. We stopped talking for a minute just to look.","Pine Loop","Mist","🌿"],
 ["happy","paper","Mixed six shades of green before I found the one I wanted. Keeping the messy page too.","Studio 4","Cloudy","🎨"],
 ["sad","dark","Missing home tonight. Dad sent a voice note from the garden and I played it twice.","Home","Clear sky","🌙"],
 ["happy","clay","June showed me how to make her lemon dressing. The secret is a ridiculous amount of zest.","June’s kitchen","Sunny","🍋"],
 ["neutral","metal","Walked back through the arts district. I love the way the afternoon light cuts across these walls.","Arts District","Clear","📐"],
 ["happy","cool","Booked the little cabin we kept talking about. Two nights, no laptops.","On the train","Breezy","🚞"],
 ["angry","snow","Lost an hour chasing a sync bug. Eli spotted the missing timestamp in five minutes. Going for a walk.","Fieldnotes HQ","Cloudy","⚡"],
 ["happy","love","Sam left flowers at my door after a long week. I found an old milk bottle for them.","Home","Sunny","🌷"],
 ["neutral","film","Took the long way back. One roll of film and no idea how many shots will turn out.","North trail","Windy","📷"],
 ["happy","pop","Five miles without stopping! Celebrated with the biggest stack of pancakes.","Riverside","Sunny","🏅"],
 ["neutral","neon","Stayed up sketching ideas for the route picker. Tomorrow I’ll ask which version makes sense.","Desk","Late night","💡"],
 ["happy","stamp","We reached the lookout just before the clouds rolled in. Worth the alarm.","Summit trail","Cold","🏔️"]
 ];
 const posts=[
 ["Theo","Tried the offline map on the ridge this morning. Even with no signal, the little blue dot followed every bend.","Ridge trail","happy","mint",2,"Did the route stay visible by the creek?","The whole way. Even under the bridge."],
 ["Noor","Finally printed the first batch of postcards. The ink came out a little uneven and I think I like it better that way.","Print studio","happy","vintage",3,"Save me the green one!","Already in an envelope for you."],
 ["June","Dinner for six turned into dinner for nine. We ran out of chairs before we ran out of pasta.","At home","happy","love",5,"Please share that lemon dressing recipe.","I'll bring a jar on Sunday."],
 ["Eli","That moment when the last test turns green and the office is already empty.","Studio","neutral","dark",8,"Go home, Eli 😄","Already on the train!"],
 ["Ana","I counted seven new buds on the balcony today. My tiny garden is making a comeback.","Balcony","happy","mint",9,"How do you keep them alive in the wind?","I moved the pots behind the bench."],
 ["Sam","A new notebook and a quiet corner for book club notes. This month we’re trying short stories.","Corner café","neutral","paper",12,"Can we meet a little earlier?","Yes, four works for me."],
 ["Theo","Two switchbacks left when the sun came out. I almost turned around at the first one.","North pass","happy","film",13,"That light is unreal.","It lasted maybe a minute."],
 ["Noor","Spent lunch looking up instead of down at my phone. I want to draw this roofline.","Downtown","neutral","metal",6,"A blue wash would look lovely here.","That’s exactly what I was thinking."],
 ["June","Found a place where we can fit everyone around one table for once.","Old Town","happy","clay",14,"Do they take bookings?","Yes, I got us Saturday at seven."],
 ["Eli","Needed some space after a rough week. Left the headphones at home.","Forest park","sad","stamp",15,"Here if you want to talk.","Thanks. A walk together sounds nice."],
 ["Ana","My first attempt at pouring a heart. Let’s call it a tulip.","Market","happy","pop",16,"That absolutely counts!","I’ll try again tomorrow."],
 ["Sam","Planning a train trip with a paper map. I forgot how good it feels to see the whole route.","Home","happy","cool",17,"Leave a day for the coast.","Good call. I added a stop."]
 ] as const;
 function share(id:string,i:number,mins:number,content:Row,q:string,a:string,source?:string){
  const created_at=ago(mins),user_id=person(i);
  db.social_posts.push({id,user_id,source_id:source||"source-"+id,created_at,type:"myday",title:"My Day",content:{...content,author:people[i][0],autoSync:true}});
  const other=i?0:1;
  const comment=(key:string,who:number,body:string,parent?:string)=>db.social_comments.push({post_id:id,user_id:person(who),created_at:ago(mins-(parent?8:3)),id:key,text:encode({body,author:people[who][0],parent})});
  comment(id+"q",other,q);comment(id+"a",i,a,id+"q");
  db.social_comments.push({id:id+"r",post_id:id,user_id:person(3),created_at:ago(mins-9),text:encode({target:id+"a",reaction:"❤️"})});
  for(let j=0;j<7;j++)if(j!==i&&(j+i+mins)%3!==0)db.social_likes.push({post_id:id,user_id:person(j)});
 }
 journal.forEach(([mood,template,note,place,weather,icon],i)=>{
  const date=day(i),id="day-"+i,updated_at=ago(1440*i+45);
  const extras={...emptyDay(),signature:"Maya",place,weather,photos:i===0?[photos[0],photos[1]]:[photos[i]],song:i%16,stickers:[{icon,x:84,y:22}],noteIds:i===0?["pack","trail-map"]:i===3?["colors"]:[],updates:i===0?[{time:"A little later",text:"Theo’s map worked in airplane mode! We’re trying the cove loop next."}]:[]};
  const image_url=archiveDay({mood:"neutral",template:"paper",note:note.split(".")[0]+".",updated_at:ago(i*1440+95),image_url:pack({...extras,photos:extras.photos.slice(0,1),updates:[],stickers:[],song:null})},{note,mood,template,image_url:pack(extras),updated_at});
  const shared=[0,3,7].includes(i);
  db.my_day_posts.push({id,user_id:me,date,mood,template,note,updated_at,image_url,shared_to_social:shared});
  (mood==="neutral"?["happy",mood]:["neutral",mood]).forEach((m,k)=>db.ns_mood_history.push({id:id+k,owner_id:me,day_id:id,day_date:date,changed_at:k?updated_at:ago(i*1440+95),mood:m}));
  if(shared)share("mine"+i,0,i*1440+45,{date,mood,template,note,day:publicMedia(image_url)},["The water was like glass!","That green is perfect for the trail badges.","I’ll bring the coffee."][[0,3,7].indexOf(i)],["Let’s take the kayaks out before lunch.","I'll send you the swatches.","And I’ve got the filters!"][[0,3,7].indexOf(i)],id);
 });
 posts.forEach(([signature,note,place,mood,template,index,q,a],j)=>{
   const i=j%6+1,mins=[17,63,129,314,421,840,1530,1660,2940,4400,6000,7350][j],date=localDay(new Date(ago(mins)));
   const raw=pack({...emptyDay(),signature,place,photos:[photos[index]],song:(j+2)%16,stickers:j%2?[]:[{icon:["🌲","🍋","🌷"][j%3],x:88,y:45}]});
   share("friend"+j,i,mins,{note,date,mood,template,day:raw},q,a);
   if(j<6)db.ns_mood_alerts.push({id:"alert"+j,sender:person(i),recipient:me,post_id:"friend"+j,day_date:date,changed_at:ago(mins),mood,seen:j>1});
 });
 const sheet=document.createElement("canvas");sheet.width=768;sheet.height=355;
 const ctx=sheet.getContext("2d")!;ctx.fillStyle="#f3f2ed";ctx.fillRect(0,0,768,355);ctx.fillStyle="#24352b";ctx.font="bold 32px Georgia";ctx.fillText("Fieldnotes   /   Trail palette",36,59);
 ["#203f39","#6b8a74","#b9c8a9","#f2ce98","#bc5942"].forEach((hex,i)=>{ctx.fillStyle=hex;ctx.fillRect(36+i*142,96,128,176);ctx.fillStyle="#25362d";ctx.font="18px monospace";ctx.fillText(hex,42+i*142,306)});
 db.social_posts.push({id:"palette",type:"canvas",user_id:person(2),created_at:ago(98),title:"Trail markers · Color study",content:{author:people[2][0]},image_url:sheet.toDataURL()});
 return {db,user};
}
