export const moods=["Happy","Sad","Peaceful","Creative","Focused","Romantic","Energetic","Reflective"] as const;
export const tracks=[
 ["Sunbeam","Weekend Ride"],["Blue Hour","Fading Lights"],["Still Water","Slow Clouds"],["Paper Planes","New Ink"],
 ["Clear Lines","Quiet Drive"],["First Dance","Rose Window"],["Fast Lane","Pulse"],["After Rain","Old Letters"]
].flatMap((pair,i)=>pair.map((name,j)=>({name,mood:moods[i],id:i*2+j})));
export type Sticker={icon:string;x:number;y:number};
export type Extras={noteIds?:string[];updates?:{time:string;text:string}[];colors?:Record<string,string>;photos:string[];stickers:Sticker[];song:number|null;signature:string;place:string;weather:string};
export const emptyDay=():Extras=>({photos:[],stickers:[],song:null,signature:"",place:"",weather:""});
export function unpack(raw?:string|null):Extras{
 const blank=emptyDay();
 if(!raw)return blank;
 if(!raw.startsWith("day:1:"))return {...blank,photos:[raw]};
 try{
  const d=JSON.parse(raw.slice(6));
  const str=(x:unknown)=>typeof x==="string"?x:"";
  const colors:Record<string,string>={};
  for(const [key,val] of Object.entries(d.colors||{})){
    if(/^[a-z]+$/.test(key)&&typeof val==="string"&&/^#[0-9a-f]{6}$/i.test(val))colors[key]=val;
  }
  const noteIds:string[]=Array.isArray(d.noteIds)?d.noteIds.filter((v:unknown)=>typeof v==="string"):[];
  const updates:Array<{time:string;text:string}>=Array.isArray(d.updates)?d.updates.filter((v:any)=>v&&typeof v.time==="string"&&typeof v.text==="string"):[];
  return {...(noteIds.length?{noteIds}:{}),...(updates.length?{updates}:{}),...(Object.keys(colors).length?{colors}:{}),photos:Array.isArray(d.photos)?d.photos.filter((p:unknown)=>str(p).match(/^(https?:\/\/|data:image\/)/i)).slice(0,8):[],
    stickers:Array.isArray(d.stickers)?d.stickers.filter((s:Sticker)=>s&&typeof s.icon==="string"&&Number.isFinite(s.x)&&Number.isFinite(s.y)).slice(0,12):[],
    signature:str(d.signature),place:str(d.place),weather:str(d.weather),song:Number.isInteger(d.song)&&tracks[d.song]?d.song:null};
 }catch{return blank}
}
export const pack=(d:Extras)=>"day:1:"+JSON.stringify(d);
export async function photo(file:File){
 const url=URL.createObjectURL(file);
 try{
  const img=new Image(); img.src=url; await img.decode();
  const canvas=document.createElement("canvas");
  let scale=Math.min(1,1280/Math.max(img.width,img.height));
  for(let attempt=0;attempt<6;attempt++){
   canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
   const ctx=canvas.getContext("2d");if(!ctx)break;
   ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const encoded=canvas.toDataURL("image/jpeg",.81);
   if(encoded.startsWith("data:image/jpeg")&&encoded.length<165000)return encoded;
   scale*=.76;
  }
  throw Error("Cannot encode photo");
 }finally{URL.revokeObjectURL(url)}
}

export type Version={note:string;mood:string;template:string;image_url:string|null;updated_at:string};
export function currentMedia(raw:string|null):string|null{
 if(!raw?.startsWith("day:1:"))return raw;
 return pack(unpack(raw));
}
export function historyOf(raw:string|null):Version[]{
 if(!raw?.startsWith("day:1:"))return [];
 const data=JSON.parse(raw.slice(6));
 return (data.versions||[]).map((v:Version&{media?:number[]})=>{
  const {media,...fields}=v;
  const photos=(media||[]).map(i=>i<data.photos.length?data.photos[i]:data.archive[i-data.photos.length]);
  return {...fields,image_url:pack({...unpack(v.image_url),photos})};
 });
}
export function archiveDay(old:Version|null,next:Version):string|null{
 if(!old)return next.image_url;
 const prior=historyOf(old.image_url);
 const snapshot={note:old.note||"",template:old.template||"cool",mood:old.mood||"neutral",updated_at:old.updated_at,image_url:currentMedia(old.image_url)};
 const same=snapshot.note===next.note&&snapshot.template===next.template&&snapshot.mood===next.mood&&snapshot.image_url===currentMedia(next.image_url);
 if(same)return old.image_url;
 const current=unpack(next.image_url),pool=[...current.photos];
 const versions=[snapshot,...prior].map(v=>{
  const {photos,...rest}=unpack(v.image_url);
  const media=photos.map(src=>{const i=pool.indexOf(src);return i>=0?i:pool.push(src)-1});
  return {...v,media,image_url:pack({...rest,photos:[]})};
 });
 return "day:1:"+JSON.stringify({...current,versions,archive:pool.slice(current.photos.length)});
}

export function publicMedia(raw:string|null){
 if(!raw)return null;
 const {noteIds,...visible}=unpack(raw);
 return pack(visible);
}
export function hasPublicContent(note:string,raw:string|null){
 const d=unpack(raw);
 return !!(note.trim()||d.updates?.some(u=>u.text.trim())||d.photos.length||d.song!==null||d.stickers.length||d.signature.trim()||d.place.trim()||d.weather.trim());
}
