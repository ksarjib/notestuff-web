"use strict";
const examples={
  "System architecture": "flowchart LR\n  UI[Web + mobile] --> API[API gateway]\n  API --> Orders[Order service]\n  Orders --> DB[(PostgreSQL)]\n  Orders --> Events[(Kafka)]\n  Events --> Worker[Shipping worker]\n  Worker --> Vendor[Carrier API]",
  "Decision flow": "flowchart TD\n  A([Request received]) --> B{Valid input?}\n  B -->|No| C[Return validation errors]\n  B -->|Yes| D[Process request]\n  D --> E{Successful?}\n  E -->|Yes| F([Done])\n  E -->|No| G[Log and retry]",
  "API sequence": "sequenceDiagram\n  actor User\n  participant API\n  participant DB\n  User->>API: POST /orders\n  API->>DB: Save order\n  alt Created\n    DB-->>API: Order ID\n    API-->>User: 201 Created\n  else Duplicate request\n    API-->>User: Existing order\n  end",
  "Data model": "erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ LINE_ITEM : contains\n  CUSTOMER {\n    int id PK\n    string name\n  }\n  ORDER {\n    int id PK\n    int customer_id FK\n  }\n  LINE_ITEM {\n    int id PK\n    int order_id FK\n    int quantity\n  }",
  "State machine": "stateDiagram-v2\n  [*] --> Pending\n  Pending --> Active: approve\n  Pending --> Cancelled: reject\n  Active --> Completed: fulfill\n  Completed --> [*]\n  Cancelled --> [*]",
  "Class diagram": "classDiagram\n  class Order {\n    +String id\n    +submit()\n  }\n  class OrderService {\n    +save(Order order)\n  }\n  class Repository {\n    +insert(Order order)\n  }\n  OrderService ..> Order\n  OrderService --> Repository",
  "Release pipeline": "flowchart LR\n  Commit --> Build --> Tests{Pass?}\n  Tests -->|No| Fix --> Commit\n  Tests -->|Yes| Stage --> Review{Approved?}\n  Review -->|Yes| Deploy --> Monitor\n  Review -->|No| Fix"
};
const byId=id=>document.getElementById(id);
const source=byId('source'),notes=byId('notes'),example=byId('example');
const graph=byId('graph'),sheet=byId('sheet'),statusLine=byId('message');
let current='',editable=false,timer,revision=0,zoom=1,serial=0,started=false;
for(const name of Object.keys(examples))example.add(new Option(name,name));
function send(data){
 const payload={...data,id:current};
 if(window.NoteStuff)window.NoteStuff.postMessage(JSON.stringify(payload));
 else if(parent!==window)parent.postMessage(payload,'*');
}
function fit(){
 const svg=graph.querySelector('svg');
 if(!svg||!sheet.clientWidth)return;
 const box=svg.viewBox.baseVal;
 const ratio=box.width>0&&box.height>0?box.width/box.height:1;
 graph.style.width=Math.max(12,Math.min(sheet.clientWidth-16,(sheet.clientHeight-16)*ratio)*zoom)+'px';
}
new ResizeObserver(fit).observe(sheet);
function show(mode){
 byId('workspace').dataset.mode=mode;
 for(const key of ['code','preview','both'])byId(key).setAttribute('aria-pressed',String(mode===key));
 requestAnimationFrame(fit);
}
for(const mode of ['code','preview','both'])byId(mode).onclick=()=>show(mode);
for(const id of ['less','fit','more'])byId(id).onclick=()=>{
 zoom=id==='fit'?1:Math.min(10,Math.max(.5,zoom*(id==='more'?1.4:1/1.4)));fit();
};
function message(text,error=false){
 statusLine.textContent=text;statusLine.className=error?'error':'';
}
function schedule(){
 clearTimeout(timer);
 const version=++revision;
 const raw=source.value.trim();
 const flow=/^(flowchart|graph)\s+(LR|RL|TB|TD|BT)\b/i.test(raw);
 for(const id of ['branch','add','tip'])byId(id).hidden=!editable||!flow;
 timer=setTimeout(async()=>{
  if(!raw){graph.replaceChildren();message('Enter Mermaid code or load an example.');return}
  try{
   if(raw.length>20000||raw.split('\n').length>450)throw Error('Please split this diagram into smaller diagrams.');
   if(/(^\s*(---|click\s|%%\{)|<\s*\/?[a-z]|javascript:|@\{[^}]*img\s*:)/im.test(raw))throw Error('Use plain labels. HTML, directives and interactive links are disabled.');
   if(!window.mermaid)throw Error('Renderer unavailable. Your source is still editable.');
   const {svg}=await mermaid.render('nsDiagram'+(++serial),raw);
   if(version!==revision)return;
   const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
   const root=doc.documentElement;
   if(root.localName!=='svg')throw Error('Unable to display this diagram.');
   root.querySelectorAll('script,iframe,object,embed,image,animate,set').forEach(n=>n.remove());
   for(const el of [root,...root.querySelectorAll('*')]){
    for(const a of Array.from(el.attributes))if(/^on/i.test(a.name)||a.localName==='href'&&!a.value.startsWith('#'))el.removeAttribute(a.name);
   }
   root.removeAttribute('height');
   graph.replaceChildren(document.importNode(root,true));message('');fit();
  }catch(e){
   if(version!==revision)return;
   document.getElementById('dnsDiagram'+serial)?.remove();
   message((graph.childElementCount?'Showing last valid preview. ':'')+String(e.message||e).slice(0,240),true);
  }
 },240);
}
if(window.mermaid)mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'base',themeVariables:{primaryColor:'#eeedff',primaryTextColor:'#20204a',primaryBorderColor:'#6457c6',lineColor:'#596689',secondaryColor:'#ddf6ec',tertiaryColor:'#fff5dc',fontFamily:'Arial, sans-serif'},htmlLabels:false,flowchart:{htmlLabels:false},suppressErrorRendering:true,maxEdges:300,maxTextSize:20000});
function edit(field){
 if(!editable)return;
 send({kind:'edit',field,value:byId(field).value});
 if(field==='source')schedule();
}
source.oninput=()=>edit('source');notes.oninput=()=>edit('notes');
example.onchange=()=>{byId('replace').hidden=!example.value;if(!source.value.trim()&&example.value)byId('yes').click()};
byId('no').onclick=()=>{example.value='';byId('replace').hidden=true};
byId('yes').onclick=()=>{
 if(!editable||!examples[example.value])return;
 source.value=examples[example.value];zoom=1;edit('source');byId('no').click();show('both');
};
function append(branch){
 if(!editable)return;
 const identifiers=[...source.value.matchAll(/(?:^\s*|-->\s*(?:\|[^|]*\|\s*)?)([a-zA-Z_]\w*)\s*(?=\[|\(|\{|$)/gm)];
 const last=identifiers.at(-1)?.[1]||'Start';
 let n=1;while(source.value.includes('Step'+n))n++;
 const key='Step'+n;
 const addition='\n  '+last+' --> '+key+(branch?'{Condition?}\n  '+key+' -->|Yes| '+key+'Y[Continue]\n  '+key+' -->|No| '+key+'N[Stop]':'[New step]');
 if(source.value.length+addition.length>20000)return;
 source.value+=addition;edit('source');source.focus();
 const label=branch?'Condition?':'New step',at=source.value.lastIndexOf(label);
 source.setSelectionRange(at,at+label.length);source.scrollTop=source.scrollHeight;
}
byId('add').onclick=()=>append(false);byId('branch').onclick=()=>append(true);
window.setDiagram=data=>{
 if(data?.kind!=='note'||typeof data.id!=='string')return;
 const initial=!started||data.id!==current;
 current=data.id;editable=!!data.editable;started=true;
 source.readOnly=notes.readOnly=!editable;
 example.hidden=!editable;
 if(initial){graph.replaceChildren();show(editable?'both':'preview');zoom=1;}
 if(!editable)byId('no').click();
 if(source.value!==data.source||initial){source.value=data.source||'';schedule()}
 if(notes.value!==data.notes)notes.value=data.notes||'';
};
window.addEventListener('message',e=>{if(e.source===parent&&parent!==window)window.setDiagram(e.data)});
send({kind:'ready'});
