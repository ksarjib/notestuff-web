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
 dragUI();
 for(const key of ['code','preview','both','drag'])byId(key).setAttribute('aria-pressed',String(mode===key));
 requestAnimationFrame(fit);
}
for(const mode of ['code','preview','both','drag'])byId(mode).onclick=()=>show(mode);
for(const id of ['less','fit','more'])byId(id).onclick=()=>{
 const cx=(sheet.scrollLeft+sheet.clientWidth/2)/sheet.scrollWidth;
 const cy=(sheet.scrollTop+sheet.clientHeight/2)/sheet.scrollHeight;
 zoom=id==='fit'?1:Math.min(10,Math.max(.5,zoom*(id==='more'?1.4:1/1.4)));fit();
 sheet.scrollLeft=cx*sheet.scrollWidth-sheet.clientWidth/2;
 sheet.scrollTop=cy*sheet.scrollHeight-sheet.clientHeight/2;
};
function message(text,error=false){
 statusLine.textContent=text;statusLine.className=error?'error':'';
}
function schedule(){
 clearTimeout(timer);
 const version=++revision;
 const raw=source.value.replace(layoutLine,'').trim();
 const flow=/^(flowchart|graph)\s+(LR|RL|TB|TD|BT)\b/i.test(raw);
 toolbar();
 timer=setTimeout(async()=>{
  if(!raw){graph.replaceChildren();message('Enter Mermaid code or load an example.');return}
  try{
   if(raw.length>20000||raw.split('\n').length>450)throw Error('Please split this diagram into smaller diagrams.');
   if(/(^\s*(---|click\s|%%\{)|<\s*\/?[a-z]|javascript:|@\{[^}]*img\s*:)/im.test(raw.replaceAll('<<choice>>','')))throw Error('Use plain labels. HTML, directives and interactive links are disabled.');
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
   graph.replaceChildren(document.importNode(root,true));installLayout(graph.firstElementChild);message('');fit();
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
const groups={
 Flowchart:['Step','Decision','Start / end','Input / output','Connector','Direction'],
 Architecture:['Service','Database','Queue','API gateway','Cache','Worker','Client','Event bus','Load balancer','Cloud','Boundary','Dashed link'],
 Sequence:['Actor','Activate','Parallel','Participant','Message','Reply','Alternative','Loop','Note'],
 'Data model':['Entity','One to many','One to one'],
 Classes:['Class','Inheritance','Composition'],
 States:['State','Transition','Choice'],
 Planning:['Milestone','Task']
};
const snippets={
 'Actor':'actor User@','Activate':'activate API\n  API-->>Client: Result\n  deactivate API','Parallel':'par Read\n    Client->>API: Query\n  and Log\n    Client->>Audit: Record\n  end',
 'API gateway':'Gateway@[API gateway]','Cache':'Cache@[(Cache)]','Worker':'Worker@[[Worker]]','Client':'Client@[Client]','Event bus':'Bus@[[Event bus]]','Load balancer':'LB@{Load balancer}','Cloud':'Cloud@((Cloud))',
 'Start / end':'Node@([Finish])','Input / output':'Node@[/Input/]','Service':'Service@[Service]','Database':'DB@[(Database)]','Queue':'Queue@[[Queue]]',
 'Boundary':'subgraph Group@[Boundary]\n    Service@A --> Service@B\n  end',
 'Participant':'participant Actor@ as Service','Message':'Client->>API: Request','Reply':'API-->>Client: Response',
 'Alternative':'alt Success\n    API-->>Client: Result\n  else Failure\n    API-->>Client: Error\n  end',
 'Loop':'loop Retry\n    Client->>API: Request\n  end','Note':'Note over Client,API: Design note',
 'Entity':'ENTITY@ {\n    int id PK\n    string name\n  }','One to many':'PARENT ||--o{ CHILD : contains','One to one':'USER ||--|| PROFILE : owns',
 'Class':'class Service@ {\n    +String name\n    +execute()\n  }','Inheritance':'Parent <|-- Child','Composition':'Container *-- Item',
 'State':'state "New state" as State@','Transition':'State@ --> Next@ : event','Choice':'state Check@ <<choice>>\n  Check@ --> Accepted@ : yes\n  Check@ --> Rejected@ : no',
 'Milestone':'Review :milestone, review@, 2027-01-01, 0d','Task':'Implementation :task@, 2027-01-01, 5d'
};
let allowed='',family='',baseKind='',renderKey='';
function families(){
 const first=source.value.replace(/^\s*%%.*$/gm,'').trim().split(/\s/)[0];
 return ({sequenceDiagram:['Sequence'],classDiagram:['Classes'],erDiagram:['Data model'],'stateDiagram-v2':['States'],stateDiagram:['States'],gantt:['Planning']})[first]||
 (['flowchart','graph',''].includes(first)?baseKind==='flowchart'?['Flowchart','Architecture']:['Architecture','Flowchart']:[]);
}
function toolbar(){
 dragUI();
 const active=families();
 
 family=active.join('/');
 const key=JSON.stringify([family,allowed,editable]);
 if(key===renderKey)return;
 renderKey=key;
 const bar=byId('palette');
 bar.replaceChildren();bar.hidden=!editable;
 byId('custom').hidden=!editable;
 byId('tip').hidden=!editable||!active.includes('Flowchart');
 for(const name of new Set([...(active[0]==='Architecture'?['Service','Database','Connector']:[]),...active.flatMap(g=>groups[g])])){
  if(allowed&&!allowed.split(',').includes(name))continue;
  const b=document.createElement('button');b.textContent=name==='Direction'?'↻ Direction':'+ '+name;
  if(name==='Step')b.id='add';if(name==='Decision')b.id='branch';
  if(shapes.has(name))b.dataset.shape=name;
  b.onclick=()=>{if(b.dataset.shape&&byId('workspace').dataset.mode==='drag'&&scene?.nodes.size)arm(b);else insertTool(name)};bar.append(b);
 }
 bar.hidden=!editable||!bar.children.length;
}
function put(value,label){
 if(!editable||value.length>20000)return;
 source.value=value;edit('source');if(byId('workspace').dataset.mode!=='drag')show('both');
 if(label){const i=value.lastIndexOf(label);source.focus();source.setSelectionRange(i,i+label.length);source.scrollTop=source.scrollHeight}
}
let connectorRevision=-1;
function insertTool(name){
 if(!editable)return;
 if(!source.value.trim())source.value='flowchart TD\n  Start([Start])';
 if(name==='Step'||name==='Decision')return append(name==='Decision');
 if(name==='Direction')return put(source.value.replace(/((?:flowchart|graph)\s+)(TD|TB|LR|BT|RL)\b/i,(_,p,d)=>p+({TD:'LR',TB:'LR',LR:'BT',BT:'RL',RL:'TD'}[d.toUpperCase()])));
 if(name==='Connector'||name==='Dashed link'){
  // The rendered diagram is the source of both endpoint lists.
  if(scene?.version!==revision){
   byId('linkHint').textContent='Wait for a valid preview before connecting nodes.';
   byId('connect').disabled=true;
   for(const id of ['from','to'])byId(id).replaceChildren();
   byId('link').showModal();return;
  }
  connectorRevision=revision;
  const ids=[...scene.nodes.keys()];
  for(const id of ['from','to']){
   const s=byId(id);s.replaceChildren();for(const x of ids)s.add(new Option(nodeLabel(x),x));
  }
  byId('to').selectedIndex=ids.length-1;
  byId('connect').disabled=ids.length<2;
  byId('linkHint').textContent=ids.length<2?'Add two nodes first.':name;
  byId('link').showModal();return;
 }
 let n=1;while(new RegExp('[a-zA-Z]'+n+'\\b').test(source.value))n++;
 const snippet=snippets[name].replaceAll('@',n);
 put(source.value.trimEnd()+'\n  '+snippet,snippet);
}
byId('connect').onclick=()=>{
 if(!editable||connectorRevision!==revision||!scene?.nodes.has(byId('from').value)||!scene.nodes.has(byId('to').value)){
  byId('linkHint').textContent='Diagram changed. Reopen the connector.';
  byId('connect').disabled=true;return;
 }
 const label=byId('edge').value.replace(/[^\p{L}\p{N} _-]/gu,'').trim();
 const op=byId('linkHint').textContent==='Connector'?' --> ':' -.-> ';
 put(source.value+'\n  '+byId('from').value+op+(label?'|'+label+'| ':'')+byId('to').value);
 byId('edge').value='';byId('link').close();
};
const selectedTools=()=>[...byId('checks').querySelectorAll('input:checked')].map(x=>x.value).join(',')||'-';
byId('custom').onclick=()=>{
 const list=byId('checks');list.replaceChildren();
 const active=families();
 for(const g of [...active,...Object.keys(groups).filter(g=>!active.includes(g))]){
  const box=document.createElement('details');box.open=active.includes(g);
  const title=document.createElement('summary');title.textContent=g;box.append(title);
  for(const name of groups[g]){
   const label=document.createElement('label'),check=document.createElement('input');
   check.type='checkbox';check.value=name;check.checked=!allowed||allowed.split(',').includes(name);
   label.append(check,name);box.append(label);
  }
  list.append(box);
 }
 byId('feedback').textContent='';byId('settings').showModal();
};
byId('all').onclick=()=>byId('checks').querySelectorAll('input').forEach(x=>x.checked=true);
byId('none').onclick=()=>byId('checks').querySelectorAll('input').forEach(x=>x.checked=false);
function applyTools(){
 if(!editable)return;
 allowed=selectedTools();toolbar();send({kind:'edit',field:'tools',value:allowed});
}
byId('apply').onclick=()=>{applyTools();byId('settings').close()};
byId('saveTemplate').onclick=()=>{
 const name=byId('templateName').value.trim();
 if(!editable||!name){byId('feedback').textContent='Enter a template name.';return}
 byId('feedback').textContent='Saving…';
 send({kind:'saveTemplate',name,source:source.value,notes:notes.value,tools:selectedTools()});
};

document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());

window.setDiagram=data=>{
 if(data?.kind==='saved'&&data.id===current){
  byId('feedback').textContent=data.ok?'Saved to New note.':data.duplicate?'That name is taken. Choose another name.':'Could not save. Check your connection and try again.';
  if(data.ok)byId('templateName').value='';
  return;
 }
 if(data?.kind!=='note'||typeof data.id!=='string')return;
 const initial=!started||data.id!==current;
 current=data.id;editable=!!data.editable;started=true;
 source.readOnly=notes.readOnly=!editable;
 baseKind=data.type;allowed=typeof data.tools==='string'?data.tools:'';
 if(!editable||initial)document.querySelectorAll('dialog').forEach(d=>d.close());
 example.hidden=!editable;
 if(initial){graph.replaceChildren();source.value=data.source||'';show(!editable?'preview':families().includes('Flowchart')?'drag':'both');zoom=1;}
 if(!editable)byId('no').click();
 if(source.value!==data.source||initial){source.value=data.source||'';schedule()}
 toolbar();
 if(notes.value!==data.notes)notes.value=data.notes||'';
};
window.addEventListener('message',e=>{if(e.source===parent&&parent!==window)window.setDiagram(e.data)});
window.addEventListener('DOMContentLoaded',()=>send({kind:'ready'}));
