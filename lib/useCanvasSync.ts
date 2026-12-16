import type { ImageFrame } from "./imageFrames";
import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { watchNote } from "./watchNote";
import { useLivePreview } from "./useLivePreview";
import { rebase } from "./merge";

type Status = "saving" | "saved" | "idle" | "error";
type Session<T> = { edit: (items: T[]) => void; save: (title: string) => Promise<void> };

export function useCanvasSync<T extends { id: string; type: string }>(
  id: string | null | undefined, objects: T[], writable: boolean, shared: boolean,
  encode: (items: T[]) => T[], decode: (raw: unknown) => T[],
  apply: (items: T[]) => void, status: (state: Status, reason?: string) => void,
  uploads: ImageFrame[]
) {
  const [topic, setTopic] = useState("");
  const { visible, submit, frames } = useLivePreview(topic, objects, uploads);
  const active = useRef(shared);
  const refresh = useRef<() => void>(() => {});
  useEffect(() => { active.current = shared; if (shared) refresh.current(); }, [shared]);
  const session = useRef<Session<T> | null>(null);
  useEffect(() => {
    if (!id) return;
    let closed = false;
    let rendered: T[] | undefined;
    let base: T[] = [];
    let local: T[] = [];
    let version: string | null = null;
    let dirty = false;
    let room = "";
    let provisioning = false;
    let timer: ReturnType<typeof setTimeout>;
    let checkpoint: ReturnType<typeof setTimeout> | undefined;
    let queue = Promise.resolve();
    let pending = false;
    let lastTitle: string | undefined;

    function render(items: T[]) {
      rendered = items;
      apply(items);
    }
    function enqueue(work: () => Promise<void>) {
      const result = queue.then(work);
      queue = result.catch(err => { if (!closed) status("error", String(err.message ?? err)); });
      return result;
    }
    async function read() {
      const { data, error } = await supabase.from("notes").select("canvas_data,title,updated_at").eq("id", id!).single();
      if (error) throw error;
      if ((room || !active.current) && rendered && version !== null && version === data.updated_at) return;
      const raw = typeof data.canvas_data === "string" ? JSON.parse(data.canvas_data) : data.canvas_data ?? [];
      if (!Array.isArray(raw)) throw new Error("Invalid canvas");
      // A non-shape metadata entry is ignored by older canvas readers.
      const key = raw.find(row => typeof row?.liveRoom === "string" && !row.id)?.liveRoom;
      room = typeof key === "string" && /^[a-f0-9-]{36}$/.test(key) ? key : "";
      const remote = decode(raw);
      local = dirty ? rebase(base, local, remote) : remote;
      base = remote;
      version = data.updated_at;
      if (closed) return;
      setTopic(room);
      if (!rendered || JSON.stringify(encode(rendered)) !== JSON.stringify(local)) render(local);
      if (data.title !== lastTitle) {
        lastTitle = data.title;
        window.dispatchEvent(new CustomEvent("note-title", { detail: lastTitle }));
      }
      if (!dirty) status("idle");
      if (active.current && !room && writable && !provisioning && !dirty) {
        provisioning = true;
        try {
          const token = crypto.randomUUID();
          const init = supabase.from("notes").update({ updated_at: new Date(Math.max(Date.now(), version ? Date.parse(version) + 1 : 0)).toISOString(), canvas_data: [...raw, { liveRoom: token }] }).eq("id", id!);
          const check = version === null ? init.is("updated_at", null) : init.eq("updated_at", version);
          const result = await check.select("updated_at").maybeSingle();
          if (closed || result.error) return;
          if (result.data) {
            room = token;
            version = result.data.updated_at;
            setTopic(room);
            watcher.notify();
          } else {
            version = null;
            await read();
          }
        } finally { provisioning = false; }
      }
    }
    async function write(title?: string) {
      if (!rendered || !writable) throw new Error("Note is not ready for editing");
      if (!dirty && title === undefined) return;
      if (!closed) status("saving");
      for (let attempt = 0; attempt < 4; attempt++) {
        const snapshot = local;
        const token = room || crypto.randomUUID();
        const next = new Date(Math.max(Date.now(), version ? Date.parse(version) + 1 : 0)).toISOString();
        const update = supabase.from("notes").update({
          canvas_data: [...snapshot, { liveRoom: token }], updated_at: next, ...(title === undefined ? {} : { title }),
        }).eq("id", id!);
        const check = version === null ? update.is("updated_at", null) : update.eq("updated_at", version);
        const { data, error } = await check.select("updated_at").maybeSingle();
        if (error) throw error;
        if (!data) { await read(); continue; }
        base = snapshot;
        room = token;
        if (!closed) setTopic(room);
        version = data.updated_at;
        dirty = snapshot !== local;
        if (!closed) {
          watcher.notify();
          status(dirty ? "saving" : "saved");
        }
        return;
      }
      throw new Error("Write conflict or missing edit permission");
    }
    const requestRead = () => {
      if (pending || closed) return;
      pending = true;
      void enqueue(async () => {
        pending = false;
        if (closed) return;
        await read();
        if (dirty) await write();
      });
    };
    refresh.current = requestRead;
    const watcher = watchNote(id, "notes", requestRead);
    session.current = {
      edit(items) {
        if (!writable || !rendered || rendered === items) return;
        rendered = items;
        submit.current?.(base, items);
        local = encode(items);
        dirty = true;
        status("saving");
        clearTimeout(timer);
        const commit = () => {
          clearTimeout(timer);
          clearTimeout(checkpoint);
          checkpoint = undefined;
          void enqueue(() => write());
        };
        timer = setTimeout(commit, 350);
        checkpoint ??= setTimeout(commit, 2000);
      },
      save(title) { return enqueue(() => write(title)); },
    };
    const flush = () => { if (dirty) void enqueue(() => write()); };
    const background = () => { if (document.hidden) flush(); };
    document.addEventListener("visibilitychange", background);
    window.addEventListener("pagehide", flush);
    return () => {
      closed = true;
      clearTimeout(timer);
      clearTimeout(checkpoint);
      document.removeEventListener("visibilitychange", background);
      window.removeEventListener("pagehide", flush);
      flush();
      watcher.close();
      session.current = null;
    };
  }, [id, writable]);
  useEffect(() => { session.current?.edit(objects); }, [objects]);
  return { session, visible, frames };
}
