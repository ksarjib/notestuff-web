import {useState,useRef,useEffect} from "react";
import {supabase} from "@/lib/supabase";
import {localDay} from "@/lib/postSearch";

export function useHistory(userId:string|null,dayMessage:(message:string)=>void){
  const [myDayHistory, setMyDayHistory] = useState<any[]>([]);
  const [story, setStory] = useState("");
  const [storyLoading, setStoryLoading] = useState(false);
  const generation=useRef(0),storyVersion=useRef(0);
  useEffect(()=>{
    setMyDayHistory([]);setStory("");setStoryLoading(false);
    return ()=>{generation.current++;storyVersion.current++};
  },[userId]);
  const loadMyDayHistory = async () => {
    if (!userId) return;
    const key=++generation.current;
    const rows: Array<{id:string;date:string;note:string|null;template:string|null;mood:string|null}>=[];
    for(let start=0;;start+=500){
      const {data,error}=await supabase.from("my_day_posts").select("id,date,note,template,mood").eq("user_id",userId)
       .order("date",{ascending:false}).order("id").range(start,start+499);
      if(key!==generation.current)return;
      if(error||!data){dayMessage(error?.message||"History unavailable");return}
      rows.push(...data);
      if(data.length<500)break;
    }
    setMyDayHistory(rows);
  };
  const generateStory = async (period: "week" | "month") => {
    if (!userId) return;
    const key=++storyVersion.current;
    setStoryLoading(true);
    const since = new Date();
    since.setDate(since.getDate() - (period === "week" ? 6 : 29));
    const sinceStr = localDay(since);
    const { data,error } = await supabase.from("my_day_posts").select("note,mood,date").eq("user_id", userId).gte("date", sinceStr).order("date");
    if(key!==storyVersion.current)return;
    if(error){setStoryLoading(false);dayMessage("Story unavailable. Try again.");return}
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
  return {myDayHistory,setMyDayHistory,loadMyDayHistory,story,setStory,storyLoading,generateStory};
}
