import {initialFilter,week,type Filter} from "../lib/postSearch";
export default function PostSearch({filter:f,change}:{filter:Filter;change:(f:Filter)=>void}){
 const field="min-w-0 border rounded-lg bg-transparent py-2 px-2 text-sm";
 const n=f.period==="year"?4:f.period==="month"?7:10;
 return <div className="space-y-2 my-3">
  <div className="flex gap-2">
   <input type="search" aria-label="Search posts" placeholder="Search posts…" className={field+" flex-1"} value={f.query} onChange={e=>change({...f,query:e.target.value})}/>
   <select aria-label="Date filter" className={field} value={f.period} onChange={e=>change({...f,period:e.target.value as Filter["period"]})}>
    <option value="all">All dates</option><option value="day">Specific date</option><option value="week">Week</option><option value="month">Month</option><option value="year">Year</option>
   </select>
  </div>
  {(f.period!=="all"||f.query)&&<div className="flex items-center gap-2 flex-wrap">
   {f.period==="year"?<select aria-label="Year" className={field} value={f.date.slice(0,4)} onChange={e=>change({...f,date:e.target.value+"-01-01"})}>{Array.from({length:100},(_,i)=>new Date().getFullYear()-i).map(y=><option key={y}>{y}</option>)}</select>:
    f.period!=="all"&&<label className="text-xs">{f.period==="week"?"Week of ":""}<input aria-label="Choose date" type={n===7?"month":"date"} className={field} value={f.date.slice(0,n)} onChange={e=>{if(e.target.value)change({...f,date:e.target.value+(n===7?"-01":"")})}}/></label>}
   <button className="ml-auto text-xs font-medium text-indigo-500" onClick={()=>change(initialFilter())}>Clear filters</button>
   {f.period==="week"&&<p className="w-full text-xs">{week(f.date).join(" – ")}</p>}
  </div>}
 </div>
}
