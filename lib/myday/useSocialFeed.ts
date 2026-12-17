import {useState,useRef,useEffect} from "react";
import {supabase} from "@/lib/supabase";
import {localDay,initialFilter,matches} from "@/lib/postSearch";
import { decode } from "@/lib/thread";
import { groupPosts } from "@/lib/groupPosts";

export function useSocialFeed(userId:string|null,visible:boolean,dayQueue:{current:Promise<void>}){
  const [socialPosts, setSocialPosts] = useState<any[]>([]);
  const feedBox=useRef<HTMLDivElement>(null);
  const [audiblePost,setAudiblePost]=useState<string|null>(null);
  useEffect(()=>{
    const box=feedBox.current;
    if(!visible||!box){setAudiblePost(null);return}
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
  },[visible,socialPosts]);
  const [socialLoading, setSocialLoading] = useState(false);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());
  const [feedFilter,filterFeed]=useState<ReturnType<typeof initialFilter>>({query:"",period:"all",date:""});
  const [feedLimit,limitFeed]=useState(50);
  const [hasMore,moreFeed]=useState(false);
  const searchRef=useRef({filter:feedFilter,limit:feedLimit});
  searchRef.current={filter:feedFilter,limit:feedLimit};
  const feedVersion = useRef(0);
  const [feedError, setFeedError] = useState("");
  useEffect(()=>{
    setSocialPosts([]);setLikedPosts(new Set());setOpenComments(null);
    setFeedError("");moreFeed(false);setSocialLoading(false);
    return ()=>{feedVersion.current++};
  },[userId]);
  const loadSocialFeed = async () => {
    if(!userId||!visible)return;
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
    if (error || !data) { setSocialPosts([]); setFeedError(error?.message || "Feed unavailable"); setSocialLoading(false); return; }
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
    if (!visible || !userId) return;
    feedVersion.current++;
    const refresh = () => { if (!document.hidden) void loadSocialFeed(); };
    let active=true;
    void dayQueue.current.then(()=>{if(active)refresh()});
    const channel = supabase.channel("feed:"+userId).on("postgres_changes",
      {event:"*",schema:"public",table:"social_posts"},refresh).subscribe();
    window.addEventListener("focus",refresh);
    return ()=>{active=false;feedVersion.current++;window.removeEventListener("focus",refresh);void supabase.removeChannel(channel);};
  },[visible,userId,feedFilter,feedLimit]);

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

  return {socialPosts,setSocialPosts,feedBox,audiblePost,socialLoading,openComments,setOpenComments,
    likedPosts,feedFilter,filterFeed,limitFeed,hasMore,feedError,loadSocialFeed,toggleLike};
}
