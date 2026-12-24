import {test} from "node:test";
import assert from "node:assert/strict";
import {build,basic,total} from "../lib/templates.ts";
test("blank notes stay empty",()=>assert.deepEqual(build("Blank",[],false),[]));
test("separate tables and editable headers",()=>{
 const [a,b]=build("Tables",[basic(0),basic(1)],true);
 assert.notEqual(a.id,b.id);
 assert.equal(a.y,b.y);
 assert.ok(b.x>=a.x+a.colWidths.reduce((x,y)=>x+y));
 a.cells[0][1].text="123";
 a.cells[1][1].text="$1,234.50";
 a.cells[2][1].text="-50";
 a.cells[3][1].text="pending";
 assert.equal(total(a.cells,1),"1,184.5");
 assert.equal(total(b.cells,1),"0");
});
test("stacked tables leave space for totals",()=>{
 const [a,b]=build("Tables",[basic(0),basic(1)],false);
 assert.equal(a.x,b.x);
 assert.ok(b.y>a.y+a.rowHeights.reduce((x,y)=>x+y)+36);
});
test("checklist survives JSON round trip",()=>{
 const [a]=build("Checklist",[],false);
 a.cells[1][0].text="✓";
 const copy=JSON.parse(JSON.stringify(a));
 assert.ok(copy.cells[0][0].checkbox);
 assert.equal(copy.cells[1][0].text,"✓");
 assert.equal(copy.cells[2][0].text,"");
});
test("weekly planner includes all seven days",()=>assert.equal(build("Weekly planner",[],false)[0].cells[7][0].text,"Sunday"));
test("meeting sections are editable sticky notes",()=>assert.deepEqual(build("Meeting notes",[],false).map(o=>o.title),["Agenda","Decisions","Action items"]));
test("expenses sum amounts only",()=>assert.deepEqual(build("Expense tracker",[],false)[0].cells[0].map(c=>c.sum),[false,false,true]));
