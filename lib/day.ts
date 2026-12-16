export const moods=["Happy","Sad","Peaceful","Creative","Focused","Romantic","Energetic","Reflective"] as const;
export const tracks=[
 ["Sunbeam","Weekend Ride"],["Blue Hour","Fading Lights"],["Still Water","Slow Clouds"],["Paper Planes","New Ink"],
 ["Clear Lines","Quiet Drive"],["First Dance","Rose Window"],["Fast Lane","Pulse"],["After Rain","Old Letters"]
].flatMap((pair,i)=>pair.map((name,j)=>({name,mood:moods[i],id:i*2+j})));
export type Sticker={icon:string;x:number;y:number};
export type Extras={photos:string[];stickers:Sticker[];song:number|null;signature:string;place:string;weather:string};
export const emptyDay=():Extras=>({photos:[],stickers:[],song:null,signature:"",place:"",weather:""});
export function unpack(raw?:string|null):Extras{
 const blank=emptyDay();
 if(!raw)return blank;
 if(!raw.startsWith("day:1:"))return {...blank,photos:[raw]};
 try{
  const d=JSON.parse(raw.slice(6));
  const str=(x:unknown)=>typeof x==="string"?x:"";
  return {photos:Array.isArray(d.photos)?d.photos.filter((p:unknown)=>str(p).match(/^(https?:\/\/|data:image\/)/i)).slice(0,8):[],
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
