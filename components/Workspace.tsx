"use client";
import dynamic from "next/dynamic";

import {useBack,dismissLayer,useBrowserBack} from "../lib/useBack";
import Discussion from "@/components/Discussion";
import { decode } from "@/lib/thread";
import {unpack,publicMedia,hasPublicContent,currentMedia,historyOf,archiveDay,type Version} from "@/lib/day";
import PostSearch from "@/components/PostSearch";
import {matches,initialFilter,localDay} from "@/lib/postSearch";
const Postcard=dynamic(()=>import("@/components/Postcard"));
const Studio=dynamic(()=>import("@/components/Postcard").then(m=>m.Studio));
import { groupPosts } from "@/lib/groupPosts";
import type { Seed } from "@/lib/templates";
const TemplatePicker=dynamic(()=>import("@/components/TemplatePicker"));
const NoteTree=dynamic(()=>import("@/components/NoteTree"));
import type {Category,Summary} from "@/lib/noteKinds";
const Notebook=dynamic(()=>import("@/components/Notebook"));
import { useState, useEffect, useRef } from "react";
import Profile,{Avatar} from "@/components/Profile";
import {MoodHistory,MoodInbox,useMoodInbox} from "@/components/MoodActivity";
import Friends,{UsernameHint,checkHandle,normalize} from "@/components/Friends";
import {products,noteLink,type Product} from "@/lib/products";

const Canvas=dynamic(()=>import("@/components/Canvas"),{ssr:false,loading:()=> <p className="p-4">Opening canvas…</p>});
import { Menu, X, LogOut, Download, Trash2, FolderOpen, ArrowLeft, StickyNote, Sun, Users, Heart, MessageCircle, Share2, Camera, Smile, Plus } from "lucide-react";
import {supabase,isDemo} from "@/lib/supabase";

type NoteSummary = Summary;
type Space = "notes" | "myday" | "social";

