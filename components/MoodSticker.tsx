import {useId} from "react";
const palette:Record<string,string[]>={
 happy:["#ffef86","#ffae24"],sad:["#ace7ff","#6198ff"],neutral:["#dcdaff","#9e91ee"],angry:["#ffac82","#ff5757"],
 peaceful:["#b6fbd3","#48c6ac"],creative:["#ffd3fb","#c977ef"],focused:["#97e8ff","#43b6d9"],romantic:["#ffccda","#ff76a7"],energetic:["#ffea78","#ff7b38"],reflective:["#c7daff","#8292db"]
};
export default function MoodSticker({mood,size=36}:{mood:string;size?:number}){
 const id="face"+useId().replace(/[^a-z0-9]/gi,"");
 const k=mood.toLowerCase(),[light,dark]=palette[k]||palette.neutral;
 const eyes=k==="happy"||k==="energetic",quiet=k==="peaceful"||k==="reflective",stern=k==="focused"||k==="angry";
 return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64" style={{filter:"drop-shadow(0 2px 1px #24163926)",flexShrink:0}}>
  <defs><radialGradient id={id} cx=".36" cy=".23" r=".83"><stop stopColor={light}/><stop offset="1" stopColor={dark}/></radialGradient></defs>
  <path d="M5 34C5 15 16 6 32 6S59 15 59 34Q59 58 32 58T5 34Z" stroke="white" strokeWidth="4" fill={"url(#"+id+")"}/>
  <path d="M15 21Q18 15 26 14" fill="none" stroke="#ffffffaa" strokeWidth="4" strokeLinecap="round"/>
  {[21,43].map(x=><g key={x} transform={"translate("+x+" 31) scale("+(x===21?1:-1)+" 1)"}>
   <ellipse cx="-3" cy="7" rx="5" ry="3" fill="#ff537e" opacity=".4"/>
   {k==="romantic"?<path fill="#db1653" d="M0 6C-13-3-4-9 0-4C4-9 13-3 0 6"/>:eyes||quiet?<path d={eyes?"M-4 1Q0-6 4 1":"M-4 0Q0 5 4 0"} stroke="#38233a" strokeWidth="3.2" fill="none" strokeLinecap="round"/>:<><ellipse rx="3" ry="4.5" fill="#38233a"/><circle cx="-1" cy="-1.5" r="1" fill="white"/></>}
   {stern&&<path d="M-5-9L5-5" stroke="#38233a" strokeWidth="3" strokeLinecap="round"/>}
  </g>)}
  <path d={eyes?"M24 39Q32 41 40 39Q32 56 24 39Z":k==="sad"||k==="angry"?"M27 45Q32 39 37 45":stern||k==="neutral"?"M28 43H36":"M27 41Q32 47 37 41"} fill={eyes?"#61213b":"none"} stroke="#38233a" strokeWidth="3" strokeLinecap="round"/>
  {k==="sad"&&<path d="M17 35Q9 47 17 47Q25 47 17 35" fill="#4adfff" stroke="#fff" strokeWidth="1.5"/>}
  {k==="creative"||k==="energetic"?<path fill="#fff174" stroke="#fff" strokeWidth="2" d="M50 2L54 11L63 14L54 18L50 27L46 18L37 14L46 11Z"/>:null}
 </svg>
}
