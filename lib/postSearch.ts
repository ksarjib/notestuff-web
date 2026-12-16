export type Filter={query:string;period:"all"|"day"|"week"|"month"|"year";date:string};
export function localDay(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
export const initialFilter=():Filter=>({query:"",period:"all",date:localDay()});
export function week(date:string){
 const d=new Date(date+"T12:00:00");
 d.setDate(d.getDate()-(d.getDay()+6)%7);
 const first=localDay(d);
 d.setDate(d.getDate()+6);
 return [first,localDay(d)];
}
export function matches(f:Filter,date:string,fields:unknown[]){
 const q=f.query.trim().toLowerCase();
 if(q&&!fields.some(v=>typeof v==="string"&&v.toLowerCase().includes(q)))return false;
 if(f.period==="all"||!f.date)return true;
 if(f.period==="week"){
  const [first,last]=week(f.date);
  return date>=first&&date<=last;
 }
 return date.startsWith(f.date.slice(0,f.period==="year"?4:f.period==="month"?7:10));
}
