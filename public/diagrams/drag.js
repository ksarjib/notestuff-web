"use strict";
// Coordinates are part of the note, but plain Mermaid readers ignore them.
const layoutLine=/^%% NoteStuff layout (.*)$/m;
const shapes=new Map(Object.entries({
 Step:'[New step]',Decision:'{Condition?}','Start / end':'([Start])','Input / output':'[/Input/]',
 'API gateway':'[API gateway]',Cache:'[(Cache)]',Worker:'[[Worker]]',Client:'[Client]','Event bus':'[[Event bus]]','Load balancer':'{Load balancer}',Cloud:'((Cloud))',
 Service:'[Service]',Database:'[(Database)]',Queue:'[[Queue]]'
}));
let scene=null,drag=null;
function visualMode(){
 const mode=byId('workspace').dataset.mode;
 return editable&&families().includes('Flowchart')&&(mode==='drag'||mode==='both');
}
let armed=null;
const hint='Drag a node to move it. Drag a shape here or tap a shape and then tap the canvas.';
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
 if(!d.moved)return;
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
