type Item = { id: string };

// Apply only local changes since the common snapshot. A deletion wins
// over a stale edit. Sticky fields merge independently. Same-field conflicts favor the local writer.
export function rebase<T extends Item>(base: T[], local: T[], remote: T[]): T[] {
  const original = new Map(base.map(o => [o.id, o]));
  const mine = new Map(local.map(o => [o.id, o]));
  const theirs = new Map(remote.map(o => [o.id, o]));
  const kept = remote.filter(o => !original.has(o.id) || mine.has(o.id)).map(o => {
    const edit = mine.get(o.id);
    const prior = original.get(o.id);
    if (edit && prior && "type" in prior && (prior.type === "sticky" || prior.type === "mermaid" || prior.type === "flowchart") &&
        "type" in edit && edit.type === prior.type && "type" in o && o.type === prior.type) {
      const merged = {...o};
      for (const key of Object.keys(edit) as (keyof T)[]) {
        if (edit[key] !== prior[key]) merged[key] = edit[key];
      }
      return merged;
    }
    return edit && JSON.stringify(original.get(o.id)) !== JSON.stringify(edit) ? edit : o;
  });
  const added = local.filter(o => !original.has(o.id) && !theirs.has(o.id));
  const order = (list: T[]) => JSON.stringify(list.filter(o => original.has(o.id) && mine.has(o.id)).map(o => o.id));
  if (order(base) === order(local)) return [...kept, ...added];
  const resolved = new Map([...kept, ...added].map(o => [o.id, o]));
  return [...local.flatMap(o => resolved.get(o.id) ?? []), ...kept.filter(o => !mine.has(o.id))];
}

export function mergeMessages<T extends Item>(previous: T[], incoming: T[]) {
  const unique = new Map(previous.map(m => [m.id, m]));
  for (const m of incoming) unique.set(m.id, m);
  return Array.from(unique.values());
}
