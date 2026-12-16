"use client";

import Notebook from "@/components/Notebook";
import { useState, useEffect, useRef } from "react";
import Canvas from "@/components/Canvas";
import { Menu, X, LogOut, Download, Trash2, FilePlus, FolderOpen, ArrowLeft, StickyNote, Sun, Users, Settings, User, Heart, MessageCircle, Share2, Camera, Smile, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";

type NoteSummary = { id: string; title: string; updated_at: string; canvas_data?: any; tags?: string[] };
type Space = "notes" | "myday" | "social";

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [view, setView] = useState<"canvas" | "notes">("canvas");
  const [space, setSpace] = useState<Space>("notes");
  const [currentNoteId, setCurrentNoteId] = useState<string | null>(null);
  const [saveTitle, setSaveTitle] = useState("Untitled Note");
  const leave = useRef<(() => Promise<boolean>) | null>(null);
  const [editorVersion, resetEditor] = useState(0);
  const [resolved, setResolved] = useState(false);
  const [targetFolder,setTargetFolder] = useState("");
  const go = async (next: () => void) => {
    if (leave.current && !(await leave.current())) return;
    resetEditor(v=>v+1);
    next();
  };

  // My Day state (placeholders)
  const [mood, setMood] = useState("creative");
  const [dayNote, setDayNote] = useState("");
  const [shareToSocial, setShareToSocial] = useState(false);
  const [settings, showSettings] = useState(false);
  const [profileName, editName] = useState("");
  const [showShareConfirm, setShowShareConfirm] = useState(false);
  const [postcardTemplate, setPostcardTemplate] = useState<"cool" | "love" | "dark">("cool");
  const [dayImage, setDayImage] = useState<string | null>(null);
  const [socialPosts, setSocialPosts] = useState<any[]>([]);
  const [socialLoading, setSocialLoading] = useState(false);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState<Record<string, any[]>>({});
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [myDayHistory, setMyDayHistory] = useState<any[]>([]);
  const [viewingHistory, setViewingHistory] = useState<any | null>(null);
  const [newTag, setNewTag] = useState("");
  const [weather, setWeather] = useState<string>("");
  const [displayDate, setDisplayDate] = useState("");
  const [story, setStory] = useState("");
  const [storyLoading, setStoryLoading] = useState(false);

  useEffect(() => {
    const checkSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        setUser(data.session.user.email?.split("@")[0] || data.session.user.email || "");
        setDisplayName(data.session.user.user_metadata?.full_name || data.session.user.user_metadata?.username || data.session.user.email?.split("@")[0] || "Someone");
        setUserId(data.session.user.id);
        setIsLoggedIn(true);
      }
      setLoading(false);
    };
    checkSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user.email?.split("@")[0] || session.user.email || "");
        setDisplayName(session.user.user_metadata?.full_name || session.user.user_metadata?.username || session.user.email?.split("@")[0] || "Someone");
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
        if (targetFolder && !currentNoteId) {
          void supabase.auth.getUser().then(async ({data})=>{
            const tree=data.user?.user_metadata?.noteLibrary;
            if (!tree?.folders?.[targetFolder]) return;
            const {error}=await supabase.auth.updateUser({data:{noteLibrary:{...tree,locations:{...tree.locations,[detail.id]:targetFolder}}}});
            if(error) alert("Saved in My Notes. "+error.message);
          });
          setTargetFolder("");
        }
        if (detail.title) setSaveTitle(detail.title);
      }
    };
    window.addEventListener("note-saved", onSaved);
    return () => window.removeEventListener("note-saved", onSaved);
  }, [targetFolder,currentNoteId]);

  // Remember the open note so a refresh returns to it
  useEffect(() => {
    if (!userId) return;
    if (currentNoteId) {
      localStorage.setItem(`notestuff:note:${userId}`, JSON.stringify({ id: currentNoteId, title: saveTitle }));
      const url = new URL(window.location.href);
      if (url.searchParams.get("note") !== currentNoteId) {
        url.searchParams.set("note", currentNoteId);
        window.history.replaceState({}, "", url.toString());
      }
    }
  }, [userId, currentNoteId, saveTitle]);

  useEffect(() => {
    if (isLoggedIn && userId) {
      setDisplayDate(new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }));
      loadMyDay();
      loadMyDayHistory();
      loadSocialFeed();
      loadNotesList();
      // Weather (Open-Meteo, no key)
      fetch("https://api.open-meteo.com/v1/forecast?latitude=32.81&longitude=-96.95&current_weather=true&temperature_unit=fahrenheit")
        .then((r) => r.json())
        .then((d) => {
          const t = d?.current_weather?.temperature;
          if (t != null) setWeather(`${Math.round(t)}°F`);
        })
        .catch(() => {});
    }
  }, [isLoggedIn, userId]);

  useEffect(() => {
    if (space === "myday" && userId) {
      loadMyDay();
      loadMyDayHistory();
    }
  }, [space, userId]);

  useEffect(() => {
    const onShareCanvas = async (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!userId || !detail?.image) return;
      if (!confirm("Share this canvas snapshot to Social?")) return;
      const {error} = await supabase.from("social_posts").insert({
        user_id: userId,
        type: "canvas",
        title: detail.title || saveTitle || "Canvas",
        content: { title: detail.title, author:displayName },
        image_url: detail.image,
      });
      if(error){alert(error.message);return;}
      loadSocialFeed();
      alert("Shared to Social!");
    };
    window.addEventListener("share-canvas-to-social", onShareCanvas);
    const onTitle = (e: Event) => {
      const t = (e as CustomEvent).detail;
      if (t) setSaveTitle(t);
    };
    window.addEventListener("note-title", onTitle);
    return () => {
      window.removeEventListener("share-canvas-to-social", onShareCanvas);
      window.removeEventListener("note-title", onTitle);
    };
  }, [userId, saveTitle]);

  useEffect(() => {
    if (!isLoggedIn || !userId) return;
    setResolved(true);
    const params = new URLSearchParams(window.location.search);
    const noteId = params.get("note");
    const remembered = !noteId ? localStorage.getItem(`notestuff:note:${userId}`) : null;
    const openId = noteId || (remembered ? JSON.parse(remembered).id : null);
    if (openId) {
      setCurrentNoteId(openId);
      setView("canvas");
      setSpace("notes");
      if (remembered && !noteId) {
        try { setSaveTitle(JSON.parse(remembered).title || "Untitled Note"); } catch {}
      }
      supabase.from("notes").select("title").eq("id", openId).maybeSingle().then(({ data }) => {
        if (data?.title) setSaveTitle(data.title);
      });
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("load-note", { detail: openId }));
      }, 300);
    }
  }, [isLoggedIn, userId]);

  const loadNotesList = async () => {
    if (!userId) return;
    setNotesLoading(true);
    // Try with tags; fall back if the column doesn't exist yet
    let { data, error } = await supabase
      .from("notes")
      .select("id, title, updated_at, tags")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });
    if (error) {
      const fallback = await supabase
        .from("notes")
        .select("id, title, updated_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      data = (fallback.data || []).map((n) => ({ ...n, tags: [] as string[] }));
      error = fallback.error;
    }
    if (!error && data) setNotes(data);
    else if(error) alert("Cannot load My Notes. " + error.message);
    setNotesLoading(false);
  };

  const getToday = () => new Date().toISOString().slice(0, 10);

  const loadMyDayHistory = async () => {
    if (!userId) return;
    const { data, error } = await supabase.from("my_day_posts").select("*").eq("user_id", userId).order("date", { ascending: false }).limit(60);
    if (error) console.error("loadMyDayHistory", error);
    setMyDayHistory(data || []);
  };

  const loadMyDay = async () => {
    if (!userId) return;
    const { data } = await supabase.from("my_day_posts").select("*").eq("user_id", userId).eq("date", getToday()).maybeSingle();
    if (data) {
      setMood(data.mood || "creative");
      setDayNote(data.note || "");
      setDayImage(data.image_url || null);
      setPostcardTemplate(data.template === "love" || data.template === "dark" ? data.template : "cool");
      setShareToSocial(!!data.shared_to_social);
    }
  };

  const dayQueue = useRef(Promise.resolve());
  const feedVersion = useRef(0);
  const [feedError, setFeedError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const saveMyDay = (override?: Partial<{ mood: string; note: string; image: string | null; template: string; shared: boolean }>) => {
    if (!userId) return Promise.resolve();
    const date = getToday();
    const work = async () => {
      const lookup = await supabase.from("my_day_posts").select("id,shared_to_social")
        .eq("user_id",userId).eq("date",date).order("updated_at",{ascending:false}).limit(1).maybeSingle();
      if (lookup.error) throw lookup.error;
      const old = lookup.data;
      const payload = {
        user_id:userId, date, mood:override?.mood ?? mood, note:override?.note ?? dayNote,
        image_url:override?.image !== undefined ? override.image : dayImage,
        template:override?.template ?? postcardTemplate,
        shared_to_social:!!old?.shared_to_social, updated_at:new Date().toISOString(),
      };
      const saved = await (old ? supabase.from("my_day_posts").update(payload).eq("id",old.id)
        : supabase.from("my_day_posts").insert(payload)).select("id").single();
      if (saved.error) throw saved.error;
      const source = saved.data.id;
      const shared = override?.shared ?? payload.shared_to_social;
      if (shared || override?.shared === false) {
        const match = () => supabase.from("social_posts").select("id").eq("user_id",userId)
          .eq("type","myday").eq("source_id",source);
        const previous = await match();
        if (previous.error) throw previous.error;
        const ids = previous.data.map(p=>p.id);
        if (shared) {
          const post = {user_id:userId,source_id:source,type:"myday",title:"My Day",
            content:{note:payload.note,mood:payload.mood,template:payload.template,author:displayName},
            image_url:payload.image_url};
          const result = await (ids.length ? supabase.from("social_posts").update(post).eq("id",ids[0])
            : supabase.from("social_posts").insert(post)).select("id").single();
          if (result.error) throw result.error;
        } else if (ids.length) {
          const removed = await supabase.from("social_posts").delete().eq("user_id",userId).in("id",ids).select("id");
          if (removed.error || removed.data?.length !== ids.length) throw removed.error || new Error("Could not unpublish");
        }
        if (shared !== payload.shared_to_social) {
          const flag = await supabase.from("my_day_posts").update({shared_to_social:shared}).eq("id",source).select("id").single();
          if (flag.error) throw flag.error;
        }
        setShareToSocial(shared);
        void loadSocialFeed();
      }
      void loadMyDayHistory();
    };
    dayQueue.current = dayQueue.current.then(work).catch(e=>alert("My Day could not finish saving. " + e.message));
    return dayQueue.current;
  };
  const publish = async (shared: boolean) => {
    setPublishing(true);
    try { await saveMyDay({shared}); } finally { setPublishing(false); }
  };
  const loadSocialFeed = async () => {
    const version = ++feedVersion.current;
    setSocialLoading(true);
    setFeedError("");
    const { data,error } = await supabase.from("social_posts").select("*").order("created_at", { ascending: false }).limit(50);
    if (version !== feedVersion.current) return;
    if (error) { setFeedError(error.message); setSocialLoading(false); return; }
    const posts = data ?? [];
    setSocialPosts(posts);
    setSocialLoading(false);
    if (!posts.length) return;
    const ids = posts.map(p=>p.id);
    const [likes, replies] = await Promise.all([
      supabase.from("social_likes").select("post_id,user_id").in("post_id",ids),
      supabase.from("social_comments").select("post_id").in("post_id",ids),
    ]);
    if (version !== feedVersion.current) return;
    setLikedPosts(new Set((likes.data || []).filter(l=>l.user_id===userId).map(l=>l.post_id)));
    setSocialPosts(posts.map(p=>({...p,
      like_count:likes.data?.filter(l=>l.post_id===p.id).length || 0,
      comment_count:replies.data?.filter(r=>r.post_id===p.id).length || 0,
    })));
  };
  useEffect(()=>{
    if (space !== "social" || !userId) return;
    const refresh = () => { if (!document.hidden) void loadSocialFeed(); };
    refresh();
    const channel = supabase.channel("feed:"+userId).on("postgres_changes",
      {event:"*",schema:"public",table:"social_posts"},refresh).subscribe();
    window.addEventListener("focus",refresh);
    return ()=>{window.removeEventListener("focus",refresh);void supabase.removeChannel(channel);};
  },[space,userId]);

  const toggleLike = async (postId: string) => {
    if (!userId) return;
    const already = likedPosts.has(postId);
    if (already) {
      const {error}=await supabase.from("social_likes").delete().eq("post_id", postId).eq("user_id", userId);
      if(error) return alert(error.message);
      setLikedPosts((s) => { const n = new Set(s); n.delete(postId); return n; });
    } else {
      const {error}=await supabase.from("social_likes").insert({ post_id: postId, user_id: userId });
      if(error) return alert(error.message);
      setLikedPosts((s) => new Set(s).add(postId));
    }
    loadSocialFeed();
  };

  const loadComments = async (postId: string) => {
    const { data,error } = await supabase.from("social_comments").select("*").eq("post_id", postId).order("created_at");
    if(error) return alert(error.message);
    setComments((c) => ({ ...c, [postId]: data || [] }));
  };

  const addComment = async (postId: string) => {
    if (!userId || !commentText.trim()) return;
    const {error}=await supabase.from("social_comments").insert({ post_id: postId, user_id: userId, text: commentText.trim() });
    if(error) return alert(error.message);
    setCommentText("");
    loadComments(postId);
    loadSocialFeed();
  };


  const generateStory = async (period: "week" | "month") => {
    if (!userId) return;
    setStoryLoading(true);
    const since = new Date();
    since.setDate(since.getDate() - (period === "week" ? 7 : 30));
    const sinceStr = since.toISOString().slice(0, 10);
    const { data } = await supabase.from("my_day_posts").select("*").eq("user_id", userId).gte("date", sinceStr).order("date");
    const posts = data || [];
    if (posts.length === 0) {
      setStory("No My Day posts in this period yet.");
      setStoryLoading(false);
      return;
    }
    const moods = posts.map((p: any) => p.mood).filter(Boolean);
    const notes = posts.map((p: any) => p.note).filter(Boolean);
    const moodSummary = moods.length ? `You mostly felt ${[...new Set(moods)].join(", ")}.` : "";
    const highlights = notes.slice(0, 5).map((n: string) => `“${n.slice(0, 80)}${n.length > 80 ? "…" : ""}”`).join(" ");
    const text = `Over the last ${period === "week" ? "week" : "month"} you wrote ${posts.length} postcard${posts.length > 1 ? "s" : ""}. ${moodSummary} Highlights: ${highlights || "quiet days."}`;
    setStory(text);
    setStoryLoading(false);
  };

  const saveNoteTitle = async () => {
    const next = saveTitle.trim() || "Untitled Note";
    setSaveTitle(next);
    if (!currentNoteId || !userId) return;
    const { error } = await supabase.from("notes").update({ title: next }).eq("id", currentNoteId);
    if (error) alert("Rename failed. " + error.message);
  };

  const addTagToNote = async (noteId: string, tag: string) => {
    const note = notes.find((n) => n.id === noteId);
    if (!note || !tag.trim()) return;
    const tags = Array.from(new Set([...(note.tags || []), tag.trim()]));
    const {error}=await supabase.from("notes").update({ tags }).eq("id", noteId);
    if(error) alert(error.message);
    loadNotesList();
  };

  const handleNewNote = async () => {
    if (leave.current && !(await leave.current())) return;
    resetEditor(v=>v+1);
    setCurrentNoteId(null);
    setSaveTitle("Untitled Note");

    if (userId) localStorage.removeItem(`notestuff:note:${userId}`);
    const url = new URL(window.location.href);
    url.searchParams.delete("note");
    window.history.replaceState({}, "", url.toString());
    setView("canvas");
    setSpace("notes");
    setMenuOpen(false);
    setTargetFolder("");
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
    const emailAddr = email.includes("@") ? email : `${username}@notestuff.app`;
    const { error: signUpError } = await supabase.auth.signUp({
      email: emailAddr,
      password,
      options: {
        emailRedirectTo: "https://notestuff-ksarjibs-projects.vercel.app",
        data: { full_name: fullName.trim(), username: username.trim() },
      },
    });
    setLoading(false);
    if (signUpError) {
      setError(signUpError.message);
    } else {
      setIsRegistering(false);
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: emailAddr, password });
      if (signInError) setError("Account created. Please sign in.");
    }
  };

  const handleLogout = async () => {
    if (leave.current && !(await leave.current())) return;
    await supabase.auth.signOut();
    setResolved(false);
    setSaveTitle("Untitled Note");
    setSocialPosts([]); setDayNote(""); setDayImage(null); setShareToSocial(false);
    window.history.replaceState({}, "", window.location.pathname);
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
            {isRegistering ? (
              <>
                <div>
                  <label className="block text-sm font-medium mb-1">Full name</label>
                  <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Your name" required />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Username</label>
                  <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="username" required />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Email</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="you@example.com" required />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-sm font-medium mb-1">Email or username</label>
                <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="you@example.com" required />
              </div>
            )}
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
                onClick={() => go(() => { setSpace(s.id); if (s.id === "notes") setView("canvas"); })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition ${active ? "bg-indigo-600 text-white" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"}`}
              >
                <Icon size={18} />
                {s.label}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t space-y-1">
          <button onClick={()=>{editName(displayName);showSettings(true);}} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm text-zinc-600 dark:text-zinc-400">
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
              {space === "notes" && view === "canvas" ? (
                <input
                  value={saveTitle}
                  onChange={(e) => setSaveTitle(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  onClick={(e) => e.currentTarget.select()}
                  onBlur={() => saveNoteTitle()}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.currentTarget.blur(); } }}
                  className="font-semibold bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-600 rounded px-2 py-0.5 focus:border-indigo-500 focus:outline-none w-full max-w-48 sm:w-64"
                  aria-label="Note name"
                  placeholder="Note name"
                />
              ) : (
                <h1 className="font-semibold truncate">
                  {space === "notes" ? "My Notes" : space === "myday" ? "My Day" : "Social"}
                </h1>
              )}
              {space === "notes" && view === "canvas" && (
                <p className="text-xs text-zinc-500">Click the name to rename</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {space === "notes" && view === "canvas" && (
              <>
                <button onClick={handleNewNote} className="hidden sm:flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-300">
                  <FilePlus size={14} /> New
                </button>
                <button onClick={() => go(() => { setView("notes"); loadNotesList(); })} className="inline-flex items-center shrink-0 whitespace-nowrap gap-1.5 px-2 py-2 font-medium text-sm rounded-lg text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950" title="My Notes">
                  <FolderOpen size={23} /> My Notes
                </button>
              </>
            )}
            <div className="hidden lg:block max-w-28 truncate text-sm text-zinc-500">{user}</div>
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
                    <button key={s.id} onClick={() => go(() => { setSpace(s.id); setMenuOpen(false); if (s.id === "notes") setView("canvas"); })} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                      <Icon size={18} /> {s.label}
                    </button>
                  );
                })}
                <div className="border-t my-2" />
                <button onClick={handleNewNote} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                  <FilePlus size={18} /> New Note
                </button>
                <button onClick={() => go(() => { setView("notes"); setSpace("notes"); setMenuOpen(false); loadNotesList(); })} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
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
        <main className="flex-1 min-h-0 overflow-hidden relative">
          {space === "notes" && view === "notes" && (
            <Notebook notes={notes} loading={notesLoading} tag={addTagToNote}
              create={async folder=>{await handleNewNote();setTargetFolder(folder);}}
              open={n=>{setCurrentNoteId(n.id);setSaveTitle(n.title || "Untitled");setView("canvas");setTargetFolder("");}}/>
          )}

          {resolved && space === "notes" && view === "canvas" && (
            <Canvas
              key={JSON.stringify([userId, currentNoteId, editorVersion])}
              userId={userId}
              currentNoteId={currentNoteId}
              title={saveTitle}
              displayName={displayName}
              onSaved={loadNotesList}
              leave={leave}
            />
          )}

          {space === "myday" && (
            <div className="h-full overflow-auto bg-zinc-100 dark:bg-zinc-950 flex justify-center p-4 md:p-8">
              <div className="w-full max-w-lg">
                <div className="mb-3">
                  <p className="text-xs text-zinc-500">My Day{displayDate ? ` · ${displayDate}` : ""}</p>
                  <h2 className="text-xl font-bold tracking-tight">Daily Postcard</h2>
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
                          onClick={() => {setMood(m.id); void saveMyDay({mood:m.id});}}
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

                  {/* Stamp-style Postcard */}
                  <div className="mx-3 mb-4">
                    <svg width="0" height="0" className="absolute">
                      <defs>
                        <clipPath id="stampClip" clipPathUnits="objectBoundingBox">
                          <path d="M0.04,0.02 
                            Q0.06,0 0.08,0.02 Q0.10,0 0.12,0.02 Q0.14,0 0.16,0.02 Q0.18,0 0.20,0.02 
                            Q0.22,0 0.24,0.02 Q0.26,0 0.28,0.02 Q0.30,0 0.32,0.02 Q0.34,0 0.36,0.02 
                            Q0.38,0 0.40,0.02 Q0.42,0 0.44,0.02 Q0.46,0 0.48,0.02 Q0.50,0 0.52,0.02 
                            Q0.54,0 0.56,0.02 Q0.58,0 0.60,0.02 Q0.62,0 0.64,0.02 Q0.66,0 0.68,0.02 
                            Q0.70,0 0.72,0.02 Q0.74,0 0.76,0.02 Q0.78,0 0.80,0.02 Q0.82,0 0.84,0.02 
                            Q0.86,0 0.88,0.02 Q0.90,0 0.92,0.02 Q0.94,0 0.96,0.02 
                            L0.98,0.04 
                            Q1,0.06 0.98,0.08 Q1,0.10 0.98,0.12 Q1,0.14 0.98,0.16 Q1,0.18 0.98,0.20 
                            Q1,0.22 0.98,0.24 Q1,0.26 0.98,0.28 Q1,0.30 0.98,0.32 Q1,0.34 0.98,0.36 
                            Q1,0.38 0.98,0.40 Q1,0.42 0.98,0.44 Q1,0.46 0.98,0.48 Q1,0.50 0.98,0.52 
                            Q1,0.54 0.98,0.56 Q1,0.58 0.98,0.60 Q1,0.62 0.98,0.64 Q1,0.66 0.98,0.68 
                            Q1,0.70 0.98,0.72 Q1,0.74 0.98,0.76 Q1,0.78 0.98,0.80 Q1,0.82 0.98,0.84 
                            Q1,0.86 0.98,0.88 Q1,0.90 0.98,0.92 Q1,0.94 0.98,0.96 
                            L0.96,0.98 
                            Q0.94,1 0.92,0.98 Q0.90,1 0.88,0.98 Q0.86,1 0.84,0.98 Q0.82,1 0.80,0.98 
                            Q0.78,1 0.76,0.98 Q0.74,1 0.72,0.98 Q0.70,1 0.68,0.98 Q0.66,1 0.64,0.98 
                            Q0.62,1 0.60,0.98 Q0.58,1 0.56,0.98 Q0.54,1 0.52,0.98 Q0.50,1 0.48,0.98 
                            Q0.46,1 0.44,0.98 Q0.42,1 0.40,0.98 Q0.38,1 0.36,0.98 Q0.34,1 0.32,0.98 
                            Q0.30,1 0.28,0.98 Q0.26,1 0.24,0.98 Q0.22,1 0.20,0.98 Q0.18,1 0.16,0.98 
                            Q0.14,1 0.12,0.98 Q0.10,1 0.08,0.98 Q0.06,1 0.04,0.98 
                            L0.02,0.96 
                            Q0,0.94 0.02,0.92 Q0,0.90 0.02,0.88 Q0,0.86 0.02,0.84 Q0,0.82 0.02,0.80 
                            Q0,0.78 0.02,0.76 Q0,0.74 0.02,0.72 Q0,0.70 0.02,0.68 Q0,0.66 0.02,0.64 
                            Q0,0.62 0.02,0.60 Q0,0.58 0.02,0.56 Q0,0.54 0.02,0.52 Q0,0.50 0.02,0.48 
                            Q0,0.46 0.02,0.44 Q0,0.42 0.02,0.40 Q0,0.38 0.02,0.36 Q0,0.34 0.02,0.32 
                            Q0,0.30 0.02,0.28 Q0,0.26 0.02,0.24 Q0,0.22 0.02,0.20 Q0,0.18 0.02,0.16 
                            Q0,0.14 0.02,0.12 Q0,0.12 0.02,0.10 Q0,0.08 0.02,0.06 Q0,0.04 0.02,0.02 Z" />
                        </clipPath>
                      </defs>
                    </svg>

                    <div
                      className="relative"
                      style={{
                        filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.12))",
                      }}
                    >
                      <div
                        className="p-3"
                        style={{
                          clipPath: "url(#stampClip)",
                          background: postcardTemplate === "love" ? "#fce7f3" :
                                      postcardTemplate === "dark" ? "#18181b" : "#dbeafe",
                        }}
                      >
                        <div
                          className="rounded-lg overflow-hidden"
                          style={{
                            background: postcardTemplate === "love" ? "#fff1f2" :
                                        postcardTemplate === "dark" ? "#09090b" : "#eff6ff",
                          }}
                        >
                          {/* Photo */}
                          <div className="aspect-[4/3] relative bg-zinc-200 group">
                            <img
                              src={dayImage || "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&q=80"}
                              alt="Postcard"
                              className="w-full h-full object-cover"
                            />
                            <label className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition cursor-pointer">
                              <span className="opacity-0 group-hover:opacity-100 text-white text-xs bg-black/60 px-3 py-1 rounded-full">Change photo</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file || !userId) return;
                                  // Prefer Supabase Storage; fall back to data URL
                                  const path = `${userId}/${Date.now()}-${file.name}`;
                                  const { error } = await supabase.storage.from("notestuff").upload(path, file, { upsert: true });
                                  if (!error) {
                                    const { data } = supabase.storage.from("notestuff").getPublicUrl(path);
                                    setDayImage(data.publicUrl);
                                    saveMyDay({ image: data.publicUrl });
                                  } else {
                                    const reader = new FileReader();
                                    reader.onload = () => {
                                      const url = reader.result as string;
                                      setDayImage(url);
                                      saveMyDay({ image: url });
                                    };
                                    reader.readAsDataURL(file);
                                  }
                                }}
                              />
                            </label>
                          </div>

                          {/* Text */}
                          <div className="px-4 pt-3 pb-1">
                            <textarea
                              value={dayNote}
                              onChange={(e) => setDayNote(e.target.value)}
                              onBlur={() => saveMyDay()}
                              className="w-full text-[16px] leading-snug bg-transparent resize-none outline-none min-h-[64px] italic"
                              style={{
                                fontFamily: "Georgia, 'Times New Roman', serif",
                                color: postcardTemplate === "love" ? "#9d174d" :
                                       postcardTemplate === "dark" ? "#e4e4e7" : "#1e40af",
                              }}
                              placeholder="Write about your day..."
                            />
                          </div>

                          {/* Mood badge */}
                          <div className="px-4 pb-3">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                              <span>💡</span>
                              <span>Creative & Inspired{weather ? ` · ${weather}` : ""}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Share toggle */}
                  <div className="mx-5 mb-3 px-4 py-3 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-between shadow-sm">
                    <span className="text-sm font-medium flex items-center gap-1.5">
                      <span className="text-amber-500">✨</span> Share to Social Feed
                    </span>
                    <button role="switch" aria-label="Make My Day public" aria-checked={shareToSocial} disabled={publishing}
                      onClick={() => {
                        if (publishing) return;
                        if (!shareToSocial) {
                          setShowShareConfirm(true);
                        } else {
                          void publish(false);
                        }
                      }}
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
                        { id: "cool", name: "Cool", color: "bg-blue-200", border: "border-blue-400" },
                        { id: "love", name: "Love", color: "bg-pink-200", border: "border-pink-400" },
                        { id: "dark", name: "Dark", color: "bg-zinc-900", border: "border-zinc-700" },
                      ] as const).map((t) => (
                        <button
                          key={t.id}
                          onClick={() => { setPostcardTemplate(t.id); saveMyDay({ template: t.id }); }}
                          className={`flex flex-col items-center gap-1 p-1 rounded-lg transition ${postcardTemplate === t.id ? "ring-2 ring-indigo-500" : ""}`}
                        >
                          <div className={`w-12 h-8 rounded-lg ${t.color} border-2 ${t.border}`} />
                          <span className="text-[10px] text-zinc-500">{t.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                {/* AI Stories */}
                <div className="mt-6 p-4 rounded-2xl bg-white dark:bg-zinc-900 border">
                  <h3 className="text-sm font-semibold mb-2">Stories</h3>
                  <div className="flex gap-2 mb-3">
                    <button onClick={() => generateStory("week")} disabled={storyLoading} className="px-3 py-1.5 text-xs rounded-lg bg-indigo-600 text-white disabled:opacity-60">Weekly</button>
                    <button onClick={() => generateStory("month")} disabled={storyLoading} className="px-3 py-1.5 text-xs rounded-lg border disabled:opacity-60">Monthly</button>
                  </div>
                  {storyLoading && <p className="text-xs text-zinc-400">Generating…</p>}
                  {story && !storyLoading && <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{story}</p>}
                </div>

                {/* Past days */}
                <div className="mt-6">
                  <h3 className="text-sm font-semibold mb-2">Past days {myDayHistory.length > 0 ? `(${myDayHistory.length})` : ""}</h3>
                  {myDayHistory.length === 0 && <p className="text-xs text-zinc-400">No past posts yet. Your saved postcards appear here.</p>}
                  <div className="space-y-2">
                    {myDayHistory.map((h) => (
                      <button
                        key={h.id}
                        onClick={() => setViewingHistory(h)}
                        className="w-full text-left p-3 rounded-xl bg-white dark:bg-zinc-900 border text-sm hover:shadow"
                      >
                        <div className="font-medium">{h.date}</div>
                        <div className="text-xs text-zinc-500 truncate">{h.note || "—"}</div>
                        <div className="text-[10px] text-zinc-400 mt-1 capitalize">{h.template} · {h.mood}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {viewingHistory && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setViewingHistory(null)}>
                    <div className="bg-white dark:bg-zinc-900 rounded-2xl p-5 max-w-sm w-full mx-4" onClick={(e) => e.stopPropagation()}>
                      <div className="text-sm text-zinc-500 mb-1">{viewingHistory.date}</div>
                      <div className="font-medium mb-2 capitalize">{viewingHistory.mood} · {viewingHistory.template}</div>
                      {viewingHistory.image_url && <img src={viewingHistory.image_url} alt="" className="w-full rounded-lg mb-2 max-h-40 object-cover" />}
                      <p className="text-sm mb-4">{viewingHistory.note}</p>
                      <button onClick={() => setViewingHistory(null)} className="w-full py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-sm">Close</button>
                    </div>
                  </div>
                )}

                <p className="text-center text-[11px] text-zinc-400 mt-3">My Day posts are saved. AI stories coming later.</p>
              </div>
            </div>
          )}

          {space === "social" && (
            <div className="h-full overflow-auto p-4 md:p-6">
              <div className="max-w-lg mx-auto">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold">Friends Feed</h2>
                  <button title="Create a My Day postcard" onClick={()=>setSpace("myday")} className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"><Plus size={20} /></button>
                </div>
                <div className="relative mb-4">
                  <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search posts…" className="w-full pl-9 pr-3 py-2 rounded-full border bg-white dark:bg-zinc-900 text-sm" />
                  <span className="absolute left-3 top-2.5 text-zinc-400"><svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="7" cy="7" r="5"/><path d="M12 12l3 3"/></svg></span>
                </div>

                <button className="text-sm text-indigo-500 mb-3" onClick={loadSocialFeed}>Refresh feed</button>
                {feedError && <p role="alert">{feedError}</p>}
                {socialLoading && <div className="text-center text-zinc-400 py-8">Loading feed…</div>}
                {!socialLoading && socialPosts.length === 0 && (
                  <div className="text-center text-zinc-500 py-12">No shared posts yet. Share a My Day postcard or a canvas snapshot.</div>
                )}
                <div className="space-y-4">
                  {socialPosts.filter((post) => {
                    if (!searchQuery.trim()) return true;
                    const q = searchQuery.toLowerCase();
                    return (post.content?.note || "").toLowerCase().includes(q) ||
                           (post.title || "").toLowerCase().includes(q) ||
                           (post.content?.author || "").toLowerCase().includes(q);
                  }).map((post) => {
                    const name = post.content?.author || (post.user_id === userId ? "You" : "Member");
                    const time = new Date(post.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
                    return (
                      <div key={post.id} className="bg-white dark:bg-zinc-900 rounded-xl border p-4">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-600 font-medium">
                            {name[0]?.toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium text-sm">{name}</div>
                            <div className="text-xs text-zinc-500">{post.type === "myday" ? "Shared from My Day" : "Shared a Canvas"} · {time}</div>
                          </div>
                        </div>
                        {post.content?.note && <p className="text-sm mb-3">{post.content.note}</p>}
                        {post.title && post.type === "canvas" && <p className="text-sm font-medium mb-2">{post.title}</p>}
                        {post.image_url && (
                          <img src={post.image_url} alt="" className="w-full rounded-lg mb-3 max-h-64 object-cover" />
                        )}
                        <div className="flex items-center gap-4 text-zinc-500 text-sm">
                          <button onClick={() => toggleLike(post.id)} className={`flex items-center gap-1 hover:text-red-500 ${likedPosts.has(post.id) ? "text-red-500" : ""}`}>
                            <Heart size={16} fill={likedPosts.has(post.id) ? "currentColor" : "none"} /> {post.like_count || 0}
                          </button>
                          <button onClick={() => { setOpenComments(openComments === post.id ? null : post.id); if (openComments !== post.id) loadComments(post.id); }} className="flex items-center gap-1 hover:text-indigo-500">
                            <MessageCircle size={16} /> {post.comment_count || 0}
                          </button>
                          <button title="Share post" onClick={async ()=>{
                            const text=[post.title,post.content?.note,post.image_url?.startsWith("https://")?post.image_url:""].filter(Boolean).join("\n");
                            try {
                              if(navigator.share) await navigator.share({text});
                              else {await navigator.clipboard.writeText(text);alert("Post copied");}
                            } catch(e){if((e as Error).name!=="AbortError") alert("Unable to share this post.");}
                          }} className="flex items-center gap-1 hover:text-zinc-700"><Share2 size={16} /></button>
                        </div>
                        {openComments === post.id && (
                          <div className="mt-3 pt-3 border-t space-y-2">
                            {(comments[post.id] || []).map((c: any) => (
                              <div key={c.id} className="text-sm">
                                <span className="font-medium">{c.user_id === userId ? "You" : "Member"}</span>
                                <span className="text-zinc-600 dark:text-zinc-400"> {c.text}</span>
                              </div>
                            ))}
                            <div className="flex gap-2">
                              <input
                                value={commentText}
                                onChange={(e) => setCommentText(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && addComment(post.id)}
                                placeholder="Write a comment…"
                                className="flex-1 text-sm px-2 py-1.5 border rounded-lg bg-transparent"
                              />
                              <button onClick={() => addComment(post.id)} className="px-3 py-1.5 text-sm rounded-lg bg-indigo-600 text-white">Post</button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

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
                onClick={() => go(() => { setSpace(s.id); if (s.id === "notes") setView("canvas"); })}
                className={`flex flex-col items-center gap-0.5 px-4 py-1 text-xs ${active ? "text-indigo-600" : "text-zinc-500"}`}
              >
                <Icon size={22} />
                {s.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Share confirmation dialog */}
      {settings && <div className="fixed inset-0 z-[90] bg-black/40 grid place-items-center p-4">
        <form className="w-full max-w-sm p-5 rounded-xl bg-white dark:bg-zinc-900 space-y-4" onSubmit={async e=>{
          e.preventDefault();
          if (!profileName.trim()) return;
          const {error}=await supabase.auth.updateUser({data:{full_name:profileName.trim()}});
          if(error) return alert(error.message);
          setDisplayName(profileName.trim());showSettings(false);
        }}>
          <h2 className="font-semibold">Profile settings</h2>
          <label className="block text-sm">Display name<input required maxLength={60} value={profileName} onChange={e=>editName(e.target.value)} className="mt-1 w-full border rounded-lg p-2 bg-transparent"/></label>
          <div className="flex justify-end gap-4"><button type="button" onClick={()=>showSettings(false)}>Cancel</button><button className="px-4 py-2 rounded-lg bg-indigo-600 text-white">Save</button></div>
        </form>
      </div>}
      {showShareConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowShareConfirm(false)}>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold mb-2">Share to Social?</h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-5">
              This will make your My Day postcard visible to everyone who can access Social. Are you sure you want to share it?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowShareConfirm(false)}
                className="flex-1 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  void publish(true);
                  setShowShareConfirm(false);
                }}
                className="flex-1 py-2.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700"
              >
                Yes, share
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