export default function Workspace({product}:{product:Product}) {
  const brand=products[product];
  const notesOnly=product==="notes", journalOnly=product==="myday";
  const Logo=journalOnly?Sun:StickyNote;
  const demoUrl=()=>location.origin+location.pathname;
  const resetDemo=()=>location.assign(location.pathname);
  const [tour,setTour]=useState(false);
  useBack(tour,()=>setTour(false),30);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [friendsReady,enableFriends]=useState(false);
  useEffect(()=>{
    let current=true;
    const probe=async()=>{
      const {error}=await supabase.rpc("ns_available",{handle:""});
      if(current&&!error)enableFriends(true);
    };
    void probe();
    window.addEventListener("focus",probe);
    return ()=>{current=false;window.removeEventListener("focus",probe)};
  },[]);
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
  const [categoryFilter,chooseCategory]=useState<Category|null>(null);
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [view, setView] = useState<"canvas" | "notes">("notes");
  const [space, setSpace] = useState<Space>(brand.home);
  const [currentNoteId, setCurrentNoteId] = useState<string | null>(null);
  const [saveTitle, setSaveTitle] = useState("Untitled Note");
  const leave = useRef<(() => Promise<boolean>) | null>(null);
  const [creatingFolder,pickTemplate]=useState<string|null>(null);
  const [seed,setSeed]=useState<Seed>();
  useEffect(()=>{if(seed) setSeed(undefined)},[seed]);
  const [editorVersion, resetEditor] = useState(0);
  const [resolved, setResolved] = useState(false);
  const [targetFolder,setTargetFolder] = useState("");
  const go = async (next: () => void) => {
    if (leave.current && !(await leave.current())) return;
    resetEditor(v=>v+1);
    next();
  };

  // My Day state (placeholders)
  const [mood, setMood] = useState("neutral");
  const [dayNote, setDayNote] = useState("");
  const [syncError,setSyncError]=useState("");
  const inbox=useMoodInbox(notesOnly?null:userId,space==="social");
  const [moodRevision,refreshMood]=useState(0);
  const [shareToSocial, setShareToSocial] = useState(false);
  const [settings, showSettings] = useState(false);
  const [profileSavedAt,setProfileSavedAt]=useState(0);
  useEffect(()=>{
    if(!profileSavedAt)return;
    const timer=window.setTimeout(()=>setProfileSavedAt(0),3000);
    return ()=>window.clearTimeout(timer);
  },[profileSavedAt]);
  const [socialPosts, setSocialPosts] = useState<any[]>([]);
  const [avatars,setAvatars]=useState<Record<string,string|null>>({});
  const authorIds=Array.from(new Set([userId,...socialPosts.map(post=>post.user_id)].filter(Boolean))).sort().join(",");
  useEffect(()=>{
    let live=true;
    if(!userId){setAvatars({});return}
    void supabase.from("ns_handles").select("id,avatar").in("id",authorIds.split(",")).then(({data})=>{
      if(live&&data)setAvatars(Object.fromEntries(data.map(p=>[p.id,p.avatar])));
    });
    return ()=>{live=false};
  },[userId,authorIds]);
  const profileButton=<button onClick={()=>{setMenuOpen(false);showSettings(true)}} className="w-full flex items-center gap-3 p-2 text-left rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
    <Avatar name={displayName} src={userId?avatars[userId]:null}/>
    <span className="min-w-0"><span className="block truncate font-medium text-sm">{displayName}</span><span className="text-xs text-indigo-600 dark:text-indigo-300">My profile</span></span>
  </button>;
  const [showShareConfirm, setShowShareConfirm] = useState(false);
  const [postcardTemplate, setPostcardTemplate] = useState<string>("cool");
  const [dayImage, setDayImage] = useState<string | null>(null);
  const feedBox=useRef<HTMLDivElement>(null);
  const [audiblePost,setAudiblePost]=useState<string|null>(null);
  useEffect(()=>{
    const box=feedBox.current;
    if(space!=="social"||!box){setAudiblePost(null);return}
    let frame=0;
    const measure=()=>{
      frame=0;
      const bounds=box.getBoundingClientRect();
      let best=0,selected:string|null=null;
      if(!document.hidden){
        for(const node of box.querySelectorAll<HTMLElement>("[data-feed-post]")){
          const rect=node.getBoundingClientRect();
          const visible=Math.min(rect.bottom,bounds.bottom)-Math.max(rect.top,bounds.top);
          if(visible>best && visible>=Math.min(rect.height,bounds.height)*0.35){
            best=visible;
            selected=node.dataset.feedPost??null;
          }
        }
      }
      setAudiblePost(selected);
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure)};
    const visibility=()=>{if(document.hidden)setAudiblePost(null);else schedule()};
    const observer=new ResizeObserver(schedule);
    observer.observe(box);
    box.querySelectorAll("[data-feed-post]").forEach(node=>observer.observe(node));
    box.addEventListener("scroll",schedule,{passive:true});
    document.addEventListener("visibilitychange",visibility);
    schedule();
    return ()=>{
      observer.disconnect();
      cancelAnimationFrame(frame);
      box.removeEventListener("scroll",schedule);
      document.removeEventListener("visibilitychange",visibility);
    };
  },[space,socialPosts]);
  const [socialLoading, setSocialLoading] = useState(false);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());
  // Keep the cached shell deterministic. Resolve today's date only in the browser.
  const [pastFilter,filterPast]=useState<ReturnType<typeof initialFilter>>({query:"",period:"all",date:""});
  const [feedFilter,filterFeed]=useState<ReturnType<typeof initialFilter>>({query:"",period:"all",date:""});
  useEffect(()=>{
    const today=initialFilter();
    filterPast(today);
    filterFeed(today);
  },[]);
  const [feedLimit,limitFeed]=useState(50);
  const [hasMore,moreFeed]=useState(false);
  const searchRef=useRef({filter:feedFilter,limit:feedLimit});
  searchRef.current={filter:feedFilter,limit:feedLimit};

  const [snack,notify]=useState(0);
  useEffect(()=>{if(!snack)return;const t=setTimeout(()=>notify(0),2600);return()=>clearTimeout(t)},[snack]);
  const [myDayHistory, setMyDayHistory] = useState<any[]>([]);
  const past=myDayHistory.filter(h=>matches(pastFilter,h.date,[h.note,h.template,h.mood]));
  const [viewingHistory, setViewingHistory] = useState<any | null>(null);
  const [newTag, setNewTag] = useState("");
  const [dayReady,readyDay]=useState(false);
  const [versions,setVersions]=useState<Version[]>([]);
  const [previewVersion,preview]=useState<Version|null>(null);
  const jumpDate=useRef("");
  const dayTop=useRef<HTMLDivElement>(null);
  const [dayDate,setDayDate]=useState("");
  const [dayStatus,dayMessage]=useState("");
  const dayRevision=useRef(0);
  const [today,setToday]=useState("");
  const [hasDraft,draftFound]=useState(false);
  useEffect(()=>{
    if(!userId)return;
    const refresh=()=>{
      setToday(localDay());
      try{draftFound(!!localStorage.getItem("notestuff:draft:new:"+userId))}catch{draftFound(false)}
    };
    refresh();
    const timer=setInterval(refresh,30000);
    window.addEventListener("focus",refresh);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",refresh)};
  },[space,view,userId]);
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
    if(!resolved)return;
    if(space!=="notes"||view!=="canvas"||!currentNoteId){
      const url=new URL(window.location.href);
      if(url.searchParams.has("note")){url.searchParams.delete("note");url.searchParams.delete("access");history.replaceState(history.state,"",url)}
      return;
    }
    if (currentNoteId) {
      localStorage.setItem(`notestuff:note:${userId}`, JSON.stringify({ id: currentNoteId, title: saveTitle }));
      const url = new URL(window.location.href);
      if (url.searchParams.get("note") !== currentNoteId) {
        url.searchParams.set("note", currentNoteId);
        window.history.replaceState(window.history.state, "", url.toString());
      }
    }
  }, [userId,currentNoteId,saveTitle,space,view,resolved]);

  useEffect(() => {
    if (isLoggedIn && userId) {
      if(!notesOnly)void loadSocialFeed();
      loadNotesList();
    }
  }, [isLoggedIn, userId]);

  useEffect(() => {
    if (space === "myday" && userId) {
      void loadMyDay(jumpDate.current||getToday());jumpDate.current="";
      loadMyDayHistory();
    }
  }, [space, userId]);

  useEffect(() => {
    const onShareCanvas = async (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!userId || !detail?.image) return;
      if (!confirm("Share this canvas snapshot with your friends?")) return;
      const {error} = await supabase.from("social_posts").insert({
        user_id: userId,
        type: "canvas",
        title: detail.title || saveTitle || "Canvas",
        content: { title: detail.title, author:displayName },
        image_url: detail.image,
      });
      if(error){alert(error.message);return;}
      if(!notesOnly)void loadSocialFeed();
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
    if(journalOnly&&noteId){location.replace(noteLink("/myday"+(isDemo?"/demo":""),noteId,params.get("access")==="write"?"write":"read"));return}
    const openId=noteId;
    if (openId) {
      setCurrentNoteId(openId);
      setView("canvas");
      setSpace("notes");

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
    const rows:Summary[]=[];
    let fields=journalOnly?"id,title,updated_at":"id,title,updated_at,tags,first:canvas_data->0->>type,caption:canvas_data->0->>caption,check:canvas_data->0->cells->0->0->>checkbox,second:canvas_data->1->>type,third:canvas_data->2->>type";
    for(let start=0;;start+=500){
      const page=()=>supabase.from("notes").select(fields).eq("user_id",userId).order("updated_at",{ascending:false}).order("id").range(start,start+499);
      let result=await page();
      if(result.error && !start){
        fields="id,title,updated_at,tags";
        result=await page();
        if(result.error){fields="id,title,updated_at";result=await page()}
      }
      if(result.error||!result.data){alert("Cannot load My Notes. "+result.error?.message);setNotesLoading(false);return}
      rows.push(...(result.data as unknown as Summary[]));
      if(result.data.length<500)break;
    }
    setNotes(rows);
    setNotesLoading(false);
  };

  const getToday = () => localDay();

  const loadMyDayHistory = async () => {
    if (!userId) return;
    const rows: Array<{id:string;date:string;note:string|null;template:string|null;mood:string|null}>=[];
    for(let start=0;;start+=500){
      const {data,error}=await supabase.from("my_day_posts").select("id,date,note,template,mood").eq("user_id",userId)
       .order("date",{ascending:false}).order("id").range(start,start+499);
      if(error||!data){dayMessage(error?.message||"History unavailable");return}
      rows.push(...data);
      if(data.length<500)break;
    }
    setMyDayHistory(rows);
  };

  const loadMyDay = async (date=getToday()) => {
    if (!userId) return;
    const revision=++dayRevision.current;
    readyDay(false);
    dayMessage("");
    await dayQueue.current;
    setDayDate(date);setVersions([]);preview(null);setShareToSocial(false);
    dayTop.current?.scrollIntoView({block:"start"});
    const { data,error } = await supabase.from("my_day_posts").select("*").eq("user_id", userId).eq("date", date).order("updated_at",{ascending:false}).limit(1).maybeSingle();
    if(revision!==dayRevision.current)return;
    if(error){dayMessage("Could not load this day. Try again.");return}
    setMood(data?.mood||"neutral");
    setDayNote(data?.note||"");
    setVersions(historyOf(data?.image_url));
    setDayImage(currentMedia(data?.image_url||null));
    setPostcardTemplate(data?.template||"cool");
    setShareToSocial(!!data?.shared_to_social);
    readyDay(true);
  };

  const dayQueue = useRef(Promise.resolve());
  const feedVersion = useRef(0);
  const [feedError, setFeedError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const saveMyDay = (override?: Partial<{ mood: string; note: string; image: string | null; template: string; shared: boolean }>, explicit=false) => {
    if (!userId) return Promise.resolve();
    if(!dayReady||clearing)return Promise.resolve();
    if(explicit)notify(0);
    dayMessage("Saving…");
    const date = dayDate;
    const work = async () => {
      const lookup = await supabase.from("my_day_posts").select("id,shared_to_social,mood,note,template,image_url,updated_at")
        .eq("user_id",userId).eq("date",date).order("updated_at",{ascending:false}).limit(1).maybeSingle();
      if (lookup.error) throw lookup.error;
      const old = lookup.data;
      const payload = {
        user_id:userId, date, mood:override?.mood ?? mood, note:override?.note ?? dayNote,
        image_url:override?.image !== undefined ? override.image : dayImage,
        template:override?.template ?? postcardTemplate,
        shared_to_social:!!old?.shared_to_social, updated_at:new Date().toISOString(),
      };
      if(override?.shared===true&&!hasPublicContent(payload.note,payload.image_url)){
        throw new Error("Add a message, update, photo or other visible content before sharing.");
      }
      const archived=archiveDay(old,payload);
      const stored={...payload,image_url:archived};
      const mutation=old?supabase.from("my_day_posts").update(stored).eq("id",old.id):null;
      const saved = await (mutation ? (old?.updated_at?mutation.eq("updated_at",old.updated_at):mutation.is("updated_at",null))
        : supabase.from("my_day_posts").insert(stored)).select("id").single();
      if (saved.error) throw saved.error;
      const source = saved.data.id;
      setVersions(historyOf(archived));
      if(old?.mood!==payload.mood)refreshMood(n=>n+1);
      const automatic = override?.shared===undefined && payload.shared_to_social && shareToSocial;
      const shared = automatic ? hasPublicContent(payload.note,payload.image_url) : override?.shared;
      if(override?.shared===undefined && !payload.shared_to_social){
        setShareToSocial(false);
      }
      try {
        if (typeof shared === "boolean") {
          const match = () => supabase.from("social_posts").select("id").eq("user_id",userId)
            .eq("type","myday").eq("source_id",source).order("created_at",{ascending:false});
          const ids:string[]=[];
          const previous = await match();
          if(previous.error)throw previous.error;
          ids.push(...previous.data.map(row=>row.id));
          if(!ids.length || !shared){
            const legacy = await supabase.from("social_posts").select("id").eq("user_id",userId)
              .eq("type","myday").is("source_id",null).eq("content->>date",date).order("created_at",{ascending:false});
            if(legacy.error)throw legacy.error;
            ids.push(...legacy.data.map(row=>row.id));
          }
          if(automatic && shared && !ids.length)throw new Error("No linked post. Use Share to Social to reconnect it.");
          if (shared) {
            const post = {user_id:userId,source_id:source,type:"myday",title:"My Day",
              content:{autoSync:true,note:payload.note,mood:payload.mood,template:payload.template,author:displayName,day:publicMedia(payload.image_url),date},
              image_url:unpack(payload.image_url).photos[0]||null};
            const edit = () => supabase.from("social_posts").update(post).eq("id",ids[0]).eq("user_id",userId).eq("type","myday");
            const result = await (ids.length ? edit() : supabase.from("social_posts").insert(post))
              .select("id,content,image_url").single();
            if(result.error)throw result.error;
            const storedCard=result.data.content;
            if(!storedCard || result.data.image_url!==post.image_url ||
              Object.entries(post.content).some(([key,value])=>storedCard[key]!==value)){
              throw new Error("The returned postcard differs from the saved day.");
            }
          } else if (ids.length) {
            const removed = await supabase.from("social_posts").delete().eq("user_id",userId).in("id",ids).select("id");
            if (removed.error || removed.data?.length !== ids.length) throw removed.error || new Error("Could not unpublish");
          }
          if (shared !== payload.shared_to_social) {
            const flag = await supabase.from("my_day_posts").update({shared_to_social:shared}).eq("id",source).select("id").single();
            if (flag.error) throw flag.error;
          }
          setSyncError('');
          setShareToSocial(shared);
          void loadSocialFeed();
        }
      } catch (error) {
        const code=(error as {code?:string})?.code;
        const message="My Day saved · Social sync failed for "+date+" ("+(code||"verification failed")+"). Open My Day and retry sync.";
        setSyncError(message);
        dayMessage(message);
        return;
      }
      dayMessage(shared ? "Synced to Social" : "");
      if(explicit)notify(Date.now());
      void loadMyDayHistory();
    };
    dayQueue.current = dayQueue.current.then(async ():Promise<void>=>{
      if(typeof navigator.locks?.request==="function"){
        await navigator.locks.request("notestuff:day:"+userId+":"+date,async()=>{await work()});
      }else await work();
    }).catch(e=>dayMessage("Save failed · "+e.message));
    return dayQueue.current;
  };
  const publish = async (shared: boolean) => {
    setPublishing(true);
    try { await saveMyDay({shared}); } finally { setPublishing(false); }
  };
  const loadSocialFeed = async () => {
    if(notesOnly)return;
    const version = ++feedVersion.current;
    setSocialLoading(true);
    setFeedError("");
    const {filter,limit}=searchRef.current;
    const idsFound:string[]=[];
    if(filter.query.trim()||filter.period!=="all"){
      for(let start=0;idsFound.length<=limit;start+=500){
        const part=await supabase.from("social_posts")
          .select("id,title,created_at,day:content->>date,author:content->>author,note:content->>note,mood:content->>mood,design:content->>template" as string)
          .order("created_at",{ascending:false}).order("id").range(start,start+499);
        if(version!==feedVersion.current)return;
        if(part.error||!part.data){setFeedError(part.error?.message||"Search unavailable");setSocialLoading(false);return}
        const results = part.data as unknown as Array<{id:string;created_at:string;day?:string;title?:string;author?:string;note?:string;mood?:string;design?:string}>;
        for(const row of results){
          if(matches(filter,String(row.day||localDay(new Date(row.created_at))),[row.title,row.author,row.note,row.mood,row.design]))idsFound.push(row.id);
        }
        if(part.data.length<500)break;
      }
      if(!idsFound.length){setSocialPosts([]);moreFeed(false);setSocialLoading(false);return}
    }
    const request=supabase.from("social_posts").select("*").order("created_at",{ascending:false}).order("id").limit(limit+1);
    const {data,error}=await (idsFound.length?request.in("id",idsFound.slice(0,limit+1)):request);
    if (version !== feedVersion.current) return;
    if (error || !data) { setFeedError(error?.message || "Feed unavailable"); setSocialLoading(false); return; }
    moreFeed(data.length>limit);
    const posts = groupPosts<any>(data.slice(0,limit));
    setSocialPosts(posts);
    setSocialLoading(false);
    if (!posts.length) return;
    const ids = posts.flatMap(p=>p.postIds);
    const [likes, replies] = await Promise.all([
      supabase.from("social_likes").select("post_id,user_id").in("post_id",ids),
      supabase.from("social_comments").select("post_id,text").in("post_id",ids),
    ]);
    if (version !== feedVersion.current) return;
    setLikedPosts(new Set<string>(posts.filter(p=>likes.data?.some(l=>l.user_id===userId && p.postIds.includes(l.post_id))).map(p=>p.id)));
    setSocialPosts(posts.map(p=>({...p,
      like_count:new Set(likes.data?.filter(l=>p.postIds.includes(l.post_id)).map(l=>l.user_id)).size,
      comment_count:replies.data?.filter(r=>p.postIds.includes(r.post_id) && "body" in decode(r.text)).length || 0,
    })));
  };
  useEffect(()=>{
    if (space !== "social" || !userId) return;
    feedVersion.current++;
    const refresh = () => { if (!document.hidden) void loadSocialFeed(); };
    let active=true;
    void dayQueue.current.then(()=>{if(active)refresh()});
    const channel = supabase.channel("feed:"+userId).on("postgres_changes",
      {event:"*",schema:"public",table:"social_posts"},refresh).subscribe();
    window.addEventListener("focus",refresh);
    return ()=>{active=false;window.removeEventListener("focus",refresh);void supabase.removeChannel(channel);};
  },[space,userId,feedFilter,feedLimit]);

  const related = (id:string):string[] => socialPosts.find(p=>p.id===id)?.postIds ?? [id];
  const toggleLike = async (postId: string) => {
    if (!userId) return;
    const already = likedPosts.has(postId);
    if (already) {
      const {error}=await supabase.from("social_likes").delete().in("post_id", related(postId)).eq("user_id", userId);
      if(error) return alert(error.message);
      setLikedPosts((s) => { const n = new Set(s); n.delete(postId); return n; });
    } else {
      const {error}=await supabase.from("social_likes").insert({ post_id: postId, user_id: userId });
      if(error) return alert(error.message);
      setLikedPosts((s) => new Set(s).add(postId));
    }
    loadSocialFeed();
  };

  const generateStory = async (period: "week" | "month") => {
    if (!userId) return;
    setStoryLoading(true);
    const since = new Date();
    since.setDate(since.getDate() - (period === "week" ? 7 : 30));
    const sinceStr = since.toISOString().slice(0, 10);
    const { data } = await supabase.from("my_day_posts").select("note,mood,date").eq("user_id", userId).gte("date", sinceStr).order("date");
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

  const handleNewNote = async (title:string, items:Seed) => {
    const folder=creatingFolder || "";
    try {
      if (localStorage.getItem("notestuff:draft:new:"+userId)) {
        if (!confirm("An unsaved draft is on this device. Replace it with a new note? Cancel to keep the draft.")) return;
        localStorage.removeItem("notestuff:draft:new:"+userId);
      }
    } catch { /* The editor also works without device storage. */ }
    pickTemplate(null);
    if (leave.current && !(await leave.current())) return;
    resetEditor(v=>v+1);
    setCurrentNoteId(null);
    setSaveTitle(title);
    setSeed(items);

    if (userId) localStorage.removeItem(`notestuff:note:${userId}`);
    const url = new URL(window.location.href);
    url.searchParams.delete("note");
    window.history.replaceState(window.history.state, "", url.toString());
    setView("canvas");
    setSpace("notes");
    setMenuOpen(false);
    setTargetFolder(folder);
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
    const emailAddr=email.trim();
    const problem=friendsReady?await checkHandle(username):"";
    if(problem){setLoading(false);setError(problem);return}
    const { error: signUpError } = await supabase.auth.signUp({
      email: emailAddr,
      password,
      options: {
        emailRedirectTo: window.location.origin+window.location.pathname,
        data: { full_name: fullName.trim(), username: normalize(username) },
      },
    });
    setLoading(false);
    if (signUpError) {
      setError((friendsReady&&await checkHandle(username))||signUpError.message);
    } else {
      setUsername(emailAddr);
      setIsRegistering(false);
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: emailAddr, password });
      if (signInError) setError("Account created. Please sign in.");
    }
  };

  const handleLogout = async () => {
    if(isDemo){resetDemo();return}
    if (leave.current && !(await leave.current())) return;
    showSettings(false);
    await supabase.auth.signOut();
    setResolved(false);
    setSaveTitle("Untitled Note");
    setVersions([]);preview(null);jumpDate.current="";notify(0);filterFeed(initialFilter());filterPast(initialFilter());limitFeed(50);
    dayRevision.current++;readyDay(false);setMyDayHistory([]);setViewingHistory(null);
    setSyncError("");setSocialPosts([]); setDayNote(""); setDayImage(null); setShareToSocial(false);
    window.history.replaceState({}, "", window.location.pathname);
    setMenuOpen(false);
    setUsername("");
    setPassword("");
    setConfirmPassword("");
    setNotes([]);chooseCategory(null);
    setCurrentNoteId(null);
    setView("notes");
    setSpace(brand.home);
  };

  const library=useRef<Record<string,{path:string;query:string;az:boolean;scroll:number}>>({});
  const libraryKey=categoryFilter||"home";
  const libraryState=library.current[libraryKey]??={path:"",query:"",az:false,scroll:0};
  const route={space,view,categoryFilter,currentNoteId,saveTitle,targetFolder,dayDate,openComments};
  type Route=typeof route;
  const keyOf=(r:Route)=>r.space==="notes"?(r.view==="canvas"?"edit:"+(r.currentNoteId||"draft"):"library:"+r.categoryFilter):r.space==="myday"?"day:"+r.dayDate:"social";
  const trail=useRef<Route[]>([]);
  const last=useRef<Route|null>(null);
  const restoring=useRef(false);
  const pendingBack=useRef(false);
  const main=useRef<HTMLElement>(null);
  const shell=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const viewport=window.visualViewport,root=shell.current;
    if(!root||!viewport||space!=="notes"||view!=="canvas")return;
    const reset=()=>{
      root.style.removeProperty("height");
      root.style.removeProperty("top");
      delete root.dataset.keyboard;
    };
    const fit=()=>{
      if(viewport.scale!==1){reset();return}
      root.style.height=viewport.height+"px";
      root.style.top=viewport.offsetTop+"px";
      root.dataset.keyboard=String(window.innerHeight-viewport.height>120);
    };
    fit();
    viewport.addEventListener("resize",fit);
    viewport.addEventListener("scroll",fit);
    return ()=>{
      viewport.removeEventListener("resize",fit);
      viewport.removeEventListener("scroll",fit);
      reset();
    };
  },[space,view,isLoggedIn]);
  const offsets=useRef<Record<string,number>>({});
  useEffect(()=>{
    if(!isLoggedIn||!resolved){
      last.current=null;trail.current=[];restoring.current=false;library.current={};offsets.current={};return;
    }
    if(space==="myday"&&!dayReady)return;
    const prev=last.current;
    const key=keyOf(route);
    if(!prev||key!==keyOf(prev)){
      if(prev&&!restoring.current&&keyOf(prev)!=="edit:draft"){
        trail.current.push(prev);
        if(trail.current.length>100)trail.current.shift();
      }
      restoring.current=false;
      const el=main.current?.firstElementChild;
      if(el&&space!=="notes")el.scrollTop=offsets.current[key]||0;
    }
    last.current=route;
  },[isLoggedIn,resolved,space,view,currentNoteId,categoryFilter,dayDate,dayReady,saveTitle,targetFolder,openComments]);
  useBack(!!previewVersion,()=>preview(null),14);
  useBack(!!viewingHistory,()=>setViewingHistory(null),13);
  useBack(showShareConfirm,()=>setShowShareConfirm(false),15);
  useBack(settings,()=>showSettings(false),15);
  useBack(menuOpen,()=>setMenuOpen(false),12);
  useBack(creatingFolder!==null,()=>pickTemplate(null),15);
  useBack(space==="social"&&!!openComments,()=>setOpenComments(null),4);
  useBack(space==="social"&&!!(feedFilter.query||feedFilter.period!=="all"),()=>{filterFeed(initialFilter());limitFeed(50)});
  const back=async()=>{
    if(dismissLayer()||pendingBack.current||clearing)return;
    const details=main.current?.querySelectorAll("details[open]");
    if(details?.length){
      if(pastFilter.query||pastFilter.period!=="all"){filterPast(initialFilter());return}
      details[details.length-1].removeAttribute("open");return;
    }
    pendingBack.current=true;
    try{
      if(leave.current&&!(await leave.current()))return;
      const prev=trail.current.pop();
      if(!prev){
        if(notesOnly){
          if(view==="canvas"||categoryFilter){setView("notes");chooseCategory(null);setCurrentNoteId(null);void loadNotesList()}
          return;
        }
        if(space==="myday"&&dayDate===getToday())return;
        restoring.current=true;
        if(space==="myday")void loadMyDay();
        else {jumpDate.current=getToday();setSpace("myday")}
        return;
      }
      restoring.current=true;
      if(prev.space==="myday"){
        if(space==="myday")void loadMyDay(prev.dayDate);
        else jumpDate.current=prev.dayDate;
      }
      setSpace(prev.space);setView(prev.view);chooseCategory(prev.categoryFilter);
      setCurrentNoteId(prev.currentNoteId);
      setSaveTitle(notes.find(n=>n.id===prev.currentNoteId)?.title||prev.saveTitle);
      setTargetFolder(prev.targetFolder);setOpenComments(prev.openComments);
      if(prev.space==="notes"&&prev.view==="canvas")resetEditor(i=>i+1);
    }finally{pendingBack.current=false}
  };
  useBrowserBack(isLoggedIn&&resolved,()=>void back());
  const deleteNote=async(n:Summary)=>{
    if(!userId||!confirm('Permanently delete “'+(n.title||"Untitled")+'”? This cannot be undone.'))return;
    const {error,data}=await supabase.from("notes").delete().eq("user_id",userId).eq("id",n.id).select("id").single();
    if(error||!data){alert(error?.message||"Note was not deleted.");return}
    trail.current=trail.current.filter(r=>!(r.space==="notes"&&r.view==="canvas"&&r.currentNoteId===n.id))
      .map(r=>r.currentNoteId===n.id?{...r,currentNoteId:null,view:"notes" as const}:r);
    if(currentNoteId===n.id){
      setCurrentNoteId(null);setSaveTitle("Untitled Note");
      localStorage.removeItem("notestuff:note:"+userId);
      const url=new URL(location.href);url.searchParams.delete("note");history.replaceState(history.state,"",url);
    }
    setNotes(rows=>rows.filter(row=>row.id!==n.id));
  };
  const [clearing,setClearing]=useState(false);
  const clearDay=async(date=dayDate,id?:string)=>{
    if(!userId||clearing||publishing||!confirm("Delete "+date+"? This hides the day, its history, Social post, comments and reactions. A copy stays in storage."))return;
    setClearing(true);
    try{
      await dayQueue.current;
      if(!id){
        const row=await supabase.from("my_day_posts").select("id").eq("user_id",userId).eq("date",date).maybeSingle();
        if(row.error)throw row.error;
        id=row.data?.id;
      }
      if(id){
        const {error}=await supabase.rpc("ns_archive_day",{day_key:id});
        if(error)throw new Error(error.message);
      }
      setViewingHistory(null);setStory("");
      trail.current=trail.current.filter(r=>r.space!=="myday"||r.dayDate!==date);
      if(date===dayDate){preview(null);notify(0);await loadMyDay(date)}
      void loadMyDayHistory();void loadSocialFeed();
      dayMessage("Day deleted");
    }catch(e){alert("Could not delete day · "+String(e))}
    finally{setClearing(false)}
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
              <Logo size={24} />
            </div>
            <h1 className={"text-2xl font-bold "+(journalOnly?"text-orange-600":"text-indigo-600")}>{brand.name}</h1>
            <p className="text-sm text-zinc-500 mt-1">{brand.description}</p>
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
                  <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="username" autoComplete="username" autoCorrect="off" autoCapitalize="none" maxLength={30} required />
                  {friendsReady&&<UsernameHint value={username}/>}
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

  const openLibraryNote=(note:Summary)=>{
    setSpace("notes");setMenuOpen(false);setCurrentNoteId(note.id);
    setSaveTitle(note.title||"Untitled");setView("canvas");setTargetFolder("");
  };
  const libraryTree=<NoteTree key="notes" notes={notes} active={space==="notes"} current={currentNoteId}
    browse={kind=>go(()=>{chooseCategory(kind);setSpace("notes");setMenuOpen(false);setView("notes");void loadNotesList()})}
    open={note=>go(()=>openLibraryNote(note))}/>;
  const spaces = [
    { id: "myday" as Space, label: "My Day", icon: Sun },
    { id: "social" as Space, label: "Social", icon: Users },
    { id: "notes" as Space, label: "My Notes", icon: FolderOpen },
  ].filter(({id})=>notesOnly?id==="notes":journalOnly?id!=="notes":true);

  return (
    <div ref={shell} className={(space==="notes"&&view==="canvas"?"fixed inset-x-0 top-0 ":"")+"group/shell flex h-[100dvh] overflow-hidden bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"}>
      {isDemo&&tour&&<div className="fixed inset-0 z-[200] bg-black/50 grid place-items-center p-4" onClick={()=>setTour(false)}>
        <section role="dialog" aria-modal="true" aria-label="Explore NoteStuff" onClick={e=>e.stopPropagation()} className="max-w-md w-full bg-white dark:bg-zinc-900 rounded-3xl p-5 shadow-xl max-h-[88dvh] overflow-auto">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Explore Maya’s workspace</h2><button aria-label="Close tour" onClick={()=>setTour(false)} className="p-2"><X size={18}/></button></div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4">Try any edit. This fictional workspace resets on refresh. {journalOnly?"Emails are simulated.":"Calls and emails are simulated."}</p>
          {[
            {title:"Personalize a postcard",hint:"Move a sticker, change the music or restore a past day.",act:()=>{setSpace("myday");void loadMyDay()}},
            {title:"Catch up with friends",hint:"Reply to Theo, check moods or find @alexruns.",act:()=>setSpace("social")},
            {title:"Explore the note library",hint:"Try a checklist, a weekly plan or the trip budget.",act:()=>{chooseCategory(null);setSpace("notes");setView("notes");void loadNotesList()}},
            {title:"Open the project canvas",hint:"Edit the diagram. Open Chat to try a call and summarize it.",act:()=>{const n=notes.find(n=>n.id==="trail-map");if(n)openLibraryNote(n);else alert("Reset the demo to restore this note.")}},
            {title:"Edit Maya’s profile",hint:"Try a new bio, avatar or email verification.",act:()=>showSettings(true)}
          ].filter((_,i)=>i===4||(i<2?!notesOnly:!journalOnly)).map((v,i)=><button key={v.title} className="w-full flex text-left gap-3 py-3 border-t border-zinc-200 dark:border-zinc-700" onClick={()=>{setTour(false);if(v.title==="Edit Maya’s profile")v.act();else void go(v.act)}}>
            <span className="rounded-full bg-indigo-100 text-indigo-800 size-7 grid place-items-center shrink-0 text-xs font-bold">{i+1}</span><span><strong className="block text-sm">{v.title}</strong><span className="text-xs text-zinc-500 dark:text-zinc-400">{v.hint}</span></span>
          </button>)}
          <div className="flex items-center justify-between mt-3"><button className="text-sm text-indigo-500" onClick={()=>resetDemo()}>Reset demo</button>
          <button className="text-sm font-semibold rounded-xl px-4 py-2 bg-indigo-600 text-white" onClick={async()=>{try{await navigator.clipboard.writeText(demoUrl());alert("Demo link copied")}catch{prompt("Copy demo link",demoUrl())}}}>Copy demo link</button></div>
        </section>
      </div>}
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shrink-0">
        <div className="flex items-center gap-2 px-5 py-4 border-b">
          <div className={"w-8 h-8 rounded-lg flex items-center justify-center text-white "+(journalOnly?"bg-orange-600":"bg-indigo-600")}>
            <Logo size={18} />
          </div>
          <span className={"font-bold text-lg "+(journalOnly?"text-orange-600":"text-indigo-600")}>{brand.name}</span>
        </div>
        <nav className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1">
          {spaces.map((s) => {
            if(s.id==="notes")return libraryTree;
            const Icon = s.icon;
            const active = space === s.id;
            return (
              <button
                key={s.id}
                onClick={() => go(() => { setSpace(s.id);  })}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition ${active ? "bg-indigo-600 text-white" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"}`}
              >
                <Icon size={18} />
                <span>{s.label}{s.id==="social"&&inbox.unread>0&&<span aria-label={inbox.unread+" unread mood updates"} className="ml-1 inline-block rounded-full bg-indigo-600 text-white px-1.5 text-[11px]">{inbox.unread}</span>}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t space-y-1">
          {profileButton}
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 text-sm">
            <LogOut size={16} /> {isDemo?"Reset demo":"Log out"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-0 min-w-0">
        {/* Top bar */}
        <header className="flex items-center justify-between px-2 py-2 md:px-4 md:py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setMenuOpen(true)} className="md:hidden p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <Menu size={20} />
            </button>
            {isLoggedIn && (
              <button aria-label="Back" onClick={()=>void back()} className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800">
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
                <p className="hidden md:block text-xs text-zinc-500">Click the name to rename</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isDemo?<button onClick={()=>setTour(true)} className="shrink-0 rounded-full bg-indigo-100 dark:bg-indigo-950 px-3 py-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200">Demo tour ↗</button>:<div className="hidden lg:block max-w-28 truncate text-sm text-zinc-500">{user}</div>}
          </div>
        </header>

        {/* Mobile menu overlay */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
            <div className="relative w-72 max-w-[80vw] h-full bg-white dark:bg-zinc-900 shadow-xl flex flex-col">
              <div className="flex items-center justify-between p-4 border-b">
                <span className="font-semibold">{brand.name}</span>
                <button onClick={() => setMenuOpen(false)} className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><X size={18} /></button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1">
                {profileButton}
                {spaces.map((s) => {
                  if(s.id==="notes")return libraryTree;
            const Icon = s.icon;
                  return (
                    <button key={s.id} onClick={() => go(() => { setSpace(s.id); setMenuOpen(false);  })} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left">
                      <Icon size={18} /> <span>{s.label}{s.id==="social"&&inbox.unread>0&&<span aria-label={inbox.unread+" unread mood updates"} className="ml-1 inline-block rounded-full bg-indigo-600 text-white px-1.5 text-[11px]">{inbox.unread}</span>}</span>
                    </button>
                  );
                })}
              </div>
              <div className="p-3 border-t">
                <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 text-left">
                  <LogOut size={18} /> {isDemo?"Reset demo":"Log out"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Content area */}
        <main ref={main} onScrollCapture={e=>{if(e.target===main.current?.firstElementChild)offsets.current[keyOf(route)]=(e.target as HTMLElement).scrollTop}} className="flex-1 min-h-0 overflow-hidden relative">
          {space==="notes"&&view==="notes"&&hasDraft&&<button className="absolute z-30 bottom-4 right-4 bg-indigo-600 rounded-full px-4 py-2 text-white shadow" onClick={()=>{setCurrentNoteId(null);setSaveTitle("Untitled Note");resetEditor(v=>v+1);setView("canvas")}}>Resume draft</button>}
          {creatingFolder!==null && <TemplatePicker close={()=>pickTemplate(null)} create={handleNewNote}/>}
          {space === "notes" && view === "notes" && (
            <Notebook remove={deleteNote} library={libraryState} key={categoryFilter||"home"} kind={categoryFilter} choose={chooseCategory} clear={()=>chooseCategory(null)} notes={notes} loading={notesLoading} tag={addTagToNote}
              create={async folder=>pickTemplate(folder)}
              open={openLibraryNote}/>
          )}

          {resolved && space === "notes" && view === "canvas" && (
            <Canvas seed={seed} savedKind={notes.find(n=>n.id===currentNoteId)?.tags?.find(tag=>tag.startsWith("notestuff:type:"))}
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
                  <div ref={dayTop} className="flex items-center justify-between">
                    <h2 className="text-xl font-bold tracking-tight">My Day</h2>
                    {dayReady&&<span className="text-xs text-zinc-500">{dayDate===today?"Today · ":""}{dayDate}</span>}
                  </div>
                  {dayReady&&dayDate!==today&&<button className="text-sm text-indigo-500 mt-2" onClick={()=>void loadMyDay()}>Back to today</button>}
                </div>

                  {isDemo&&<button onClick={()=>setTour(true)} className="text-left w-full rounded-xl px-3 py-2 mb-2 text-xs bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">You’re exploring as Maya. Edits reset on refresh. <b>Take a tour →</b></button>}
                  <div className="text-xs mb-2" role="status">{dayStatus}</div>
                  {dayReady&&userId&&<MoodHistory key={userId+dayDate} me={userId} date={dayDate} revision={moodRevision}/>}
                  {dayReady&&shareToSocial&&<div className="text-xs mb-2">
                    Friends can see this day and receive mood updates. Attached notes stay private.
                  </div>}
                  {snack>0 && <div role="status" className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[80] rounded-full shadow-xl bg-zinc-950 text-white text-sm py-3 px-5 whitespace-nowrap"><span className="text-emerald-300 mr-2">✓</span>Day saved</div>}
                  {clearing?<p>Clearing day…</p>:dayReady?<Studio notes={notes} openNote={id=>{
                    const note=notes.find(n=>n.id===id);
                    if(note){
                      if(journalOnly)window.open(noteLink("/myday"+(isDemo?"/demo":""),note.id),"_blank","noopener,noreferrer");
                      else void go(()=>openLibraryNote(note));
                    }
                  }} key={dayDate} saveDay={()=>void saveMyDay({},true)} date={dayDate} shared={shareToSocial}
                    value={{mood,note:dayNote,image:dayImage,template:postcardTemplate}}
                    update={(patch,save=true)=>{
                      if(patch.mood!==undefined)setMood(patch.mood);
                      if(patch.template!==undefined)setPostcardTemplate(patch.template);
                      if(patch.image!==undefined)setDayImage(patch.image);
                      if(patch.note!==undefined)setDayNote(patch.note);
                      if(save)void saveMyDay(patch);else dayMessage("Editing…");
                    }}/>:dayStatus?<button onClick={()=>void loadMyDay(dayDate)}>Retry</button>:<p>Loading postcard…</p>}

                  {/* Share toggle */}
                  <div className="mt-3 py-4 border-y border-zinc-200 dark:border-zinc-700 flex items-center justify-between">
                    <span className="text-sm font-medium flex items-center gap-1.5">
                      Share to Social
                    </span>
                    <button role="switch" aria-label="Make My Day public" aria-checked={shareToSocial} disabled={publishing||!dayReady}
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

                <div className="text-xs mt-2 mb-4 leading-5 text-slate-500 dark:text-zinc-400">
                 {shareToSocial?<><p className="text-amber-700 dark:text-amber-300">Saved edits and restored versions update this post automatically. Turn sharing off before making private edits.</p>
                 <button className="font-semibold text-indigo-500 py-2" disabled={publishing||!dayReady} onClick={()=>setShowShareConfirm(true)}>Sync now</button></>:
                 "Private by default. Sharing makes your post, photos and location visible to your accepted friends on Social."}
                </div>
                {dayReady&&<button className="text-sm text-red-600 dark:text-red-400 mb-4 py-2" disabled={clearing||publishing} onClick={()=>clearDay()}>Delete day</button>}
                {dayReady&&<details className="py-3 border-y border-slate-200 dark:border-zinc-700">
                 <summary className="cursor-pointer font-medium text-sm">Version history · {versions.length}</summary>
                 {!versions.length&&<p className="text-xs py-2">Earlier versions will appear here after you edit a saved day.</p>}
                 <div className="max-h-60 overflow-auto">{versions.map((v,i)=><button key={i} className="block text-left w-full py-3 text-sm border-b border-slate-100 dark:border-zinc-700" onClick={()=>preview(v)}>
                  <span className="text-xs opacity-70">{new Date(v.updated_at).toLocaleString()} · {v.mood}</span>
                  <span className="block truncate">{v.note||v.template}</span>
                 </button>)}</div>
                </details>}
                {previewVersion&&<div className="fixed inset-0 z-[80] bg-black/50 grid place-items-center p-4">
                 <section role="dialog" aria-label="Previous version" className="rounded-2xl p-5 bg-white dark:bg-zinc-900 w-full max-w-lg max-h-[90dvh] overflow-auto">
                  <p>{new Date(previewVersion.updated_at).toLocaleString()}</p>
                  <Postcard {...previewVersion} date={dayDate} image={previewVersion.image_url}/>
                  <p className="text-sm mb-4">Restoring keeps the current version in history. {shareToSocial?"This version will also replace your Social post.":"Social stays unchanged."}</p>
                  <div className="flex justify-between"><button onClick={()=>preview(null)}>Cancel</button>
                   <button className="rounded-xl px-4 py-2 bg-indigo-600 text-white" onClick={()=>{
                    const v=previewVersion;preview(null);setMood(v.mood);setDayImage(v.image_url);setDayNote(v.note);setPostcardTemplate(v.template);
                    void saveMyDay({note:v.note,mood:v.mood,image:v.image_url,template:v.template},true);
                   }}>Restore version</button></div>
                 </section>
                </div>}
                <details className="py-3 border-b">
                  <summary className="cursor-pointer text-sm font-medium">Weekly & monthly stories</summary>
                  <div className="flex gap-2 mb-3">
                    <button onClick={() => generateStory("week")} disabled={storyLoading} className="px-3 py-1.5 text-xs rounded-lg bg-indigo-600 text-white disabled:opacity-60">Weekly</button>
                    <button onClick={() => generateStory("month")} disabled={storyLoading} className="px-3 py-1.5 text-xs rounded-lg border disabled:opacity-60">Monthly</button>
                  </div>
                  {storyLoading && <p className="text-xs text-zinc-400">Generating…</p>}
                  {story && !storyLoading && <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{story}</p>}
                </details>

                {/* Past days */}
                <details className="py-3">
                  <summary className="cursor-pointer text-sm font-medium mb-2">Past days {myDayHistory.length > 0 ? `(${myDayHistory.length})` : ""}</summary>
                  <PostSearch filter={pastFilter} change={filterPast}/>
                  {past.length===0 && myDayHistory.length>0 && <p className="text-sm">No matching posts.</p>}
                  {myDayHistory.length === 0 && <p className="text-xs text-zinc-400">No past posts yet. Your saved postcards appear here.</p>}
                  <div className="space-y-2">
                    {past.map((h) => (
                      <button
                        key={h.id}
                        onClick={async () => {
                          const {data,error}=await supabase.from("my_day_posts").select("*").eq("id",h.id).eq("user_id",userId).single();
                          if(error)alert(error.message);else setViewingHistory(data);
                        }}
                        className="w-full text-left p-3 rounded-xl bg-white dark:bg-zinc-900 border text-sm hover:shadow"
                      >
                        <div className="font-medium">{h.date}</div>
                        <div className="text-xs text-zinc-500 truncate">{h.note || "—"}</div>
                        <div className="text-[10px] text-zinc-400 mt-1 capitalize">{h.template} · {h.mood}</div>
                      </button>
                    ))}
                  </div>
                </details>

                {viewingHistory && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setViewingHistory(null)}>
                    <div className="bg-white dark:bg-zinc-900 rounded-2xl p-5 max-w-sm w-full mx-4 max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                      <div className="text-sm text-zinc-500 mb-1">{viewingHistory.date}</div>
                      <Postcard {...viewingHistory} image={currentMedia(viewingHistory.image_url)}/>
                      <button className="w-full rounded-xl py-2 bg-indigo-600 text-white mb-2" onClick={()=>{setViewingHistory(null);void loadMyDay(viewingHistory.date)}}>Edit day & photos</button>
                    <button className="w-full py-3 text-red-500" disabled={clearing||publishing} onClick={()=>clearDay(viewingHistory.date,viewingHistory.id)}>Delete this day</button>
                      <button onClick={() => setViewingHistory(null)} className="w-full py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-sm">Close</button>
                    </div>
                  </div>
                )}


              </div>
            </div>
          )}

          {space === "social" && (
            <div ref={feedBox} className="h-full overflow-auto p-4 md:p-6">
              <div className="max-w-lg mx-auto">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold">Friends feed</h2>
                  <button title="Create a My Day postcard" onClick={()=>setSpace("myday")} className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"><Plus size={20} /></button>
                </div>
                {friendsReady&&userId&&<Friends key={userId} me={userId} changed={()=>{setSocialPosts([]);void loadSocialFeed();inbox.retry()}}/>}
                {userId&&<MoodInbox inbox={inbox}/>}
                <PostSearch filter={feedFilter} change={f=>{filterFeed(f);limitFeed(50)}}/>

                <button className="text-sm text-indigo-500 mb-3" onClick={loadSocialFeed}>Refresh feed</button>
                {hasMore && <button className="ml-4 text-sm text-indigo-500" onClick={()=>limitFeed(n=>n+50)}>Show older posts</button>}
                {syncError && <p role="alert" className="text-sm text-red-500">{syncError}</p>}
                {feedError && <p role="alert">{feedError}</p>}
                {socialLoading && <div className="text-center text-zinc-400 py-8">Loading feed…</div>}
                {!socialLoading && socialPosts.length === 0 && (
                  <div className="text-center text-zinc-500 py-12">{feedFilter.query||feedFilter.period!=="all"?"No matching posts.":"No shared posts yet."}</div>
                )}
                <div className="space-y-4">
                  {socialPosts.map((post) => {
                    const name = post.user_id === userId ? displayName || "You" : post.content?.author || "Member";
                    const time = new Date(post.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
                    return (
                      <div key={post.id} data-feed-post={post.id} className="bg-white dark:bg-zinc-900 rounded-xl border p-4">
                        <div className="flex items-center gap-3 mb-3">
                          <Avatar name={name} src={avatars[post.user_id]}/>
                          <div>
                            <div className="font-medium text-sm">{name}</div>
                            <div className="text-xs text-zinc-500">{post.type === "myday" ? "Shared from My Day" : "Shared a Canvas"} · {time}</div>
                          </div>
                        </div>
                        {post.type === "myday" ? (
                          <div className="-mx-4">
                            <Postcard active={audiblePost===post.id} template={post.content?.template} note={post.content?.note}
                              mood={post.content?.mood} date={post.content?.date} weather={post.content?.weather} image={post.content?.day||post.image_url}/>
                            {post.user_id===userId&&<button className="mx-4 text-sm font-medium text-indigo-500" onClick={()=>{jumpDate.current=post.content?.date||post.created_at.slice(0,10);setSpace("myday")}}>Edit day & photos</button>}
                          </div>
                        ) : <>
                          {post.title && <p className="text-sm font-medium mb-2">{post.title}</p>}
                          {post.image_url && <img src={post.image_url} alt="Canvas" className="w-full rounded-lg mb-3 object-contain" />}
                        </>}
                        <div className="flex items-center gap-4 text-zinc-500 text-sm">
                          <button onClick={() => toggleLike(post.id)} className={`flex items-center gap-1 hover:text-red-500 ${likedPosts.has(post.id) ? "text-red-500" : ""}`}>
                            <Heart size={16} fill={likedPosts.has(post.id) ? "currentColor" : "none"} /> {post.like_count || 0}
                          </button>
                          <button onClick={() => { setOpenComments(openComments === post.id ? null : post.id); }} className="flex items-center gap-1 hover:text-indigo-500">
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
                        {openComments === post.id && userId && <Discussion key={post.id} postId={post.id} ids={post.postIds} user={userId} name={displayName} refresh={loadSocialFeed}/>}
                      </div>
                    );
                  })}
                </div>

              </div>
            </div>
          )}
        </main>

        {/* Mobile Bottom Navigation */}
        {!notesOnly&&<nav className="md:hidden group-data-[keyboard=true]/shell:hidden flex items-center justify-around border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] shrink-0">
          {spaces.map((s) => {
            const Icon = s.icon;
            const active = space === s.id;
            return (
              <button
                key={s.id}
                onClick={() => go(() => { setSpace(s.id); if (s.id === "notes") { chooseCategory(null);setView("notes"); loadNotesList(); } })}
                className={`flex flex-col items-center gap-0.5 px-4 py-1 text-xs ${active ? "text-indigo-600" : "text-zinc-500"}`}
              >
                <Icon size={22} />
                <span>{s.label}{s.id==="social"&&inbox.unread>0&&<span aria-label={inbox.unread+" unread mood updates"} className="ml-1 inline-block rounded-full bg-indigo-600 text-white px-1.5 text-[11px]">{inbox.unread}</span>}</span>
              </button>
            );
          })}
        </nav>}
      </div>

      {/* Share confirmation dialog */}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[120] flex justify-center">
        {profileSavedAt>0&&<div className="rounded-full bg-emerald-800 text-white px-5 py-3 text-sm font-semibold shadow-lg">✓ Profile saved</div>}
      </div>
      {settings&&userId&&<Profile key={userId} id={userId} initial={displayName} close={()=>showSettings(false)} saved={(name,photo)=>{
        setDisplayName(name);setAvatars(old=>({...old,[userId]:photo}));
        showSettings(false);setProfileSavedAt(Date.now());
      }}/>}
      {showShareConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowShareConfirm(false)}>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold mb-2">Share to Social?</h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-5">
              Your current post and future saved edits, including restored versions, will be visible to your accepted friends on Social, including your photos, signature and any location you added. Friends receive a notification when you share or change your mood. Attached notes and previous versions stay private. Continue?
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
                Share & sync
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
