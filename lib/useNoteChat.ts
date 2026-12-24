import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { watchNote } from "./watchNote";
import { mergeMessages } from "./merge";

type Message = { senderId?: string; id: string; from: string; time: string; text: string; image?: string | null; created?: string };
type Row = { user_id: string; id: string; author_name: string; created_at: string; text: string; image_url?: string };
function message(row: Row): Message {
  return { senderId:row.user_id, id: row.id, from: row.author_name || "Someone", text: row.text, image: row.image_url,
    created: row.created_at, time: new Date(row.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
}

export function useNoteChat(id?: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatError, fail] = useState("");
  const live = useRef<ReturnType<typeof watchNote> | null>(null);
  const sending = useRef(false);
  useEffect(() => {
    setMessages([]);
    fail("");
    if (!id) return;
    let closed = false;
    let cursor: string | undefined;
    let running = false;
    let again = false;
    async function refresh() {
      if (running) { again = true; return; }
      running = true;
      try {
        do {
          again = false;
          let query = supabase.from("note_messages").select("*").eq("note_id", id!)
            .order("created_at").order("id").limit(500);
          if (cursor) query = query.gte("created_at", cursor);
          const { data, error } = await query;
          if (closed) return;
          if (error) { fail(error.message); return; }
          if (data?.length) {
            const end = data[data.length - 1].created_at;
            again ||= data.length === 500 && cursor !== end;
            cursor = end;
            setMessages(prev => mergeMessages(prev, data.map(message)).sort((a,b) =>
              (a.created ?? "").localeCompare(b.created ?? "")));
          }
        } while (again && !closed);
      } finally { running = false; }
    }
    const watcher = watchNote(id, "note_messages", refresh);
    live.current = watcher;
    return () => { closed = true; watcher.close(); live.current = null; };
  }, [id]);

  async function post(row: { note_id: string; user_id: string; author_name: string; text: string; image_url?: string }) {
    const watcher = live.current;
    if (!watcher || sending.current || row.note_id !== id) return false;
    sending.current = true;
    try {
      const { data, error } = await supabase.from("note_messages").insert(row).select().single();
      if (watcher !== live.current) return false;
      if (error) { fail(error.message); return false; }
      fail("");
      setMessages(prev => mergeMessages(prev, [message(data)]));
      watcher.notify();
      return true;
    } finally { sending.current = false; }
  }
  return { messages, setMessages, post, chatError };
}
