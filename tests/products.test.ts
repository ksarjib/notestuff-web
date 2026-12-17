import {test,expect} from "vitest";
import {demoPath,products,noteLink} from "../lib/products";
test("separate home screens and legacy default",()=>{
 expect(products.notes.home).toBe("notes");
 expect(products.myday.home).toBe("myday");
 expect(products.combined.home).toBe("myday");
});
test("demo links never target an authenticated page",()=>{
 for(const base of ["","/notes","/myday"]){
  expect(demoPath(base+"/demo/")).toBe(true);
  expect(demoPath(base+"/demo")).toBe(true);
  expect(demoPath(base)).toBe(false);
  for(const mode of ["read","write"] as const){
   const link=new URL(noteLink(base+"/demo","id &more",mode),"https://example.org");
   expect(demoPath(link.pathname)).toBe(true);
   expect(link.searchParams.get("note")).toBe("id &more");
   expect(link.searchParams.get("access")).toBe(mode);
  }
 }
});
test("preserve legacy links and route attachments to Notes",()=>{
 expect(noteLink("/","abc","read")).toBe("/?note=abc&access=read");
 expect(noteLink("/myday","abc")).toBe("/notes?note=abc");
 expect(noteLink("/notes","abc","write")).toBe("/notes?note=abc&access=write");
 expect(noteLink("/myday/demo","abc")).toBe("/notes/demo?note=abc");
});