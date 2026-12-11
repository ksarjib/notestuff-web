import * as Y from "yjs";
import { supabase } from "./supabase";

export type YjsHandle = {
  doc: Y.Doc;
  objects: Y.Map<any>;
  destroy: () => void;
};

// One Y.Doc per note, synced over Supabase Realtime (WebSocket).
export function openNoteDoc(noteId: string, userId: string): YjsHandle {
  const doc = new Y.Doc();
  const objects = doc.getMap<any>("objects");
  const channel = supabase.channel(`yjs:${noteId}`, {
    config: { broadcast: { self: false } },
  });

  const onUpdate = (update: Uint8Array, origin: any) => {
    if (origin === "remote") return;
    channel.send({
      type: "broadcast",
      event: "yjs",
      payload: { update: Array.from(update), from: userId },
    });
  };
  doc.on("update", onUpdate);

  channel
    .on("broadcast", { event: "yjs" }, ({ payload }) => {
      if (!payload?.update || payload.from === userId) return;
      Y.applyUpdate(doc, new Uint8Array(payload.update), "remote");
    })
    .on("broadcast", { event: "sync" }, ({ payload }) => {
      if (payload?.from === userId) return;
      // Reply with our state so the joiner can merge
      const state = Y.encodeStateAsUpdate(doc);
      channel.send({
        type: "broadcast",
        event: "state",
        payload: { update: Array.from(state), from: userId, to: payload?.from },
      });
    })
    .on("broadcast", { event: "state" }, ({ payload }) => {
      if (!payload?.update || payload.to !== userId) return;
      Y.applyUpdate(doc, new Uint8Array(payload.update), "remote");
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        channel.send({ type: "broadcast", event: "sync", payload: { from: userId } });
      }
    });

  return {
    doc,
    objects,
    destroy: () => {
      doc.off("update", onUpdate);
      supabase.removeChannel(channel);
      doc.destroy();
    },
  };
}

export function writeObjects(map: Y.Map<any>, list: any[]) {
  map.doc?.transact(() => {
    const keep = new Set(list.map((o) => o.id));
    for (const key of Array.from(map.keys())) {
      if (!keep.has(key)) map.delete(key);
    }
    for (const obj of list) map.set(obj.id, obj);
  }, "local");
}

export function readObjects(map: Y.Map<any>): any[] {
  return Array.from(map.values());
}
