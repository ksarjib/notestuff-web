"use strict";
// Coordinates are part of the note, but plain Mermaid readers ignore them.
const layoutLine=/^%% NoteStuff layout (.*)$/m;
const shapes=new Map(Object.entries({
 Step:'[New step]',Decision:'{Condition?}','Start / end':'([Start])','Input / output':'[/Input/]',
 'API gateway':'[API gateway]',Cache:'[(Cache)]',Worker:'[[Worker]]',Client:'[Client]','Event bus':'[[Event bus]]','Load balancer':'{Load balancer}',Cloud:'((Cloud))',
 Service:'[Service]',Database:'[(Database)]',Queue:'[[Queue]]'
}));
let scene=null,drag=null,panning=false;
function visualMode(){
 const mode=byId('workspace').dataset.mode;
 return !panning&&editable&&families().includes('Flowchart')&&(mode==='drag'||mode==='both');
}
let armed=null;
const hint='Tap a node to rename or delete it. Drag to move it. Tap a shape, then tap the canvas to place it.';
function arm(button){
 const next=button===armed?null:button;
 armed?.setAttribute('aria-pressed','false');armed=next;
 armed?.setAttribute('aria-pressed','true');
 byId('guide').textContent=armed?'Tap the canvas to place '+armed.dataset.shape+'. Tap the tool again to cancel.':hint;
}
sheet.addEventListener('click',e=>{
 if(!armed||!visualMode()||scene?.version!==revision||e.target.closest('[data-node]'))return;
 place(e,armed.dataset.shape);arm(null);
});
function place(e,name){
 let i=1;while(source.value.includes('Node'+i))i++;
 const id='Node'+i,p=point(e);
 scene.nodes.set(id,{x:p.x,y:p.y});
 if(!saveLayout('\n  '+id+shapes.get(name)))scene.nodes.delete(id);
}
function dragUI(){
 arm(null);
 const flow=editable&&families().includes('Flowchart');
 if(!flow&&byId('workspace').dataset.mode==='drag')show(editable?'both':'preview');
 byId('drag').hidden=!flow;
 byId('pan').hidden=!flow||byId('workspace').dataset.mode==='preview';
 if(byId('pan').hidden)panning=false;
 byId('pan').setAttribute('aria-pressed',String(panning));
 if(panning)byId('guide').textContent='Swipe to pan. Zoom in with + for more detail. Tap Pan again to edit.';
 byId('auto').hidden=!visualMode()||!layoutLine.test(source.value);
 byId('guide').hidden=!flow||byId('workspace').dataset.mode!=='drag';
 document.body.classList.toggle('moving',visualMode());
}
function savedLayout(){
 try{return new Map(JSON.parse(source.value.match(layoutLine)?.[1]||'[]'))}
 catch{return new Map()}
}
function saveLayout(extra='',reset=false){
 const entries=reset?[]:[...scene.nodes].map(([id,n])=>[id,[Math.round(n.x),Math.round(n.y)]]);
 const value=source.value.replace(layoutLine,'').trimEnd()+extra+(reset?'':'\n%% NoteStuff layout '+JSON.stringify(entries));
 if(value.length>20000){message('No room for layout data. Shorten the source first.',true);return false}
 source.value=value;edit('source');return true;
}
byId('auto').onclick=()=>{if(editable)saveLayout('',true)};
function edgePoint(a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 const w=Math.abs(dx)/a.w,h=Math.abs(dy)/a.h;
 const scale=1/Math.max(.001,a.diamond?w+h:Math.max(w,h));
 return [a.x+dx*scale,a.y+dy*scale];
}
function redraw(){
 for(const n of scene.nodes.values())n.el.setAttribute('transform','translate('+n.x+','+n.y+')');
 for(const {path,label,a,b,original,transform} of scene.edges){
  if(a.x===a.ox&&a.y===a.oy&&b.x===b.ox&&b.y===b.oy){
   path.setAttribute('d',original);label?.setAttribute('transform',transform);continue;
  }
  if(a===b){
   const delta='translate('+(a.x-a.ox)+','+(a.y-a.oy)+')';
   path.setAttribute('transform',delta);label?.setAttribute('transform',delta+' '+transform);continue;
  }
  const p=edgePoint(a,b),q=edgePoint(b,a);
  const d=Math.max(1,Math.hypot(q[0]-p[0],q[1]-p[1]));
  path.setAttribute('d','M'+p+' L'+q.map((v,i)=>v-4*(v-p[i])/d));
  label?.setAttribute('transform','translate('+((p[0]+q[0])/2)+','+((p[1]+q[1])/2)+')');
 }
}
function installLayout(svg){
 scene=null;
 if(!families().includes('Flowchart'))return;
 const positions=savedLayout(),nodes=new Map(),edges=[];
 for(const el of svg.querySelectorAll('g.node')){
  const id=el.id.match(/-flowchart-(.+)-\d+$/)?.[1];
  const matrix=el.transform.baseVal.consolidate()?.matrix;
  if(!id||!matrix)continue;
  const {e:ox,f:oy}=matrix,box=el.getBBox();
  const pos=positions.get(id);
  const [x,y]=Array.isArray(pos)&&pos.length===2&&pos.every(v=>Number.isFinite(v)&&Math.abs(v)<100000)?pos:[ox,oy];
  nodes.set(id,{el,x,y,ox,oy,w:Math.max(1,box.width/2),h:Math.max(1,box.height/2),diamond:!!el.querySelector('polygon')});
  el.dataset.node=id;
  const texts=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  while(texts.nextNode()){const t=texts.currentNode;if(t.data.includes("&quot;"))t.data=t.data.replaceAll("&quot;",String.fromCharCode(34))}
  if(editable)el.setAttribute("tabindex","0");
 }
 const labels=new Map([...svg.querySelectorAll('g.edgeLabel .label[data-id]')].map(l=>[l.dataset.id,l.parentNode]));
 for(const path of svg.querySelectorAll('path.flowchart-link')){
  const key=path.id.replace(/^nsDiagram\d+-/,'');
  const pair=key.replace(/^L_/,'').replace(/_\d+$/,'');
  for(const [id,a] of nodes){
   if(!pair.startsWith(id+'_'))continue;
   const b=nodes.get(pair.slice(id.length+1));if(!b)continue;
   const label=labels.get(key);
   edges.push({path,label,a,b,original:path.getAttribute('d'),transform:label?.getAttribute('transform')||''});break;
  }
 }
 scene={nodes,edges,svg,version:revision};
 if(positions.size)redraw();
 const box=svg.querySelector('g.root')?.getBBox();
 if(box?.width&&box.height){
  const v=svg.viewBox.baseVal;
  const x=Math.min(v.x,box.x-28),y=Math.min(v.y,box.y-28);
  svg.setAttribute("viewBox",[x,y,Math.max(v.x+v.width,box.x+box.width+28)-x,Math.max(v.y+v.height,box.y+box.height+28)-y].join(" "));
 }
}
function point(e){
 const m=scene.svg.getScreenCTM();
 return new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
}
function begin(e){
 if(!visualMode()||!e.isPrimary||e.button!==0||drag||!scene||scene.version!==revision)return;
 const handle=e.target.closest('[data-node],[data-shape]');if(!handle)return;
 const node=scene.nodes.get(handle.dataset.node);
 const {x,y}=point(e);
 drag={handle,node,x,y,ox:node?.x,oy:node?.y,id:e.pointerId,startX:e.clientX,startY:e.clientY};
 handle.setPointerCapture(e.pointerId);
}
function move(e){
 if(!drag||drag.id!==e.pointerId)return;
 const d=drag;
 if(!d.moved&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<5)return;
 d.moved=true;
 if(!scene||scene.version!==revision||!visualMode())return;
 if(d.node){
  const p=point(e);d.node.x=d.ox+p.x-d.x;d.node.y=d.oy+p.y-d.y;redraw();
 }else{
  if(!d.ghost){d.ghost=document.createElement('div');d.ghost.className='ghost';d.ghost.textContent=d.handle.dataset.shape;document.body.append(d.ghost)}
  d.ghost.style.left=e.clientX+'px';d.ghost.style.top=e.clientY+'px';
 }
}
function endDrag(e){
 if(!drag||drag.id!==e.pointerId)return;
 const d=drag;drag=null;d.ghost?.remove();
 if(!d.moved){if(d.node&&e.type==='pointerup')openRename(d.handle);return;}
 const stop=event=>{event.stopImmediatePropagation();event.preventDefault()};
 d.handle.addEventListener('click',stop,{capture:true,once:true});
 setTimeout(()=>d.handle.removeEventListener('click',stop,true),400);
 const rect=sheet.getBoundingClientRect();
 const valid=e.type==='pointerup'&&visualMode()&&scene?.version===revision&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom;
 if(d.node){
  if(!valid||!saveLayout()){d.node.x=d.ox;d.node.y=d.oy;if(scene)redraw()}
 }else if(valid){
  place(e,d.handle.dataset.shape);
 }
}
document.addEventListener('pointerdown',begin);
document.addEventListener('pointermove',move);
for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,endDrag);
graph.addEventListener('touchstart',e=>{if(visualMode()&&e.target.closest('[data-node]')&&e.cancelable)e.preventDefault()},{passive:false});

