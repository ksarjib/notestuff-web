import { useEffect, useRef } from "react";
import { supabase } from "./supabase";
import { watchNote } from "./watchNote";
import { rebase } from "./merge";

type Status = "saving" | "saved" | "idle" | "error";
type Session<T> = { edit: (items: T[]) => void; save: (title: string) => Promise<void> };

export function useCanvasSync<T extends { id: string }>(
  id: string | null | undefined, objects: T[], writable: boolean,
  encode: (items: T[]) => T[], decode: (raw: unknown) => T[],
  apply: (items: T[]) => void, status: (state: Status, reason?: string) => void
) {
  const session = useRef<Session<T> | null>(null);
  useEffect(() => {
    if (!id) return;
    let closed = false;
    let rendered: T[] | undefined;
    let base: T[] = [];
    let local: T[] = [];
    let version: string | null = null;
    let dirty = false;
    let timer: ReturnType<typeof setTimeout>;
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
      if (rendered && version !== null && version === data.updated_at) return;
      const raw = typeof data.canvas_data === "string" ? JSON.parse(data.canvas_data) : data.canvas_data ?? [];
      if (!Array.isArray(raw)) throw new Error("Invalid canvas");
      const remote = decode(raw);
      local = dirty ? rebase(base, local, remote) : remote;
      base = remote;
      version = data.updated_at;
      if (closed) return;
      if (!rendered || JSON.stringify(encode(rendered)) !== JSON.stringify(local)) render(local);
      if (data.title !== lastTitle) {
        lastTitle = data.title;
        window.dispatchEvent(new CustomEvent("note-title", { detail: lastTitle }));
      }
      if (!dirty) status("idle");
    }
    async function write(title?: string) {
      if (!rendered || !writable) throw new Error("Note is not ready for editing");
      if (!dirty && title === undefined) return;
      if (!closed) status("saving");
      for (let attempt = 0; attempt < 4; attempt++) {
        const snapshot = local;
        const next = new Date(Math.max(Date.now(), version ? Date.parse(version) + 1 : 0)).toISOString();
        const update = supabase.from("notes").update({
          canvas_data: snapshot, updated_at: next, ...(title === undefined ? {} : { title }),
        }).eq("id", id!);
        const check = version === null ? update.is("updated_at", null) : update.eq("updated_at", version);
        const { data, error } = await check.select("updated_at").maybeSingle();
        if (error) throw error;
        if (!data) { await read(); continue; }
        base = snapshot;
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
    const watcher = watchNote(id, "notes", () => {
      if (pending || closed) return;
      pending = true;
      void enqueue(async () => {
        pending = false;
        if (closed) return;
        await read();
        if (dirty) await write();
      });
    });
    session.current = {
      edit(items) {
        if (!writable || !rendered || rendered === items) return;
        rendered = items;
        local = encode(items);
        dirty = true;
        status("saving");
        clearTimeout(timer);
        timer = setTimeout(() => void enqueue(() => write()), 120);
      },
      save(title) { return enqueue(() => write(title)); },
    };
    const flush = () => { if (dirty) void enqueue(() => write()); };
    window.addEventListener("pagehide", flush);
    return () => {
      closed = true;
      clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
      flush();
      watcher.close();
      session.current = null;
    };
  }, [id, writable]);
  useEffect(() => { session.current?.edit(objects); }, [objects]);
  return session;
}
