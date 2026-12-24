import {test,expect} from "vitest";
import {newVaultKey,createWrappedKey,openKey,seal,open,type Context} from "../lib/notes/envelope";
test("note keys and ciphertext are bound to the correct vault, note, epoch and record",async()=>{
 const vault=await newVaultKey(),wrapped=await createWrappedKey(vault,"a",1);
 const key=await openKey(vault,"a",1,wrapped);
 expect(key.extractable).toBe(false);
 await expect(openKey(await newVaultKey(),"a",1,wrapped)).rejects.toThrow();
 await expect(openKey(vault,"b",1,wrapped)).rejects.toThrow();
 await expect(openKey(vault,"a",2,wrapped)).rejects.toThrow();
 const context:Context={note:"a",record:"1",kind:"canvas",epoch:1};
 const bytes=new TextEncoder().encode("A private note 🌻").buffer;
 const box=await seal(key,context,bytes);
 expect((await seal(key,context,bytes)).iv).not.toEqual(box.iv);
 expect(new TextDecoder().decode(await open(key,context,box))).toBe("A private note 🌻");
 await expect(open(key,{...context,record:"2"},box)).rejects.toThrow();
 await expect(open(key,{...context,kind:"chat"},box)).rejects.toThrow();
 new Uint8Array(box.bytes)[0]^=1;
 await expect(open(key,context,box)).rejects.toThrow();
});