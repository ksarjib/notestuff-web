import {test} from "node:test";
import assert from "node:assert/strict";
import {week,matches} from "../lib/postSearch.ts";
const match=(period,date,query="")=>matches({period,date:"2026-12-31",query},date,["Evening by the Lake","Sam"]);
test("week crosses years",()=>assert.deepEqual(week("2027-01-03"),["2026-12-28","2027-01-03"]));
test("case insensitive search and date together",()=>{
 assert.ok(match("week","2027-01-01"," LAKE "));
 assert.ok(!match("week","2027-01-04","lake"));
 assert.ok(!match("week","2027-01-01","road"));
});
test("single date",()=>{assert.ok(match("day","2026-12-31"));assert.ok(!match("day","2026-12-30"))});
test("calendar month",()=>{assert.ok(match("month","2026-12-01"));assert.ok(!match("month","2025-12-31"))});
test("year and author",()=>{assert.ok(match("year","2026-01-01","sam"));assert.ok(!match("year","2027-01-01"))});
test("all dates",()=>assert.ok(match("all","2022-01-01","lake")));