const renameBox=byId('rename'),nameInput=byId('nodeName'),renameError=byId('renameError');
let renameTarget;
function canRename(){
 return !panning && editable && byId('workspace').dataset.mode==='drag' && scene?.version===revision;
}
function openRename(el){
 if(!canRename()||renameBox.open||scene.nodes.get(el.dataset.node)?.el!==el)return;
 arm(null);
 const label=nodeLabel(el.dataset.node);
 renameTarget={id:el.dataset.node,label,version:revision};
 nameInput.value=label;renameError.textContent='';
 renameBox.showModal();byId('renameSave').focus();
}
// Replace the display text only. Keep the original ID, shape delimiters and edges.
function renamedSource(id,label){
 const quoted='"'+label.replaceAll('"','#quot;')+'"';
 const pairs=[['(((',')))'],['([','])'],['[(',')]'],['[[',']]'],['[/','/]'],['[\\','\\]'],['((','))'],['{{','}}'],['[',']'],['(',')'],['{','}'],['>',']']];
 const raw=source.value;
 let found;
 for(const line of raw.matchAll(/^.*$/gm)){
  const s=line[0];
  if(/^\s*(?:%%|style |class |classDef |linkStyle |subgraph )/.test(s))continue;
  const token=/[A-Za-z0-9_][\w-]*?(?=(?:--|-\.-|==)|[^\w-]|$)/g;
  let m;
  while((m=token.exec(s))){
   const at=token.lastIndex;
   if(s[at]==='>'&&s[at-1]==='-')continue;
   const pair=pairs.find(([left])=>s.startsWith(left,at));
   if(!pair)continue;
   const start=at+pair[0].length;
   let end=start,inside=false;
   for(;end<s.length;end++){
    if(s[end]==='"')inside=!inside;
    if(!inside&&s.startsWith(pair[1],end))break;
   }
   if(end>=s.length)break;
   if(m[0]===id)found=[line.index+start,line.index+end];
   token.lastIndex=end+pair[1].length;
  }
 }
 if(found)return raw.slice(0,found[0])+quoted+raw.slice(found[1]);
 if(!/^[A-Za-z0-9_][\w-]*$/.test(id)||renameTarget.label!==id)return null;
 const at=raw.search(layoutLine);
 const pos=at<0?raw.length:at;
 return raw.slice(0,pos)+'\n  '+id+'['+quoted+']\n'+raw.slice(pos);
}
async function commitName(){
 const target=renameTarget,label=nameInput.value.trim();
 const valid=()=>renameBox.open&&target===renameTarget&&canRename()&&revision===target.version;
 if(!valid()){renameError.textContent='Diagram changed. Reopen this node to rename it.';return}
 if(!label||/[<>\x00-\x1f]/.test(label)||/javascript:/i.test(label)){
  renameError.textContent='Use a plain name without angle brackets.';return;
 }
 if(label===target.label){renameBox.close();return}
 const next=renamedSource(target.id,label);
 if(!next||next.length>20000||next.split('\n').length>450){
  renameError.textContent='Cannot safely edit this label here. Use Code.';return;
 }
 try{await mermaid.parse(next.replace(layoutLine,''))}
 catch{renameError.textContent='Mermaid could not parse this label. Try a simpler name.';return}
 if(!valid()){renameError.textContent='Diagram changed. Reopen this node to rename it.';return}
 renameBox.close();source.value=next;edit('source');
}
byId('renameSave').onclick=commitName;
nameInput.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();commitName()}};
graph.addEventListener('keydown',e=>{
 const el=e.target.closest('[data-node]');
 if(el&&canRename()&&(e.key==='Enter'||e.key==='F2')){e.preventDefault();openRename(el)}
});

