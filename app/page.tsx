"use client";

import { useState, useEffect } from "react";
import Canvas from "@/components/Canvas";
import { Menu, X, LogOut, Download, Trash2, FilePlus, FolderOpen, ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabase";

type NoteSummary = { id: string; title: string; updated_at: string; canvas_data?: any };

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [view, setView] = useState<"canvas" | "notes">("canvas");
  const [currentNoteId, setCurrentNoteId] = useState<string | null>(null);
  const [saveTitle, setSaveTitle] = useState("Untitled Note");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    const checkSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        setUser(data.session.user.email?.split("@")[0] || data.session.user.email || "");
        setUserId(data.session.user.id);
        setIsLoggedIn(true);
      }
      setLoading(false);
    };
    checkSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user.email?.split("@")[0] || session.user.email || "");
        setUserId(session.user.id);
        setIsLoggedIn(true);
      } else {
        setIsLoggedIn(false);
        setUser("");
        setUserId(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const onSaved = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.id) {
        setCurrentNoteId(detail.id);
        if (detail.title) setSaveTitle(detail.title);
      }
    };
    window.addEventListener("note-saved", onSaved);
    return () => window.removeEventListener("note-saved", onSaved);
  }, []);

  useEffect(() => {
    if (!isLoggedIn || !userId) return;
    const params = new URLSearchParams(window.location.search);
    const noteId = params.get("note");
    if (noteId) {
      setCurrentNoteId(noteId);
      setView("canvas");
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("load-note", { detail: noteId }));
      }, 300);
    }
  }, [isLoggedIn, userId]);

  const loadNotesList = async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from("notes")
      .select("id, title, updated_at, canvas_data")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });
    if (!error && data) setNotes(data);
  };

  const saveCurrentAsDraft = async () => {
    if (!userId) return;
    // Only draft if there's real content beyond the default placeholder
    window.dispatchEvent(new CustomEvent("save-draft", { detail: { title: saveTitle.trim() || "Draft" } }));
  };

  const handleNewNote = async () => {
    // Ask canvas if there's meaningful content before drafting
    window.dispatchEvent(new CustomEvent("check-and-draft", { detail: { title: saveTitle } }));
    setCurrentNoteId(null);
    setSaveTitle("Untitled Note");
    setHasUnsavedChanges(false);
    setView("canvas");
    setMenuOpen(false);
    window.dispatchEvent(new CustomEvent("new-note"));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const email = username.includes("@") ? username : `${username}@notestuff.app`;
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (signInError) setError(signInError.message);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    const email = username.includes("@") ? username : `${username}@notestuff.app`;
    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: "https://notestuff-ksarjibs-projects.vercel.app" },
    });
    setLoading(false);
    if (signUpError) {
      setError(signUpError.message);
    } else {
      setIsRegistering(false);
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) setError("Account created. Please sign in.");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setMenuOpen(false);
    setUsername("");
    setPassword("");
    setConfirmPassword("");
    setNotes([]);
    setCurrentNoteId(null);
    setView("canvas");
  };

  if (loading && !isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50">
        <div className="text-zinc-500">Loading…</div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-100 to-zinc-200 dark:from-zinc-900 dark:to-zinc-950 p-4">
        <div className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 p-8">
          <div className="text-center mb-8">
            <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-blue-600 flex items-center justify-center text-white text-2xl font-bold">N</div>
            <h1 className="text-2xl font-semibold">NoteStuff</h1>
            <p className="text-sm text-zinc-500 mt-1">{isRegistering ? "Create an account" : "Sign in to continue"}</p>
          </div>
          {error && <div className="mb-4 text-sm text-red-600 bg-red-50 dark:bg-red-950/30 px-3 py-2 rounded-lg">{error}</div>}
          <form onSubmit={isRegistering ? handleRegister : handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Username or Email</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="username or email" required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Enter password" required />
            </div>
            {isRegistering && (
              <div>
                <label className="block text-sm font-medium mb-1">Confirm Password</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Confirm password" required />
              </div>
            )}
            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium transition">
              {loading ? "Please wait…" : isRegistering ? "Create account" : "Sign in"}
            </button>
          </form>
          <button type="button" onClick={() => { setIsRegistering(!isRegistering); setError(""); setConfirmPassword(""); }} className="w-full mt-4 text-sm text-blue-600 hover:underline">
            {isRegistering ? "Already have an account? Sign in" : "Need an account? Register"}
          </button>
          <p className="text-xs text-center text-zinc-400 mt-6">Powered by Supabase</p>
        </div>
      </div>
    );
  }

  if (view === "notes") {
    return (
      <div className="flex flex-col h-[100dvh] bg-zinc-50 dark:bg-zinc-950">
        <header className="flex items-center gap-3 px-4 py-3 border-b bg-white dark:bg-zinc-900 shrink-0">
          <button onClick={() => setView("canvas")} className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-lg font-semibold">My Notes</h1>
        </header>
        <main className="flex-1 overflow-auto p-6">
          {notes.length === 0 && (
            <div className="text-center text-zinc-500 py-20">No saved notes yet. Create one from the canvas.</div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {notes.map((n) => (
              <button
                key={n.id}
                onClick={() => {
                  setCurrentNoteId(n.id);
                  setSaveTitle(n.title || "Untitled");
                  setView("canvas");
                  window.dispatchEvent(new CustomEvent("load-note", { detail: n.id }));
                }}
                className="group bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition text-left"
              >
                <div className="aspect-[4/3] bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400 text-xs">
                  {n.canvas_data?.length ? `${n.canvas_data.length} items` : "Empty"}
                </div>
                <div className="p-3">
                  <div className="font-medium text-sm truncate">{n.title || "Untitled"}</div>
                  <div className="text-xs text-zinc-400 mt-1">{new Date(n.updated_at).toLocaleDateString()}</div>
                </div>
              </button>
            ))}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="flex items-center justify-between px-4 py-3 border-b bg-white dark:bg-zinc-900 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => setMenuOpen(true)} className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <Menu size={20} />
          </button>
          <h1 className="text-lg font-semibold">NoteStuff</h1>
          <input
            value={saveTitle}
            onChange={(e) => { setSaveTitle(e.target.value); setHasUnsavedChanges(true); }}
            className="ml-4 px-2 py-1 text-sm border rounded-md bg-transparent w-48"
            placeholder="Note title"
          />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setView("notes"); loadNotesList(); }} className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800" title="My Notes">
            <FolderOpen size={18} />
          </button>
          <div className="text-sm text-zinc-500">Hi, {user}</div>
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
          <div className="relative w-72 max-w-[80vw] h-full bg-white dark:bg-zinc-900 shadow-xl flex flex-col">
            <div className="flex items-center justify-between p-4 border-b">
              <span className="font-semibold">Menu</span>
              <button onClick={() => setMenuOpen(false)} className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><X size={18} /></button>
            </div>
            <div className="flex-1 p-3 space-y-1">
              <button onClick={handleNewNote} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                <FilePlus size={18} /> New Note
              </button>
              <button onClick={() => { setView("notes"); setMenuOpen(false); loadNotesList(); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                <FolderOpen size={18} /> My Notes
              </button>
              <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"><Download size={18} /> Snapshot</button>
              <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"><Trash2 size={18} /> Clear Canvas</button>
            </div>
            <div className="p-3 border-t">
              <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 text-left">
                <LogOut size={18} /> Log out
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 overflow-hidden">
        <Canvas
          userId={userId}
          currentNoteId={currentNoteId}
          title={saveTitle}
          onSaved={loadNotesList}
          onChange={() => setHasUnsavedChanges(true)}
        />
      </main>
    </div>
  );
}
