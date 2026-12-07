import {useEffect,useState} from 'react';
import {whaleKey,type WhaleIdentity} from './lib/league-whales';
import type {ExportRow} from './lib/league-export';
const root='/api/management/league';
type Match={id:string;occurredAt:string;opponentGuild:string};
const date=(s:string)=>new Date(s).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
export async function whaleRequest<T>(path:string,onExpired:()=>void,init:RequestInit={}):Promise<T>{
 const response=await fetch(root+path,{credentials:'same-origin',cache:'no-store',...init});
 if(response.status===401)onExpired();
 if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(body.error||'Whale tags unavailable');}
 return response.json() as Promise<T>;
}
export function RivalWhalePanel({onExpired,onChanged}:{onExpired:()=>void;onChanged:()=>void}){
 const [expanded,setExpanded]=useState(false),[matches,setMatches]=useState<Match[]>([]),[offset,setOffset]=useState(0),[more,setMore]=useState(false),[selected,setSelected]=useState(''),[rows,setRows]=useState<ExportRow[]>([]),[tags,setTags]=useState<Set<string>>(new Set()),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[search,setSearch]=useState(''),[reload,setReload]=useState(0);
 useEffect(()=>{
   if(!expanded)return;
   let cancelled=false;setLoading(true);setReady(false);setSelected('');setMatches([]);setError('');
   void whaleRequest<{workbooks:Match[];hasMore:boolean}>('/workbooks?offset='+offset,onExpired).then(data=>{if(!cancelled){setMatches(data.workbooks);setMore(data.hasMore);}}).catch(e=>{if(!cancelled)setError(e.message);}).finally(()=>{if(!cancelled)setLoading(false);});
   return ()=>{cancelled=true;};
 },[expanded,offset,onExpired,reload]);
 useEffect(()=>{
   setRows([]);setTags(new Set());setReady(false);
   if(!expanded||!selected)return;
   let cancelled=false;setError('');
   void Promise.all([whaleRequest<{workbook:{rows:ExportRow[]}}>('/workbooks/'+selected,onExpired),whaleRequest<{tags:WhaleIdentity[]}>('/workbooks/'+selected+'/whales',onExpired)]).then(([source,marked])=>{
     if(cancelled)return;
     const unique=new Map<string,ExportRow>();
     for(const row of source.workbook.rows)if(row.guild!=='Aeternum')unique.set(whaleKey(row),row);
     setRows([...unique.values()].sort((a,b)=>a.player.localeCompare(b.player)));
     setTags(new Set(marked.tags.map(whaleKey)));setReady(true);
   }).catch(e=>{if(!cancelled)setError(e.message);});
   return ()=>{cancelled=true;};
 },[expanded,selected,onExpired]);
 async function toggle(row:ExportRow){
   if(!ready||busy||!selected)return;
   setBusy(true);setError('');
   try{
     const result=await whaleRequest<WhaleIdentity&{marked:boolean}>('/workbooks/'+selected+'/whales',onExpired,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({field:row.field,row:row.row,marked:!tags.has(whaleKey(row))})});
     setTags(old=>{const next=new Set(old);if(result.marked)next.add(whaleKey(result));else next.delete(whaleKey(result));return next;});onChanged();
   }catch(e){setError(e instanceof Error?e.message:'Unable to save tag');}finally{setBusy(false);}
 }
 return <section className="roster-card registry-rival-whales">
   <div className="roster-card-title"><div><h2>Rival whale tags</h2><p>Manage opponents separately using saved League sources.</p></div><button type="button" disabled={busy} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Hide':'Manage rivals'}</button></div>
   {expanded&&<>
    <p className="roster-note">Select a saved match to manage rival identities. Tags apply to the exact guild and player name across matches. No registry profile is created for an opponent.</p>
    {error&&<p role="alert" className="roster-error">{error}</p>}
    <div className="roster-row-actions"><button type="button" disabled={loading||busy||offset===0} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Previous matches</button><button type="button" disabled={loading||busy||!more} onClick={()=>setOffset(v=>v+50)}>Next matches</button><button type="button" disabled={loading||busy} onClick={()=>setReload(v=>v+1)}>Refresh</button></div>
    <label className="roster-field">Saved match<select disabled={loading||busy} value={selected} onChange={e=>{setReady(false);setSelected(e.target.value);}}><option value="">{loading?'Loading matches…':'Choose match'}</option>{matches.map(m=><option key={m.id} value={m.id}>{date(m.occurredAt)} · {m.opponentGuild}</option>)}</select></label>
    {selected&&!ready&&!error&&<p role="status">Loading rival tags…</p>}
    {ready&&<><label className="roster-field">Search opponent<input value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="roster-table-wrap"><table><thead><tr><th>Opponent</th><th>Guild</th><th>Designation</th></tr></thead><tbody>{rows.filter(r=>r.player.toLowerCase().includes(search.trim().toLowerCase())).map(row=><tr key={whaleKey(row)}><td>{row.player}</td><td>{row.guild}</td><td><button type="button" disabled={busy} className="registry-whale-toggle" aria-pressed={tags.has(whaleKey(row))} onClick={()=>void toggle(row)}>{tags.has(whaleKey(row))?'🐋 Whale':'Mark whale'}</button></td></tr>)}</tbody></table></div></>}
   </>}
 </section>;
}
