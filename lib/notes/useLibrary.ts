import {useState,useRef,useEffect} from "react";
import {supabase} from "@/lib/supabase";
import type {Summary} from "@/lib/noteKinds";

// My Day needs only titles and identifiers for the private attachment picker.
export function useLibrary(userId:string|null,journalOnly:boolean){
  const [notes, setNotes] = useState<Summary[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const generation=useRef(0);
  useEffect(()=>{
    setNotes([]);setNotesLoading(false);
    return ()=>{generation.current++};
  },[userId]);
  const loadNotesList = async () => {
    if (!userId) return;
    const key=++generation.current;
    setNotesLoading(true);
    const rows:Summary[]=[];
    let fields=journalOnly?"id,title,updated_at":"id,title,updated_at,tags,first:canvas_data->0->>type,caption:canvas_data->0->>caption,check:canvas_data->0->cells->0->0->>checkbox,second:canvas_data->1->>type,third:canvas_data->2->>type";
    for(let start=0;;start+=500){
      const page=()=>supabase.from("notes").select(fields).eq("user_id",userId).order("updated_at",{ascending:false}).order("id").range(start,start+499);
      let result=await page();
      if(result.error && !start && !journalOnly){
        fields="id,title,updated_at,tags";
        result=await page();
        if(result.error){fields="id,title,updated_at";result=await page()}
      }
      if(key!==generation.current)return;
      if(result.error||!result.data){alert("Cannot load My Notes. "+result.error?.message);setNotesLoading(false);return}
      rows.push(...(result.data as unknown as Summary[]));
      if(result.data.length<500)break;
    }
    setNotes(rows);
    setNotesLoading(false);
  };
  const addTagToNote = async (noteId: string, tag: string) => {
    const note = notes.find((n) => n.id === noteId);
    if (!note || !tag.trim()) return;
    const tags = Array.from(new Set([...(note.tags || []), tag.trim()]));
    const {error}=await supabase.from("notes").update({ tags }).eq("id", noteId);
    if(error) alert(error.message);
    loadNotesList();
  };

  return {notes,setNotes,notesLoading,loadNotesList,addTagToNote};
}
