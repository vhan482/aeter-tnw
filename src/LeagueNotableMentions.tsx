import {useEffect,useMemo,useState} from 'react';
import {type ExportRow,type ExportBattlefield} from './lib/league-export';
import {notableClasses,notableMentions,notableMetrics} from './lib/league-notable-mentions';
import {whaleKey,type WhaleIdentity} from './lib/league-whales';
import './league-notable-mentions.css';
type Match={id:string;opponentGuild:string;occurredAt:string;result:string|null};
type Source=Match&{rows:ExportRow[]};
type Tags={id:string;keys:Set<string>;ready:boolean;error:string};
const root='/api/management/league';
const date=(s:string)=>new Date(s).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
async function request<T>(path:string,onExpired:()=>void,signal:AbortSignal):Promise<T>{
 const res=await fetch(root+path,{credentials:'same-origin',cache:'no-store',signal});
 if(res.status===401&&!signal.aborted)onExpired();
 if(!res.ok)throw Error('Unable to load saved League data ('+res.status+')');
 return res.json() as Promise<T>;
}
export function LeagueNotableMentions({onExpired,version}:{onExpired:()=>void;version:number}){
 const [offset,setOffset]=useState(0),[matches,setMatches]=useState<Match[]>([]),[more,setMore]=useState(false),[historyLoading,setHistoryLoading]=useState(true),[historyError,setHistoryError]=useState('');
 const [selected,setSelected]=useState(''),[source,setSource]=useState<Source|null>(null),[sourceError,setSourceError]=useState(''),[sourceLoading,setSourceLoading]=useState(false);
 const [tags,setTags]=useState<Tags>({id:'',keys:new Set(),ready:false,error:''});
 const [reload,setReload]=useState(0),[tagReload,setTagReload]=useState(0),[field,setField]=useState<ExportBattlefield>('MAIN'),[side,setSide]=useState<'own'|'rival'>('own'),[job,setJob]=useState(''),[includeWhales,setIncludeWhales]=useState(false);
 useEffect(()=>{
   const controller=new AbortController(),signal=controller.signal;
   setHistoryLoading(true);setHistoryError('');setMatches([]);setMore(false);setSelected('');
   void request<{workbooks:Match[];hasMore:boolean}>('/workbooks?offset='+offset,onExpired,signal).then(data=>{
     if(signal.aborted)return;setMatches(data.workbooks);setMore(data.hasMore);setSelected(data.workbooks[0]?.id??'');
   }).catch(e=>{if(!signal.aborted)setHistoryError(e.message);}).finally(()=>{if(!signal.aborted)setHistoryLoading(false);});
   return ()=>controller.abort();
 },[offset,onExpired,reload,version]);
 useEffect(()=>{
   setSource(null);setSourceError('');setSourceLoading(!!selected);
   if(!selected)return;
   const controller=new AbortController(),signal=controller.signal;
   void request<{workbook:Source}>('/workbooks/'+selected,onExpired,signal).then(data=>{if(!signal.aborted)setSource(data.workbook);})
    .catch(e=>{if(!signal.aborted)setSourceError(e.message);}).finally(()=>{if(!signal.aborted)setSourceLoading(false);});
   return ()=>controller.abort();
 },[selected,onExpired,reload,version]);
 useEffect(()=>{
   setTags({id:selected,keys:new Set(),ready:false,error:''});
   if(!selected)return;
   const controller=new AbortController(),signal=controller.signal;
   void request<{tags:WhaleIdentity[]}>('/workbooks/'+selected+'/whales',onExpired,signal).then(data=>{if(!signal.aborted)setTags({id:selected,keys:new Set(data.tags.map(whaleKey)),ready:true,error:''});})
     .catch(e=>{if(!signal.aborted)setTags({id:selected,keys:new Set(),ready:false,error:e.message});});
   return ()=>controller.abort();
 },[selected,onExpired,reload,tagReload,version]);
 const current=source?.id===selected?source:null;
 const guild=side==='own'?'Aeternum':current?.opponentGuild??'';
 const jobs=useMemo(()=>notableClasses(current?.rows??[],guild,field),[current,guild,field]);
 const currentJob=jobs.includes(job)?job:jobs[0]??'';
 const tagsReady=tags.id===selected&&tags.ready;
 const ready=!!current&&(includeWhales||tagsReady);
 const rankings=useMemo(()=>ready&&current?notableMetrics.map(m=>({...m,...notableMentions(current.rows,guild,field,currentJob,m.metric,tags.keys,includeWhales)})):[],[ready,current,guild,field,currentJob,tags.keys,includeWhales]);
 return <section className="roster-card league-notable" aria-labelledby="league-notable-heading">
   <div className="roster-card-title"><div><span className="roster-eyebrow">PLAYER HIGHLIGHTS</span><h2 id="league-notable-heading">Notable Mentions</h2><p>Top five positive recorded values per class, metric and battlefield from a saved match.</p></div><button type="button" disabled={historyLoading} onClick={()=>{setOffset(0);setReload(v=>v+1);}}>Refresh matches</button></div>
   {historyError&&<p className="roster-error" role="alert">{historyError}</p>}
   {historyLoading?<p role="status" className="roster-note">Loading saved matches…</p>:!matches.length?<p className="roster-note">{historyError?'Match history unavailable.':'No saved workbooks on this page. Save a reviewed Guild League export to see mentions.'}</p>:<>
     <div className="league-notable-controls">
       <label className="roster-field league-notable-match">Saved match<select value={selected} onChange={e=>setSelected(e.target.value)}>{matches.map(m=><option value={m.id} key={m.id}>vs {m.opponentGuild} · {date(m.occurredAt)} · {m.result??'Result unknown'}</option>)}</select></label>
       <div className="league-notable-pages"><button type="button" disabled={offset===0||historyLoading} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Newer matches</button><button type="button" disabled={!more||historyLoading} onClick={()=>setOffset(v=>v+50)}>Older matches</button></div>
       <label className="roster-field">Guild<select value={side} onChange={e=>setSide(e.target.value as 'own'|'rival')}><option value="own">Aeternum</option><option value="rival">{current?.opponentGuild??'Rival guild'}</option></select></label>
       <label className="roster-field">Class<select value={currentJob} disabled={!jobs.length} onChange={e=>setJob(e.target.value)}>{!jobs.length&&<option value="">No recorded classes</option>}{jobs.map(j=><option key={j} value={j}>{j}</option>)}</select></label>
       <div className="league-notable-field"><span>Battlefield</span><div className="member-performance-tabs" role="group" aria-label="Notable Mentions battlefield">{(['MAIN','SUB'] as const).map(f=><button type="button" key={f} aria-pressed={field===f} onClick={()=>setField(f)}>{f==='MAIN'?'Main':'Sub'}</button>)}</div></div>
       <div className="league-notable-whales"><label className="roster-check"><input type="checkbox" checked={includeWhales} onChange={e=>setIncludeWhales(e.target.checked)}/>Include marked whales</label><button type="button" onClick={()=>setTagReload(v=>v+1)}>Refresh tags</button></div>
     </div>
     {sourceLoading&&<p role="status" className="roster-note">Loading selected match…</p>}
     {sourceError&&<p role="alert" className="roster-error">{sourceError} <button type="button" onClick={()=>setReload(v=>v+1)}>Retry</button></p>}
     {current&&!tagsReady&&<p className="roster-note" role={tags.error?'alert':'status'}>{tags.error?'Whale tags unavailable.':'Loading whale tags…'} {includeWhales?'Showing all recorded players; whale labels are unavailable.':'Non-whale rankings paused until tags load.'}</p>}
     {ready&&currentJob&&<>
       <p className="league-notable-scope"><strong>{guild} · {currentJob} · {field==='MAIN'?'Main':'Sub'}</strong><span>{includeWhales?'All players':'Marked whales excluded'} · {rankings[0]?.eligible??0} eligible players</span></p>
       <div className="league-notable-grid">{rankings.map(r=><section className="league-notable-metric" key={r.metric}><h3>{r.label}</h3><small>{r.known}/{r.eligible} recorded · {r.positive} positive</small>
         {r.top.length?<ol className="league-notable-list">{r.top.map(p=><li key={p.key}><span className="league-notable-rank">{p.rank}</span><span className="league-notable-name">{p.player}{tagsReady&&p.marked&&<small className="registry-whale-label">🐋 Whale</small>}{p.estimated&&<small className="league-notable-estimate">Reviewed estimate</small>}</span><strong>{p.value.toLocaleString('en-US')}</strong></li>)}</ol>:<p className="roster-note">No positive recorded values.</p>}
         {r.tiedAtCutoff&&<small>Equal values share rank; alphabetical cutoff at five.</small>}
       </section>)}</div>
       <p className="roster-note league-notable-note">Rankings use the recorded match class, not current registry class. Missing values and zeros do not receive mentions. Damage is cumulative; high damage taken reflects exposure, not necessarily better tanking. Current whale designations apply to this historical view. No automatic performance grades.</p>
     </>}
     {ready&&!currentJob&&<p className="roster-note">No recorded classes for this guild and battlefield.</p>}
   </>}
   {!historyLoading&&offset>0&&!matches.length&&<button type="button" onClick={()=>setOffset(v=>Math.max(0,v-50))}>Newer matches</button>}
 </section>;
}
