import { useEffect, useRef, useState } from "react";
import { readFrame, missingFrames, type ImageFrame } from "./imageFrames";
import { supabase } from "./supabase";

type Shape = { id: string; type: string };
type Patch<T> = { sender: string; seq: number; put: T[]; remove: string[] };

export function difference<T extends Shape>(base: T[], items: T[]) {
  const old = new Map(base.map(o => [o.id, o]));
  const put = items.filter(o => {
    const before = old.get(o.id);
    old.delete(o.id);
    return before !== o && JSON.stringify(before) !== JSON.stringify(o);
  });
  return { put, remove: Array.from(old.keys()) };
}

// Previews are visual only. Never feed a peer's speculative changes into autosave.
export function useLivePreview<T extends Shape>(room: string, items: T[], uploads: ImageFrame[]) {
  const [remoteFrames,setRemoteFrames] = useState(new Map<string,ImageFrame>());
  const announce = useRef<((frames:ImageFrame[])=>void) | null>(null);
  const [peers, setPeers] = useState(new Map<string, Patch<T>>());
  const submit = useRef<((base: T[], current: T[]) => void) | null>(null);
  useEffect(() => {
    if (!room) return;
    const sender = crypto.randomUUID();
    const channel = supabase.channel("ink:" + room);
    const expiry = new Map<string, ReturnType<typeof setTimeout>>();
    const seen = new Map<string, number>();
    let ready = false;
    let closed = false;
    let seq = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let latest: { base: T[]; current: T[] } | undefined;
    function forget(key: string) {
      setPeers(prev => { const next = new Map(prev); next.delete(key); return next; });
      expiry.delete(key);
    }
    function flush() {
      timer = undefined;
      if (!ready || !latest || closed) return;
      const patch = difference(latest.base, latest.current);
      latest = undefined;
      const payload = { sender, seq: ++seq, ...patch };
      if (JSON.stringify(payload).length < 160000)
        void channel.send({ type: "broadcast", event: "preview", payload });
    }
    submit.current = (base, current) => {
      latest = { base, current };
      if (!timer) timer = setTimeout(flush, 40);
    };
    const deadlines = new Map<string,ReturnType<typeof setTimeout>>();
    let outgoing:ImageFrame[] = [];
    const sendFrames = () => {
      if (ready && !closed && outgoing.length)
        void channel.send({type:"broadcast",event:"upload",payload:{frames:outgoing}});
    };
    announce.current = frames => {
      outgoing = frames;
      sendFrames();
    };
    // Refresh long uploads and cover peers joining while a file is in flight.
    const heartbeat = setInterval(sendFrames,2000);
    channel.on("broadcast",{event:"upload"},({payload})=>{
      if (closed || !Array.isArray(payload?.frames)) return;
      for (const raw of payload.frames.slice(0,20)) {
        const frame=readFrame(raw);
        if (!frame) continue;
        clearTimeout(deadlines.get(frame.id));
        setRemoteFrames(prev=>new Map(prev).set(frame.id,frame));
        deadlines.set(frame.id,setTimeout(()=>{
          deadlines.delete(frame.id);
          setRemoteFrames(prev=>{const next=new Map(prev); next.delete(frame.id); return next;});
        },9000));
      }
    });
    channel.on("broadcast", { event: "preview" }, ({ payload }) => {
      if (closed || !payload || payload.sender === sender ||
          typeof payload.sender !== "string" || !Number.isSafeInteger(payload.seq) ||
          payload.seq <= (seen.get(payload.sender) ?? 0) ||
          !Array.isArray(payload.put) || !Array.isArray(payload.remove) ||
          !payload.put.every((o: T) => o && typeof o.id === "string" && typeof o.type === "string")) return;
      const key = payload.sender;
      seen.set(key, payload.seq);
      clearTimeout(expiry.get(key));
      if (!payload.put.length && !payload.remove.length) { forget(key); return; }
      setPeers(prev => new Map(prev).set(key, payload));
      expiry.set(key, setTimeout(() => forget(key), 2200));
    }).subscribe(status => { ready = status === "SUBSCRIBED"; if (ready && !timer) flush(); if (ready) sendFrames(); });
    return () => {
      closed = true;
      clearInterval(heartbeat);
      announce.current=null;
      deadlines.forEach(t=>clearTimeout(t));
      setRemoteFrames(new Map());
      submit.current = null;
      clearTimeout(timer);
      expiry.forEach(t => clearTimeout(t));
      setPeers(new Map());
      void supabase.removeChannel(channel);
    };
  }, [room]);
  useEffect(()=>{ announce.current?.(uploads); },[uploads,room]);
  useEffect(()=>{
    if (!remoteFrames.size || !items.some(o=>remoteFrames.has(o.id))) return;
    setRemoteFrames(prev=>{
      const next=new Map(prev);
      for(const obj of items) next.delete(obj.id);
      return next;
    });
  }, [items,remoteFrames]);
  const visible = new Map<string, T>(items.map(item => [item.id, item]));
  for (const patch of peers.values()) {
    for (const id of patch.remove) visible.delete(id);
    for (const item of patch.put) visible.set(item.id, item);
  }
  const rendered=Array.from(visible.values());
  const frames=missingFrames([...uploads,...remoteFrames.values()],rendered);
  return {visible:rendered,submit,frames};
}
