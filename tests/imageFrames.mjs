import test from "node:test";
import assert from "node:assert/strict";
import {readFrame,missingFrames} from "../lib/imageFrames.ts";
const box={id:"photo",x:80,y:140,width:220,height:160};
test("previews retain geometry without bytes",()=>assert.deepEqual(readFrame({...box,src:"private"}),box));
test("invalid size or position ignored",()=>{
 for(const sample of [null,{}, {...box,width:0},{...box,y:NaN},{...box,height:99999}]) assert.equal(readFrame(sample),null);
});
test("an arriving image replaces only its own placeholder",()=>{
 const other={...box,id:"other"};
 assert.deepEqual(missingFrames([box,other],[]),[box,other]);
 assert.deepEqual(missingFrames([box,other],[{id:box.id}]),[other]);
});