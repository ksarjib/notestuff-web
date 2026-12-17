// Staged format only. Do not connect persistence before cross-device recovery is verified.
export type Context={note:string;kind:"canvas"|"title"|"chat"|"media"|"draft";record:string;epoch:number};
export type Box={version:1;iv:Uint8Array<ArrayBuffer>;bytes:ArrayBuffer};
const algorithm={name:"AES-GCM",length:256};
export function newVaultKey(){
 return crypto.subtle.generateKey(algorithm,false,["wrapKey","unwrapKey"]);
}
function params(iv:Uint8Array<ArrayBuffer>,context:Context,purpose:string){
 if(!context.note||!context.record||!Number.isSafeInteger(context.epoch)||context.epoch<1||iv.length!==12)throw Error("Invalid encryption context");
 const {note,kind,record,epoch}=context;
 const additionalData=new TextEncoder().encode(JSON.stringify(["NoteStuff",1,purpose,note,kind,record,epoch]));
 return {name:"AES-GCM",iv,additionalData,tagLength:128};
}
function verified(box:Box){
 if(box.version!==1)throw Error("Unsupported encrypted record");
 return box.iv;
}
const nonce=()=>crypto.getRandomValues(new Uint8Array(12));
function keyContext(note:string,epoch:number):Context{return {note,kind:"canvas",record:"key",epoch}}
export async function createWrappedKey(vault:CryptoKey,note:string,epoch:number):Promise<Box>{
 const temporary=await crypto.subtle.generateKey(algorithm,true,["encrypt","decrypt"]);
 const iv=nonce();
 const bytes=await crypto.subtle.wrapKey("raw",temporary,vault,params(iv,keyContext(note,epoch),"key"));
 return {version:1,iv,bytes};
}
export function openKey(vault:CryptoKey,note:string,epoch:number,box:Box){
 return crypto.subtle.unwrapKey("raw",box.bytes,vault,params(verified(box),keyContext(note,epoch),"key"),algorithm,false,["encrypt","decrypt"]);
}
export async function seal(key:CryptoKey,context:Context,data:ArrayBuffer):Promise<Box>{
 const iv=nonce();
 return {version:1,iv,bytes:await crypto.subtle.encrypt(params(iv,context,"content"),key,data)};
}
export function open(key:CryptoKey,context:Context,box:Box){
 return crypto.subtle.decrypt(params(verified(box),context,"content"),key,box.bytes);
}
