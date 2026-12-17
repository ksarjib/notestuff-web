export const emoji = ["❤️","😂","🔥","👏","😢","😮"];
export type Row = {id:string;post_id:string;user_id:string;text:string;created_at:string};
type Entry = {body:string; author:string; parent?:string} | {target:string; reaction:string};
const prefix = "NS:thread:1:";
export const encode = (entry:Entry) => prefix + JSON.stringify(entry);

export function decode(text:string):Entry {
  if (text.startsWith(prefix)) {
    try {
      const data = JSON.parse(text.slice(prefix.length));
      if (typeof data.target === "string" && (data.reaction === "" || emoji.includes(data.reaction)))
        return {target:data.target,reaction:data.reaction};
      if (typeof data.body === "string" && typeof data.author === "string")
        return {body:data.body,author:data.author,parent:typeof data.parent==="string"?data.parent:undefined};
    } catch { /* Old comments are plain text. */ }
  }
  return {body:text,author:"Member"};
}

export type Item = {id:string; author:string; user:string; body:string; parent?:string;
  children:Item[]; reactions:Map<string,string>};

// Rows arrive in database order. Only older parents are allowed, preventing cycles.
export function buildThread(rows:Row[]) {
  const nodes = new Map<string,Item>();
  const roots:Item[] = [];
  for (const row of rows) {
    const value = decode(row.text);
    if ("target" in value) {
      const node = nodes.get(value.target);
      if (value.reaction) node?.reactions.set(row.user_id,value.reaction);
      else node?.reactions.delete(row.user_id);
      continue;
    }
    const parent = value.parent ? nodes.get(value.parent) : undefined;
    const node:Item = {...value,id:row.id,user:row.user_id,children:[],reactions:new Map()};
    nodes.set(row.id,node);
    (parent?.children ?? roots).push(node);
  }
  return {roots,nodes};
}
