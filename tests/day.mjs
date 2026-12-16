import test from "node:test";
import assert from "node:assert/strict";
import {tracks,moods,emptyDay,pack,unpack} from "../lib/day.ts";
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