// Touch and wheel retain the platform's scroll direction. Mouse drags move
// the paper with the pointer, using the inverse displacement for scroll offsets.
byId('pan').onclick=()=>{panning=!panning;dragUI()};
let paperDrag=null;
sheet.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse'||e.button!==0||armed||drag||
   (visualMode()&&e.target.closest('[data-node]')))return;
 if(sheet.scrollWidth<=sheet.clientWidth&&sheet.scrollHeight<=sheet.clientHeight)return;
 paperDrag={id:e.pointerId,x:e.clientX,y:e.clientY,left:sheet.scrollLeft,top:sheet.scrollTop};
 sheet.setPointerCapture(e.pointerId);
});
sheet.addEventListener('pointermove',e=>{
 if(paperDrag?.id!==e.pointerId)return;
 sheet.scrollLeft=paperDrag.left-(e.clientX-paperDrag.x);
 sheet.scrollTop=paperDrag.top-(e.clientY-paperDrag.y);
});
sheet.addEventListener('lostpointercapture',e=>{if(paperDrag?.id===e.pointerId)paperDrag=null});

// Work on the original lines so unrelated formatting, subgraphs and labels survive.
// Split chains only at the removed vertex. Never rewrite syntax we cannot account for.
function removalPlan(raw,id){
 const before=[],after=[],kept=[],lines=[],seen=new Set();
 const fail=()=>{throw Error('This diagram uses advanced syntax. Delete this node in Code to preserve its links.')};
 const layout=savedLayout();
 for(const line of raw.split('\n')){
  if(layoutLine.test(line))continue;
  const s=line.trim();
  if(!s||/^(?:%%|flowchart\s|graph\s|subgraph\s|end$|direction\s|classDef\s)/.test(s)){lines.push(line);continue}
  if(/^style\s/.test(s)){if(s.split(/\s+/)[1]!==id)lines.push(line);continue}
  if(/^(linkStyle|class|click)\s/.test(s))fail();
  const nodes=[],links=[];
  let rest=s.replace(/;$/,'').trim();
  while(rest){
   const key=rest.match(/^[\w]+(?:-[\w]+)*/)?.[0];
   if(!key)fail();
   seen.add(key);
   rest=rest.slice(key.length);
   let token=key;
   const pair=[['(((',')))'],['([','])'],['[(',')]'],['[[',']]'],['[/','/]'],['[\\','\\]'],['((','))'],['{{','}}'],['[',']'],['(',')'],['{','}'],['>',']']].find(([open])=>rest.startsWith(open));
   if(pair){
    let i=pair[0].length,quoted=false;
    while(i<rest.length){
     if(rest[i]==='"')quoted=!quoted;
     if(!quoted&&rest.startsWith(pair[1],i))break;
     i++;
    }
    if(i===rest.length)fail();
    const n=i+pair[1].length;
    token+=rest.slice(0,n);rest=rest.slice(n);
   }
   nodes.push({key,token});rest=rest.trimStart();
   if(!rest)break;
   const edge=rest.match(/^(?:-\.->|==>|-->|--\s+[^;|]+?\s+-->)(?:\s*\|[^|]*\|)?/);
   if(!edge)fail();
   links.push(edge[0]);rest=rest.slice(edge[0].length).trimStart();
   if(!rest)fail();
  }
  for(let i=0;i<links.length;i++){
   const a=nodes[i].key,b=nodes[i+1].key,link=links[i];
   if(a===id&&b===id)continue;
   if(a===id)after.push({key:b,link});
   else if(b===id)before.push({key:a,link});
   else kept.push([a,b]);
  }
  if(!nodes.some(n=>n.key===id)){lines.push(line);continue}
  let chunk='';
  nodes.forEach(({key,token},i)=>{
   if(key===id){if(chunk)lines.push('  '+chunk);chunk=''}
   else chunk+=(chunk?' '+links[i-1]+' ':'')+token;
  });
  if(chunk)lines.push('  '+chunk);
 }
 if(!seen.has(id)||[...scene.nodes.keys()].some(k=>!seen.has(k)))fail();
 return {before,after,lines,kept,layout,seen,id};
}
const deletion=byId('deleteBox'),firstChoice=byId('firstChoice'),firstName=byId('firstName');
let pendingDelete;
function nodeLabel(id){
 const el=scene?.nodes.get(id)?.el;
 if(!el)return id;
 const rows=[...el.querySelectorAll('text .text-outer-tspan')];
 return (rows.length?rows.map(r=>r.textContent.trim()).join(' '):el.textContent.trim());
}
function proposedLinks(plan,choice){
 const inputs=plan.before.length?plan.before:choice?[{key:choice,link:'-->'}]:[];
 const used=new Set(plan.kept.map(([a,b])=>a+' '+b)),result=[];
 for(const a of inputs)for(const b of plan.after){
  const key=a.key+' '+b.key;
  if(a.key===b.key||used.has(key))continue;
  used.add(key);
  const link=plan.after.length>1||a.link==='-->'?b.link:a.link;
  result.push({a:a.key,b:b.key,link});
 }
 return result;
}
function deletePreview(){
 const plan=pendingDelete;
 const fresh=firstChoice.value==='@new';
 byId('newFirst').hidden=!fresh;
 const links=proposedLinks(plan,firstChoice.value);
 const label=k=>k==='@new'?'New start':nodeLabel(k);
 byId('linkPlan').textContent=links.length?'Connect '+links.map(e=>label(e.a)+' → '+label(e.b)).join(', '):
 !plan.before.length&&plan.after.length?'No links will be added between the remaining branches.':'No new links needed.';
}
byId('removeNode').onclick=()=>{
 if(!canRename()||renameTarget.version!==revision){renameError.textContent='Diagram changed. Tap the node again.';return}
 try{pendingDelete=removalPlan(source.value,renameTarget.id)}catch(e){renameError.textContent=e.message;return}
 const plan=pendingDelete;
 plan.version=revision;
 renameBox.close();
 byId('deleteTitle').textContent='Delete “'+renameTarget.label+'”?';
 byId('deletePlan').textContent=plan.before.length?'Remove this node and reconnect its neighbors.':'This node has no incoming links.';
 byId('firstOptions').hidden=!!plan.before.length;
 firstChoice.replaceChildren(new Option('None — keep branches separate',''));
 if(!plan.before.length){
  for(const key of new Set(plan.after.map(e=>e.key)))firstChoice.add(new Option(nodeLabel(key),key));
  firstChoice.add(new Option('New starting element…','@new'));
 }
 firstName.value='';byId('deleteError').textContent='';
 deletePreview();deletion.showModal();
};
firstChoice.onchange=deletePreview;
byId('cancelDelete').onclick=()=>deletion.close();
byId('confirmDelete').onclick=async()=>{
 const plan=pendingDelete;
 const valid=()=>deletion.open&&plan===pendingDelete&&canRename()&&plan.version===revision;
 const error=msg=>{byId('deleteError').textContent=msg};
 if(!valid())return error('Diagram changed. Cancel and tap the node again.');
 const {lines,layout,seen,id}=plan;
 const out=lines.slice(),positions=new Map(layout);
 let start=firstChoice.value;
 if(start==='@new'){
  const name=firstName.value.trim();
  if(!name||/[<>]/.test(name)||/javascript:/i.test(name))return error('Enter a plain name for the new start.');
  let i=1;while(seen.has('Start'+i))i++;
  start='Start'+i;
  out.push('  '+start+'(["'+name.replaceAll('"','#quot;')+'"])');
  if(positions.has(id))positions.set(start,positions.get(id));
 }
 positions.delete(id);
 const links=proposedLinks(plan,start);
 if(links.length+plan.kept.length>300)return error('Too many new connections. Edit this branch in Code.');
 for(const e of links)out.push('  '+e.a+' '+e.link+' '+e.b);
 if(positions.size)out.push('%% NoteStuff layout '+JSON.stringify([...positions]));
 const next=out.join('\n');
 if(next.length>20000||out.length>450)return error('Diagram too large. Edit this branch in Code.');
 try{
  const diagram=await mermaid.mermaidAPI.getDiagramFromText(next.replace(layoutLine,''));
  const vertices=diagram.db.getVertices();
  if(vertices.has(id)||[...seen].some(k=>k!==id&&!vertices.has(k)))throw Error();
 }catch{return error('Unable to preserve the other nodes. Nothing changed. Try Code.')}
 if(!valid())return error('Diagram changed. Cancel and tap the node again.');
 deletion.close();source.value=next;edit('source');
};
