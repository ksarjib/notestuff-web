import test from "node:test";
import assert from "node:assert/strict";
import {archiveDay,historyOf,currentMedia,tracks,moods,emptyDay,pack,unpack} from "../lib/day.ts";
test("two distinct tracks per mood",()=>{
 for(const mood of moods)assert.equal(tracks.filter(t=>t.mood===mood).length,2);
 assert.equal(new Set(tracks.map(t=>t.name)).size,16);
});
test("legacy postcard retains the original photo",()=>assert.deepEqual(unpack("https://example.org/old.jpg").photos,["https://example.org/old.jpg"]));
test("eight ordered photos, moved stickers and first song survive reload",()=>{
 const d={photos:Array.from({length:8},(_,i)=>"data:image/jpeg;base64,"+i),song:0,stickers:[{icon:"🎸",x:78,y:35}],weather:"Rain",place:"Irving",signature:"S"};
 assert.deepEqual(unpack(pack(d)),d);
});
test("optional details stay empty",()=>assert.deepEqual(unpack(pack(emptyDay())),emptyDay()));
test("malformed metadata does not break rendering",()=>assert.deepEqual(unpack("day:1:{"),emptyDay()));
test("removing music preserves photo order",()=>{
 const a={...emptyDay(),photos:["https://a.test/2","https://a.test/1"],song:3};
 assert.deepEqual(unpack(pack({...a,song:null})).photos,a.photos);
});

const day=(note,photos)=>({note,template:"stamp",mood:"happy",updated_at:"2026-12-16T13:00Z",image_url:pack({...emptyDay(),photos,colors:{stamp:"#12aaff"}})});
test("versions restore removed photos without publishing private history",()=>{
 const old=day("private",["https://old","https://same"]);
 const latest=day("new",["https://same","https://new"]);
 const raw=archiveDay(old,latest);
 assert.equal(raw.split("https://same").length,2);
 const visible=currentMedia(raw);
 assert.ok(!visible.includes("private")&&!visible.includes("https://old"));
 assert.deepEqual(unpack(visible).colors,{stamp:"#12aaff"});
 const [first]=historyOf(raw);
 assert.deepEqual(unpack(first.image_url).photos,["https://old","https://same"]);
 const restored=archiveDay({...latest,image_url:raw},first);
 assert.deepEqual(historyOf(restored).map(v=>v.note),["new","private"]);
 assert.deepEqual(unpack(restored).photos,["https://old","https://same"]);
});
test("unchanged saves avoid duplicate versions",()=>{
 const value=day("today",[]);
 assert.equal(archiveDay(value,value),value.image_url);
 assert.deepEqual(historyOf(archiveDay(null,value)),[]);
});
test("legacy photo can be restored",()=>{
 const v=day("legacy",[]);
 const raw=archiveDay({...v,image_url:"https://old"},day("new",[]));
 assert.deepEqual(unpack(historyOf(raw)[0].image_url).photos,["https://old"]);
});

import {publicMedia,hasPublicContent} from "../lib/day.ts";
import {localDay} from "../lib/postSearch.ts";
test("Chicago evening stays on the same day until local midnight",()=>{
 const before=process.env.TZ;
 try{
  process.env.TZ="America/Chicago";
  for(const stamp of ["2026-12-16T21:53Z","2026-12-17T00:36Z"])assert.equal(localDay(new Date(stamp)),"2026-12-16");
  assert.equal(localDay(new Date("2026-12-17T06:00Z")),"2026-12-17");
 }finally{if(before===undefined)delete process.env.TZ;else process.env.TZ=before}
});
test("private attachments survive history but never enter shared updates",()=>{
 const privateDay={...emptyDay(),noteIds:["private-id"]};
 assert.equal(hasPublicContent(" ",pack(privateDay)),false);
 const updates=[{time:"18:36",text:"Evening"}];
 const raw=archiveDay({note:"earlier",image_url:pack(privateDay)},{note:"",image_url:pack({...privateDay,updates})});
 assert.deepEqual(unpack(historyOf(raw)[0].image_url).noteIds,privateDay.noteIds);
 assert.equal(hasPublicContent("",raw),true);
 assert.deepEqual(unpack(publicMedia(raw)).updates,updates);
 assert.doesNotMatch(publicMedia(raw),/private-id|earlier/);
});
