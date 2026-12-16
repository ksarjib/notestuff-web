type Post = {id:string; user_id:string; type:string; created_at:string; source_id?:string|null; content?:{date?:string}};

// My Day supports a single entry per author per UTC day. Early shares
// lacked source_id, so attach them only when the source is unambiguous.
export function groupPosts<T extends Post>(rows:T[]) {
  const day = (p:T) => p.user_id + ":" + (p.content?.date || p.created_at.slice(0,10));
  const sources = new Map<string, Set<string>>();
  for (const p of rows) {
    if (p.type !== "myday" || !p.source_id) continue;
    const ids = sources.get(day(p)) ?? new Set<string>();
    ids.add(p.source_id);
    sources.set(day(p),ids);
  }
  const groups = new Map<string,T & {postIds:string[]}>();
  for (const row of rows) {
    const ids = sources.get(day(row));
    const source = row.source_id || (ids?.size===1 ? Array.from(ids)[0] : null);
    const key = row.type !== "myday" ? "post:"+row.id :
      source ? "source:"+row.user_id+":"+source : "day:"+day(row);
    const existing = groups.get(key);
    if (!existing) groups.set(key,{...row,postIds:[row.id]});
    else {
      existing.postIds.push(row.id);
      if (!existing.source_id && row.source_id)
        groups.set(key,{...row,postIds:existing.postIds});
    }
  }
  return Array.from(groups.values());
}
