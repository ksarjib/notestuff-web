import {test} from "node:test";
import assert from "node:assert/strict";
import {buildThread,encode} from "../lib/thread.ts";
const row=(id,text,user_id="alice")=>({id,text,user_id});
const base=row("1","Old comment");
const reply=(id,parent)=>row(id,encode({body:"Reply",author:"Alex",parent}));
const react=(id,reaction,user)=>row(id,encode({target:"1",reaction}),user);
test("legacy comments support nested replies",()=>assert.equal(buildThread([base,reply("2","1"),reply("3","2")]).roots[0].children[0].children[0].id,"3"));
test("missing parent stays readable",()=>assert.equal(buildThread([reply("1","missing")]).roots.length,1));
test("reactions replace and toggle independently",()=>{
 const {nodes,roots}=buildThread([base,react("2","🔥"),react("3","👏"),react("4","❤️","bob"),react("5","","bob")]);
 assert.equal(nodes.size,1);assert.deepEqual([...roots[0].reactions],[["alice","👏"]]);
});
test("text resembling malformed metadata survives",()=>assert.equal(buildThread([row("1","NS:thread:1:{")]).roots[0].body,"NS:thread:1:{"));
