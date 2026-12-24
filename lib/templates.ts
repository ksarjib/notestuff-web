export type Cell = {text:string; sum?:boolean; checkbox?:boolean};
export type Spec = {name:string; headers:string[]; rows:number; sums:number[]; check?:boolean; days?:boolean};
export type Seed = ReturnType<typeof build>;
export const choices = ["Blank","Checklist","Tables","Expense tracker","Meeting notes","Weekly planner","Mermaid","Flowchart"] as const;
export type Kind = typeof choices[number];
export const basic = (i:number):Spec=>({name:"Table "+(i+1),headers:["Item","Value"],rows:4,sums:[1]});
const days = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

export function total(rows:Cell[][],column:number){
  let amount=0;
  for(const row of rows.slice(1)){
    const raw=row[column]?.text.trim() || "";
    if(!/^[+-]?\$?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/.test(raw)) continue;
    const n=Number(raw.replace(/[$,]/g,""));
    if(Number.isFinite(n)) amount+=n;
  }
  return amount.toLocaleString("en-US",{maximumFractionDigits:8});
}

export type DiagramNote={id:string;type:"mermaid"|"flowchart";x:number;y:number;source:string;notes:string;tools?:string};
export function build(kind:Kind,specs:Spec[],across:boolean){
  if(kind==="Mermaid"||kind==="Flowchart"){
    const note:DiagramNote={id:crypto.randomUUID(),type:kind==="Mermaid"?"mermaid":"flowchart",x:0,y:0,
      source:kind==="Mermaid"?`flowchart LR
  UI[Web + mobile] --> API[API gateway]
  API --> Orders[Order service]
  Orders --> DB[(PostgreSQL)]
  Orders --> Events[(Kafka)]
  Events --> Worker[Shipping worker]
  Worker --> Vendor[Carrier API]`:`flowchart TD
  A([Request received]) --> B{Valid input?}
  B -->|No| C[Return validation errors]
  B -->|Yes| D[Process request]
  D --> E{Successful?}
  E -->|Yes| F([Done])
  E -->|No| G[Log and retry]`,notes:""};
    return [note];
  }
  if(kind==="Blank") return [];
  if(kind==="Meeting notes") return ["Agenda","Decisions","Action items"].map((title,i)=>({
    type:"sticky" as const,id:crypto.randomUUID(),x:16,y:18+i*170,width:290,height:150,
    title,body:"Add notes…",fill:["#fef3c7","#dcfce7","#dbeafe"][i]
  }));
  const list:Spec[]=kind==="Tables"?specs:[kind==="Expense tracker"?
    {name:"Expenses",headers:["Date","Item","Amount"],rows:6,sums:[2]}:
    kind==="Weekly planner"?{name:"Week",headers:["Day","Plan"],rows:7,sums:[],days:true}:
    {name:"Checklist",headers:["Done","Task"],rows:6,sums:[],check:true}];
  let x=18,y=42;
  return list.map(t=>{
    const colWidths=t.headers.map((_,i)=>t.check?(i?228:66):t.days?(i?190:108):t.headers.length===2?144:100);
    const cells:Cell[][]=[t.headers.map((h,i)=>({text:h.trim()||"Column "+(i+1),sum:t.sums.includes(i),checkbox:!!t.check && i===0})),
      ...Array.from({length:t.rows},(_,r)=>t.headers.map((_,i)=>({text:t.days && !i?days[r]:""})))];
    const item={type:"table" as const,id:crypto.randomUUID(),x,y,caption:t.name.trim(),cols:t.headers.length,
      rows:cells.length,colWidths,rowHeights:cells.map(()=>38),cells};
    if(across && kind==="Tables") x+=colWidths.reduce((a,b)=>a+b,0)+36;
    else y+=cells.length*38+108;
    return item;
  });
}
