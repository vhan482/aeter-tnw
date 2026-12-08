import {useMemo,useState} from 'react';
import {type ExportRow,type ExportBattlefield} from './lib/league-export';
import {notableClasses,notableMentions,notableMetrics} from './lib/league-notable-mentions';
import './league-notable-mentions.css';
type Props={rows:ExportRow[];opponent:string;field:ExportBattlefield;onField:(field:ExportBattlefield)=>void;whaleKeys:ReadonlySet<string>;whaleReady:boolean;whaleError:string;onReloadWhales:()=>void};
export function LeagueNotableMentions({rows,opponent,field,onField,whaleKeys,whaleReady:tagsReady,whaleError,onReloadWhales}:Props){
 const [side,setSide]=useState<'own'|'rival'>('own'),[job,setJob]=useState(''),[includeWhales,setIncludeWhales]=useState(false);
 const [expanded,setExpanded]=useState(false);
 const guild=side==='own'?'Aeternum':opponent;
 const jobs=useMemo(()=>notableClasses(rows,guild,field),[rows,guild,field]);
 const currentJob=jobs.includes(job)?job:jobs[0]??'';
 const ready=includeWhales||tagsReady;
 const rankings=useMemo(()=>ready?notableMetrics.map(m=>({...m,...notableMentions(rows,guild,field,currentJob,m.metric,whaleKeys,includeWhales)})):[],[ready,rows,guild,field,currentJob,whaleKeys,includeWhales]);
 return <section className="roster-card league-notable" aria-labelledby="league-notable-heading">
   <div className="roster-card-title"><div><span className="roster-eyebrow">PLAYER HIGHLIGHTS</span><h2 id="league-notable-heading">Notable Mentions</h2><p>Top {expanded?'five':'three'} players for each contribution in the selected class.</p></div><button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Show top three':'Show full top five'}</button></div>
     <div className="league-notable-controls">
       <label className="roster-field">Guild<select value={side} onChange={e=>setSide(e.target.value as 'own'|'rival')}><option value="own">Aeternum</option><option value="rival">{opponent}</option></select></label>
       <label className="roster-field">Class<select value={currentJob} disabled={!jobs.length} onChange={e=>setJob(e.target.value)}>{!jobs.length&&<option value="">No recorded classes</option>}{jobs.map(j=><option key={j} value={j}>{j}</option>)}</select></label>
       <div className="league-notable-field"><span>Battlefield</span><div className="member-performance-tabs" role="group" aria-label="Notable Mentions battlefield">{(['MAIN','SUB'] as const).map(f=><button type="button" key={f} aria-pressed={field===f} onClick={()=>onField(f)}>{f==='MAIN'?'Main':'Sub'}</button>)}</div></div>
       <div className="league-notable-whales"><label className="roster-check"><input type="checkbox" checked={includeWhales} onChange={e=>setIncludeWhales(e.target.checked)}/>Include marked whales</label><button type="button" onClick={onReloadWhales}>Refresh tags</button></div>
     </div>
     {!tagsReady&&<p className="roster-note" role={whaleError?'alert':'status'}>{whaleError?'Whale tags unavailable.':'Loading whale tags…'} {includeWhales?'Showing all recorded players; whale labels are unavailable.':'Non-whale rankings paused until tags load.'}</p>}
     {ready&&currentJob&&<>
       <p className="league-notable-scope"><strong>{guild} · {currentJob} · {field==='MAIN'?'Main':'Sub'}</strong><span>{includeWhales?'All players':'Marked whales excluded'} · {rankings[0]?.eligible??0} eligible players</span></p>
       <div className="league-notable-grid">{rankings.map(r=><section className="league-notable-metric" key={r.metric}><h3>{r.label}</h3><small>{r.known}/{r.eligible} recorded · {r.positive} positive</small>
         {r.top.length?<ol className="league-notable-list">{r.top.slice(0,expanded?5:3).map(p=><li key={p.key}><span className="league-notable-rank">{p.rank}</span><span className="league-notable-name">{p.player}{tagsReady&&p.marked&&<small className="registry-whale-label">🐋 Whale</small>}{p.estimated&&<small className="league-notable-estimate">Reviewed estimate</small>}</span><strong>{p.value.toLocaleString('en-US')}</strong></li>)}</ol>:<p className="roster-note">No positive recorded values.</p>}
         {expanded&&r.tiedAtCutoff&&<small>Equal values share rank; alphabetical cutoff at five.</small>}
       </section>)}</div>
       <p className="roster-note league-notable-note">Rankings use the recorded match class, not current registry class. Missing values and zeros do not receive mentions. Damage is cumulative; high damage taken reflects exposure, not necessarily better tanking. Current whale designations apply to this historical view. No automatic performance grades.</p>
     </>}
     {ready&&!currentJob&&<p className="roster-note">No recorded classes for this guild and battlefield.</p>}
 </section>;
}
