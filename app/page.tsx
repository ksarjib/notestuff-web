"use client";

import { useState, useEffect } from "react";
import Canvas from "@/components/Canvas";
import { Menu, X, LogOut, Download, Trash2, FilePlus, FolderOpen, ArrowLeft, StickyNote, Sun, Users, Settings, User, Heart, MessageCircle, Share2, Camera, Smile, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";

type NoteSummary = { id: string; title: string; updated_at: string; canvas_data?: any };
type Space = "notes" | "myday" | "social";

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
  const [space, setSpace] = useState<Space>("notes");
  const [currentNoteId, setCurrentNoteId] = useState<string | null>(null);
  const [saveTitle, setSaveTitle] = useState("Untitled Note");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // My Day state (placeholders)
  const [mood, setMood] = useState("creative");
  const [dayNote, setDayNote] = useState("Built the NoteStuff canvas architecture today. Feeling in the zone! ✨");
  const [shareToSocial, setShareToSocial] = useState(false);
  const [postcardTemplate, setPostcardTemplate] = useState<"vintage" | "pastel" | "retro" | "minimal">("pastel");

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
      setSpace("notes");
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
    window.dispatchEvent(new CustomEvent("save-draft", { detail: { title: saveTitle.trim() || "Draft" } }));
  };

  const handleNewNote = async () => {
    window.dispatchEvent(new CustomEvent("check-and-draft", { detail: { title: saveTitle } }));
    setCurrentNoteId(null);
    setSaveTitle("Untitled Note");
    setHasUnsavedChanges(false);
    setView("canvas");
    setSpace("notes");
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
    setSpace("notes");
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="text-zinc-400">Loading…</div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-zinc-950 dark:to-zinc-900 p-4">
        <div className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl shadow-xl p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-600 text-white mb-3">
              <StickyNote size={24} />
            </div>
            <h1 className="text-2xl font-bold text-indigo-600">NoteStuff</h1>
            <p className="text-sm text-zinc-500 mt-1">Notes · My Day · Social</p>
          </div>
          <form onSubmit={isRegistering ? handleRegister : handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Email or username</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="you@example.com" required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="••••••••" required />
            </div>
            {isRegistering && (
              <div>
                <label className="block text-sm font-medium mb-1">Confirm Password</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Confirm password" required />
              </div>
            )}
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium transition">
              {loading ? "Please wait…" : isRegistering ? "Create account" : "Sign in"}
            </button>
          </form>
          <button type="button" onClick={() => { setIsRegistering(!isRegistering); setError(""); setConfirmPassword(""); }} className="w-full mt-4 text-sm text-indigo-600 hover:underline">
            {isRegistering ? "Already have an account? Sign in" : "Need an account? Register"}
          </button>
        </div>
      </div>
    );
  }

  const spaces = [
    { id: "notes" as Space, label: "Notes", icon: StickyNote },
    { id: "myday" as Space, label: "My Day", icon: Sun },
    { id: "social" as Space, label: "Social", icon: Users },
  ];

  return (
    <div className="flex h-[100dvh] bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r bg-white dark:bg-zinc-900 shrink-0">
        <div className="flex items-center gap-2 px-5 py-4 border-b">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
            <StickyNote size={18} />
          </div>
          <span className="font-bold text-lg text-indigo-600">NoteStuff</span>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {spaces.map((s) => {
            const Icon = s.icon;
            const active = space === s.id;
            return (
              <button
                key={s.id}
                onClick={() => { setSpace(s.id); if (s.id === "notes") setView("canvas"); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition ${active ? "bg-indigo-600 text-white" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"}`}
              >
                <Icon size={18} />
                {s.label}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t space-y-1">
          <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm text-zinc-600 dark:text-zinc-400">
            <Settings size={16} /> Settings
          </button>
          <div className="flex items-center gap-2 px-3 py-2 text-sm">
            <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center">
              <User size={14} className="text-indigo-600" />
            </div>
            <span className="truncate">{user}</span>
          </div>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 text-sm">
            <LogOut size={16} /> Log out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="flex items-center justify-between px-4 py-3 border-b bg-white dark:bg-zinc-900 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setMenuOpen(true)} className="md:hidden p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <Menu size={20} />
            </button>
            {space === "notes" && view === "notes" && (
              <button onClick={() => setView("canvas")} className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <ArrowLeft size={18} />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="font-semibold truncate">
                {space === "notes" ? (view === "notes" ? "My Notes" : saveTitle) : space === "myday" ? "My Day" : "Social"}
              </h1>
              {space === "notes" && view === "canvas" && (
                <p className="text-xs text-zinc-500">Notes / Canvas</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {space === "notes" && view === "canvas" && (
              <>
                <button onClick={handleNewNote} className="hidden sm:flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-300">
                  <FilePlus size={14} /> New
                </button>
                <button onClick={() => { setView("notes"); loadNotesList(); }} className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800" title="My Notes">
                  <FolderOpen size={18} />
                </button>
              </>
            )}
            <div className="hidden sm:block text-sm text-zinc-500">{user}</div>
          </div>
        </header>

        {/* Mobile menu overlay */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
            <div className="relative w-72 max-w-[80vw] h-full bg-white dark:bg-zinc-900 shadow-xl flex flex-col">
              <div className="flex items-center justify-between p-4 border-b">
                <span className="font-semibold">Menu</span>
                <button onClick={() => setMenuOpen(false)} className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><X size={18} /></button>
              </div>
              <div className="flex-1 p-3 space-y-1">
                {spaces.map((s) => {
                  const Icon = s.icon;
                  return (
                    <button key={s.id} onClick={() => { setSpace(s.id); setMenuOpen(false); if (s.id === "notes") setView("canvas"); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                      <Icon size={18} /> {s.label}
                    </button>
                  );
                })}
                <div className="border-t my-2" />
                <button onClick={handleNewNote} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                  <FilePlus size={18} /> New Note
                </button>
                <button onClick={() => { setView("notes"); setSpace("notes"); setMenuOpen(false); loadNotesList(); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                  <FolderOpen size={18} /> My Notes
                </button>
              </div>
              <div className="p-3 border-t">
                <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 text-left">
                  <LogOut size={18} /> Log out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Content area */}
        <main className="flex-1 overflow-hidden relative">
          {space === "notes" && view === "notes" && (
            <div className="h-full overflow-auto p-6">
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
                      setSpace("notes");
                      window.dispatchEvent(new CustomEvent("load-note", { detail: n.id }));
                    }}
                    className="group bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition text-left"
                  >
                    <div className="aspect-[4/3] bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400 text-xs">
                      Canvas
                    </div>
                    <div className="p-3">
                      <div className="font-medium text-sm truncate">{n.title || "Untitled"}</div>
                      <div className="text-xs text-zinc-500 mt-1">{new Date(n.updated_at).toLocaleDateString()}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {space === "notes" && view === "canvas" && (
            <Canvas
              userId={userId}
              currentNoteId={currentNoteId}
              title={saveTitle}
              onSaved={loadNotesList}
              onChange={() => setHasUnsavedChanges(true)}
            />
          )}

          {space === "myday" && (
            <div className="h-full overflow-auto bg-zinc-100 dark:bg-zinc-950 flex justify-center p-4 md:p-8">
              <div className="w-full max-w-[390px]">
                {/* Phone-like frame */}
                <div className="bg-white dark:bg-zinc-900 rounded-[2.5rem] shadow-2xl border-8 border-zinc-900 overflow-hidden">
                  {/* Status bar */}
                  <div className="flex items-center justify-between px-6 py-2 text-xs bg-white dark:bg-zinc-900">
                    <span>9:41</span>
                    <div className="flex gap-1">
                      <span>📶</span><span>🔋</span>
                    </div>
                  </div>

                  {/* Header */}
                  <div className="px-5 pt-2 pb-3 border-b">
                    <p className="text-[11px] text-zinc-500">My Day · {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                    <h2 className="text-xl font-bold tracking-tight">Fancy Daily Postcard</h2>
                  </div>

                  {/* Mood */}
                  <div className="px-5 py-3">
                    <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">How are you feeling today?</p>
                    <div className="flex gap-2">
                      {[
                        { id: "creative", label: "✨ Creative" },
                        { id: "focused", label: "🎯 Focused" },
                        { id: "peaceful", label: "🌿 Peaceful" },
                      ].map((m) => (
                        <button
                          key={m.id}
                          onClick={() => setMood(m.id)}
                          className={`px-3 py-1 rounded-full text-[11px] border transition ${
                            mood === m.id
                              ? "bg-indigo-50 border-indigo-300 text-indigo-700 dark:bg-indigo-900/40 dark:border-indigo-600 dark:text-indigo-300"
                              : "bg-zinc-50 border-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:border-zinc-700"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Photo + Note — template styled */}
                  <div className={`mx-4 mb-3 rounded-2xl overflow-hidden border-2 transition ${
                    postcardTemplate === "vintage" ? "bg-amber-50 border-amber-300" :
                    postcardTemplate === "pastel" ? "bg-pink-50 border-pink-200" :
                    postcardTemplate === "retro" ? "bg-orange-50 border-orange-300" :
                    "bg-white border-zinc-200"
                  }`}>
                    <div className="aspect-[4/3] relative bg-zinc-200">
                      <img
                        src="https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&q=80"
                        alt="Cozy workspace"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-2 right-2 bg-black/50 text-white text-[10px] px-2 py-0.5 rounded-full">
                        Tap to change
                      </div>
                    </div>
                    <div className="px-4 py-3">
                      <textarea
                        value={dayNote}
                        onChange={(e) => setDayNote(e.target.value)}
                        className={`w-full text-[15px] leading-relaxed bg-transparent resize-none outline-none min-h-[72px] font-medium ${
                          postcardTemplate === "vintage" ? "text-amber-900" :
                          postcardTemplate === "pastel" ? "text-pink-900" :
                          postcardTemplate === "retro" ? "text-orange-900" :
                          "text-zinc-900 dark:text-zinc-100"
                        }`}
                        placeholder="Write about your day..."
                      />
                      <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500">
                        <span className="text-amber-500">✨</span>
                        <span>Creative & Inspired · 72°F</span>
                      </div>
                    </div>
                  </div>

                  {/* Share toggle */}
                  <div className="mx-5 mb-3 px-4 py-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 flex items-center justify-between">
                    <span className="text-sm font-medium">Share to Social Feed</span>
                    <button
                      onClick={() => setShareToSocial(!shareToSocial)}
                      className={`relative w-12 h-7 rounded-full transition ${shareToSocial ? "bg-indigo-600" : "bg-zinc-300 dark:bg-zinc-600"}`}
                    >
                      <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${shareToSocial ? "translate-x-5" : ""}`} />
                    </button>
                  </div>

                  {/* Styling presets */}
                  <div className="px-5 pb-6">
                    <p className="text-[11px] text-zinc-500 mb-2">Postcard templates</p>
                    <div className="flex gap-2">
                      {([
                        { id: "vintage", name: "Vintage", color: "bg-amber-200", border: "border-amber-400" },
                        { id: "pastel", name: "Pastel", color: "bg-pink-200", border: "border-pink-300" },
                        { id: "retro", name: "Retro", color: "bg-orange-200", border: "border-orange-400" },
                        { id: "minimal", name: "Minimal", color: "bg-zinc-200", border: "border-zinc-400" },
                      ] as const).map((t) => (
                        <button
                          key={t.id}
                          onClick={() => setPostcardTemplate(t.id)}
                          className={`flex flex-col items-center gap-1 p-1 rounded-lg transition ${postcardTemplate === t.id ? "ring-2 ring-indigo-500" : ""}`}
                        >
                          <div className={`w-12 h-8 rounded-lg ${t.color} border-2 ${t.border}`} />
                          <span className="text-[10px] text-zinc-500">{t.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="text-center text-[11px] text-zinc-400 mt-3">My Day is a design preview — persistence & AI stories coming later.</p>
              </div>
            </div>
          )}

          {space === "social" && (
            <div className="h-full overflow-auto p-4 md:p-6">
              <div className="max-w-lg mx-auto">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold">Friends Feed</h2>
                  <button className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"><Plus size={20} /></button>
                </div>
                <div className="relative mb-4">
                  <input type="text" placeholder="Search" className="w-full pl-9 pr-3 py-2 rounded-full border bg-white dark:bg-zinc-900 text-sm" />
                  <span className="absolute left-3 top-2.5 text-zinc-400"><svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="7" cy="7" r="5"/><path d="M12 12l3 3"/></svg></span>
                </div>

                {/* Sample posts */}
                <div className="space-y-4">
                  <div className="bg-white dark:bg-zinc-900 rounded-xl border p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-600 font-medium">S</div>
                      <div>
                        <div className="font-medium text-sm">Sarjib Karki</div>
                        <div className="text-xs text-zinc-500">Shared from My Day · 1h ago</div>
                      </div>
                    </div>
                    <p className="text-sm mb-3">Built NoteStuff canvas architecture today. Feeling in the zone! ✨</p>
                    <div className={`aspect-video rounded-lg flex items-center justify-center text-xs mb-3 border-2 ${
                      postcardTemplate === "vintage" ? "bg-amber-50 border-amber-300 text-amber-800" :
                      postcardTemplate === "pastel" ? "bg-pink-50 border-pink-200 text-pink-800" :
                      postcardTemplate === "retro" ? "bg-orange-50 border-orange-300 text-orange-800" :
                      "bg-zinc-50 border-zinc-200 text-zinc-600"
                    }`}>
                      Postcard · {postcardTemplate.charAt(0).toUpperCase() + postcardTemplate.slice(1)}
                    </div>
                    <div className="flex items-center gap-4 text-zinc-500 text-sm">
                      <button className="flex items-center gap-1 hover:text-red-500"><Heart size={16} /> 24</button>
                      <button className="flex items-center gap-1 hover:text-indigo-500"><MessageCircle size={16} /> 5</button>
                      <button className="flex items-center gap-1 hover:text-zinc-700"><Share2 size={16} /></button>
                    </div>
                  </div>

                  <div className="bg-white dark:bg-zinc-900 rounded-xl border p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900 flex items-center justify-center text-purple-600 font-medium">A</div>
                      <div>
                        <div className="font-medium text-sm">Alex</div>
                        <div className="text-xs text-zinc-500">Shared a Canvas · 3h ago</div>
                      </div>
                    </div>
                    <p className="text-sm mb-3">Sarah’s UI Moodboard for NoteStuff</p>
                    <div className="aspect-video bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-xs text-zinc-500 mb-3">Canvas snapshot</div>
                    <div className="flex gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800">#design</span>
                      <span className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800">#canvas</span>
                    </div>
                  </div>
                </div>

                <p className="text-center text-xs text-zinc-400 mt-6">Social feed is a placeholder — real posts and following coming later.</p>
              </div>
            </div>
          )}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden flex items-center justify-around border-t bg-white dark:bg-zinc-900 py-2 shrink-0">
          {spaces.map((s) => {
            const Icon = s.icon;
            const active = space === s.id;
            return (
              <button
                key={s.id}
                onClick={() => { setSpace(s.id); if (s.id === "notes") setView("canvas"); }}
                className={`flex flex-col items-center gap-0.5 px-4 py-1 text-xs ${active ? "text-indigo-600" : "text-zinc-500"}`}
              >
                <Icon size={22} />
                {s.label}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
