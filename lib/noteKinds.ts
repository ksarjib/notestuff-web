export const categories=["Freeform","Checklist","Tables","Expense tracker","Meeting notes","Weekly planner","Mermaid","Flowchart"] as const;
export type Category=typeof categories[number];
export type Summary={id:string;title:string;updated_at:string;tags?:string[];first?:string;caption?:string;heading?:string;check?:string;second?:string;third?:string};
export function category(n:Partial<Summary>):Category{
 const saved=categories.find(k=>n.tags?.includes("notestuff:type:"+k));
 if(saved)return saved;
 if(n.first==="mermaid")return "Mermaid";
 if(n.first==="flowchart")return "Flowchart";
 if(n.first==="table"){
  if(n.check==="true"||n.caption==="Checklist")return "Checklist";
  if(n.caption==="Expenses")return "Expense tracker";
  if(n.caption==="Week")return "Weekly planner";
  return "Tables";
 }
 if(n.first==="sticky"&&n.second==="sticky"&&n.third==="sticky")return "Meeting notes";
 const title=n.title?.toLowerCase().trim();
 if(!n.first){
  if(title==="table"||title==="draft - table")return "Tables";
  return categories.find(k=>k.toLowerCase()===title)||"Freeform";
 }
 return "Freeform";
}
export function autoTag(items:unknown[]){
 const [a,b,c]=items as Array<{type?:string;caption?:string;cells?:{checkbox?:boolean}[][]}>;
 return "notestuff:type:"+category({first:a?.type,caption:a?.caption,check:String(a?.cells?.[0]?.[0]?.checkbox),second:b?.type,third:c?.type});
}
export const userTags=(n:Summary)=>(n.tags||[]).filter(t=>!t.startsWith("notestuff:type:")&&t.toLowerCase()!==category(n).toLowerCase());
