import { supabase } from "./supabase";

// Broadcast invalidations only. Fetch content through the normal table policies.
export function watchNote(id: string, kind: "notes" | "note_messages", refresh: () => void) {
  const channel = supabase.channel("changes:" + kind + ":" + id);
  const canvas = kind === "notes";
  channel.on("broadcast", { event: "changed" }, refresh)
    .on("postgres_changes", {
      event: "*", schema: "public", table: kind,
      filter: (canvas ? "id" : "note_id") + "=eq." + id,
    }, refresh)
    .subscribe(status => { if (status === "SUBSCRIBED") refresh(); });
  const visible = () => { if (!document.hidden) refresh(); };
  const timer = window.setInterval(visible, 4000);
  window.addEventListener("online", visible);
  document.addEventListener("visibilitychange", visible);
  refresh();
  return {
    notify: () => { void channel.send({ type: "broadcast", event: "changed", payload: {} }); },
    close() {
      clearInterval(timer);
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
      void supabase.removeChannel(channel);
    },
  };
}
