import {test} from "node:test";
import assert from "node:assert/strict";
import {category,autoTag,userTags} from "../lib/noteKinds.ts";
import {build,basic} from "../lib/templates.ts";
for (const kind of ["Blank","Checklist","Tables","Expense tracker","Meeting notes","Weekly planner"]){
 test(kind+" remains categorized after renaming",()=>{
  const tag=autoTag(build(kind,[basic(0)],false));
  const note={title:"New name",tags:[tag,"Travel"]};
  assert.equal(category(note),kind==="Blank"?"Freeform":kind);
  assert.deepEqual(userTags(note),["Travel"]);
 });
}
test("legacy notes use structure before title",()=>{
 assert.equal(category({first:"table",check:"true",title:"Groceries"}),"Checklist");
 assert.equal(category({first:"text",title:"Table"}),"Freeform");
 assert.equal(category({title:"Draft - Table"}),"Tables");
});
