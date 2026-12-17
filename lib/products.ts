export type Product="combined"|"notes"|"myday";
export const products={
 combined:{name:"NoteStuff",home:"myday",path:"",description:"My Day · Social · My Notes"},
 notes:{name:"NoteStuff",home:"notes",path:"/notes",description:"Notes, diagrams and live collaboration"},
 myday:{name:"My Day",home:"myday",path:"/myday",description:"A daily journal for you and your friends"}
} as const;
export const configuredProduct:Product=process.env.NEXT_PUBLIC_NOTESTUFF_PRODUCT==="notes"?"notes":process.env.NEXT_PUBLIC_NOTESTUFF_PRODUCT==="myday"?"myday":"combined";
export function demoPath(path:string){
 return /^\/(?:notes\/|myday\/)?demo\/?$/.test(path);
}
export function noteLink(path:string,id:string,access?:"read"|"write"){
 const prefix=path.startsWith("/myday")||path.startsWith("/notes")?"/notes":"";
 const params=new URLSearchParams({note:id});
 if(access)params.set("access",access);
 return prefix+(demoPath(path)?"/demo":prefix?"":"/")+"?"+params;
}
