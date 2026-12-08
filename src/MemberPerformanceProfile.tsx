import {useEffect,useMemo,useState} from 'react';
import {exportMetricLabel,performanceMetrics,type ExportMetric,type ExportBattlefield} from './lib/league-export';
import {summarizePerformance,performanceGroups,peerBucket,peerText,peerNumber,chronologicalEntries,contributionRatios,type PerformanceHistory,type PerformanceEntry} from './lib/member-performance';
import './member-performance.css';
import {MemberPvpRanks} from './MemberPvpRanks';
import {MemberHistoryChart} from './MemberHistoryChart';
const fmt=(n:number|null|undefined)=>n==null?'—':n.toLocaleString('en-US');
const date=(s:string)=>new Date(s).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
const compact=(n:number)=>Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(n);
function Trend({rows,metric,exclude,rival}:{rows:PerformanceEntry[];metric:ExportMetric;exclude:boolean;rival:boolean}){
 const points=chronologicalEntries(rows).map(e=>({entry:e,player:e.player.metrics[metric]??null,own:peerNumber(peerBucket(e,metric,exclude,'own')),rival:rival?peerNumber(peerBucket(e,metric,exclude,'other')):null}));
 const values=points.flatMap(p=>[p.player,p.own,p.rival]).filter((v):v is number=>v!==null);
 const max=Math.max(1,...values),x=(i:number)=>points.length<=1?272:64+i*416/(points.length-1),y=(n:number)=>174-n/max*148;
 const [picked,setPicked]=useState('');
 const active=points.find(p=>p.entry.id===picked)??points[points.length-1];
 const series=[{key:'player' as const,color:'#d4b47e',label:'Player'},{key:'own' as const,color:'#78bca2',label:'Own class avg.'},...(rival?[{key:'rival' as const,color:'#90b6e0',label:'Rival class avg.'}]:[])];
 return <div className="member-trend">
  {!values.length?<p className="roster-note">No recorded values for this metric.</p>:<><svg viewBox="0 0 504 204" role="img" aria-label={exportMetricLabel(metric)+' history by match, '+points.length+' recorded matches'}>
    {[0,.25,.5,.75,1].map(t=><g key={t}><line x1="64" x2="480" y1={y(max*t)} y2={y(max*t)} stroke="#34455a" strokeDasharray="3 4"/><text x="57" y={y(max*t)+4} textAnchor="end" fill="#9bb0ca" fontSize="10">{compact(max*t)}</text></g>)}
    {series.map(s=><g key={s.key}>{points.map((p,i)=>p[s.key]!==null&&i>0&&points[i-1][s.key]!==null?<line key={p.entry.id+'line'} x1={x(i-1)} y1={y(points[i-1][s.key]!)} x2={x(i)} y2={y(p[s.key]!)} stroke={s.color} strokeWidth="2"/>:null)}{points.map((p,i)=>p[s.key]===null?null:<circle key={p.entry.id} cx={x(i)} cy={y(p[s.key]!)} r={active?.entry.id===p.entry.id?4:2.5} fill={s.color}><title>{date(p.entry.occurredAt)} · {s.label}: {p[s.key]!.toLocaleString('en-US',{maximumFractionDigits:2})}</title></circle>)}</g>)}
    {points.length>0&&<><text x="64" y="194" fill="#9bb0ca" fontSize="10">Oldest</text><text x="480" y="194" textAnchor="end" fill="#9bb0ca" fontSize="10">Latest</text></>}
  </svg><div className="member-trend-legend">{series.map(s=><span key={s.key}><i style={{background:s.color}}/>{s.label}</span>)}</div></>}
  {active&&<><label className="roster-field">Inspect chart point<select value={active.entry.id} onChange={e=>setPicked(e.target.value)}>{points.map(p=><option key={p.entry.id} value={p.entry.id}>{date(p.entry.occurredAt)} · {p.entry.opponentGuild}</option>)}</select></label><p className="roster-note">{active.entry.player.job} · Player {fmt(active.player)} · Own {peerText(peerBucket(active.entry,metric,exclude,'own'))}{rival?' · Rival '+peerText(peerBucket(active.entry,metric,exclude,'other')):''}</p></>}
 </div>;
}
export function MemberPerformanceProfile({memberId,characterName,onExpired,combatRole}:{memberId:string;characterName:string;onExpired:()=>void;combatRole?:string|null}){
 const [history,setHistory]=useState<PerformanceHistory|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const [field,setField]=useState<ExportBattlefield>('MAIN'),[mode,setMode]=useState<'average'|'total'|'match'>('average'),[metric,setMetric]=useState<ExportMetric>('Player Damage'),[exclude,setExclude]=useState(true),[rival,setRival]=useState(false),[match,setMatch]=useState('');
 const [rankExclude,setRankExclude]=useState(true);
 useEffect(()=>{
   let cancelled=false;setHistory(null);setLoading(true);setError('');
   void (async()=>{try{
      const res=await fetch('/api/management/league/member-performance/'+memberId,{credentials:'same-origin',cache:'no-store'});
      if(res.status===401)onExpired();
      if(!res.ok)throw Error('Unable to load saved League performance');
      const data=await res.json() as PerformanceHistory;
      if(!cancelled){setHistory(data);setField(data.entries.some(e=>e.player.field==='MAIN')?'MAIN':'SUB');setMatch('');}
   }catch(e){if(!cancelled)setError(e instanceof Error?e.message:'Performance unavailable');}
   finally{if(!cancelled)setLoading(false);}})();
   return ()=>{cancelled=true;};
 },[memberId,characterName,onExpired,reload]);
 const summary=useMemo(()=>summarizePerformance(history?.entries??[],field),[history,field]);
 const selected=summary.rows.find(e=>e.id===match)??summary.rows[0];
 return <section className="member-performance">
   <div className="roster-card-title"><div><h3>Guild League performance</h3><p>Saved scoreboard history · {history?.matchCount??'—'} matching matches across both fields</p></div><button type="button" disabled={loading} onClick={()=>setReload(v=>v+1)}>Refresh</button></div>
   {loading?<p role="status">Loading performance…</p>:error?<p role="alert" className="roster-error">{error}</p>:!history?.entries.length?<p className="roster-note">No saved League scoreboard entries under this exact Aeternum character name.</p>:<>
    {history.truncated&&<p className="roster-note">Showing the latest 200 matching saved matches; older history is not included in these totals.</p>}
    <div className="member-performance-tabs" aria-label="Battlefield">{(['MAIN','SUB'] as const).map(f=><button type="button" key={f} aria-pressed={field===f} onClick={()=>{setField(f);setMatch('');}}>{f==='MAIN'?'Main':'Sub'} ({history.entries.filter(e=>e.player.field===f).length})</button>)}</div>
    <p className="roster-note">{summary.rows.length} recorded {field==='MAIN'?'Main':'Sub'} matches. Fields are separate; missing matches are not zero or proof of absence.</p>
    {summary.rows.length>0&&<>
     <label className="roster-field">Ranking match<select value={selected?.id??''} onChange={e=>setMatch(e.target.value)}>{summary.rows.map(e=><option key={e.id} value={e.id}>{date(e.occurredAt)} · {e.opponentGuild}</option>)}</select></label>
     {selected&&<MemberPvpRanks entry={selected} exclude={rankExclude} onExclude={setRankExclude} combatRole={combatRole}/>}
     {selected&&<details className="member-performance-group"><summary>Contextual contribution ratios</summary><p className="roster-note">Selected match and battlefield, all recorded guild players. Shares divide by known guild totals and may be partial. Not performance grades.</p>{(()=>{const r=contributionRatios(selected);return <div className="roster-table-wrap"><table><thead><tr><th>Indicator</th><th>Value</th><th>Guild coverage</th></tr></thead><tbody>{[['KDA (kills + assists / deaths)',r.kda,null],['Damage per kill',r.damagePerKill,null],['Damage taken per death',r.damageTakenPerDeath,null],['Player damage share',r.damageShare.value==null?null:r.damageShare.value+'%',r.damageShare.coverage],['Healing share',r.healingShare.value==null?null:r.healingShare.value+'%',r.healingShare.coverage],['Building damage share',r.buildingShare.value==null?null:r.buildingShare.value+'%',r.buildingShare.coverage],['Revive share',r.reviveShare.value==null?null:r.reviveShare.value+'%',r.reviveShare.coverage]].map(([label,value,coverage])=><tr key={label}><th scope="row">{label}</th><td>{value??'—'}</td><td>{coverage??'—'}</td></tr>)}</tbody></table></div>;})()}<p className="roster-note">Zero denominators and missing inputs remain unknown. Kill participation is not inferred; game assist semantics remain unconfirmed.</p></details>}
     <div className="member-performance-tabs" aria-label="Performance view">{(['average','total','match'] as const).map(m=><button key={m} type="button" aria-pressed={mode===m} onClick={()=>setMode(m)}>{m==='average'?'Match averages':m==='total'?'Recorded totals':'Individual match'}</button>)}</div>
     <label className="roster-check"><input type="checkbox" checked={exclude} onChange={e=>setExclude(e.target.checked)}/>Exclude marked whales from peer benchmarks</label>
     {mode==='match'&&selected&&<p className="roster-note">{selected.player.job} · {selected.result??'Result unknown'} · Source row {selected.player.row}{selected.marked?' · Marked whale; not graded':''}</p>}
     {performanceGroups.map(g=><section key={g.label} className="member-performance-group"><h4>{g.label}</h4><div className="roster-table-wrap"><table><thead><tr><th>Metric</th><th>{mode==='average'?'Average':mode==='total'?'Total':'Player'}</th>{mode==='match'?<><th>Own avg.</th><th>Rival avg.</th></>:<th>Known matches</th>}</tr></thead><tbody>{g.metrics.map(m=>{
       const s=summary.metrics[m];const own=selected?peerBucket(selected,m,exclude,'own'):null,other=selected?peerBucket(selected,m,exclude,'other'):null;
       return <tr key={m}><th scope="row">{exportMetricLabel(m)}</th><td><strong>{mode==='match'?fmt(selected?.player.metrics[m]):s[mode]}</strong>{mode==='match'?selected?.player.anomalies?.some(a=>a.metric===m)&&<small>Reviewed anomaly</small>:s.estimated>0&&<small>{s.estimated} estimated</small>}</td>{mode==='match'?<><td>{own?peerText(own):'—'}<small>{own?own.known+'/'+own.entries:''}</small></td><td>{other?peerText(other):'—'}<small>{other?other.known+'/'+other.entries:''}</small></td></>:<td>{s.known}/{s.entries}</td>}</tr>;
     })}</tbody></table></div></section>)}
     <section className="member-performance-group"><h4>Historical contribution ranks</h4><p className="roster-note">Selected metric and battlefield; current ranking whale setting. Compare rank with known participant counts.</p><label className="roster-field">Ranking metric<select value={metric} onChange={e=>setMetric(e.target.value as ExportMetric)}>{performanceMetrics.map(m=><option key={m} value={m}>{exportMetricLabel(m)}</option>)}</select></label><MemberHistoryChart label={'Guild '+exportMetricLabel(metric)+' rank'} ranking points={chronologicalEntries(summary.rows).map(e=>{const k=(rankExclude?e.nonWhaleRanks:e.allRanks)?.[metric]?.guild;return {label:date(e.occurredAt),value:k?.rank??null,detail:k?.rank==null?undefined:'#'+k.rank+' / '+k.known};})}/><div className="roster-table-wrap"><table><thead><tr><th>Match</th><th>Value</th><th>Guild rank</th><th>Class rank</th></tr></thead><tbody>{summary.rows.map(e=>{const ranks=(rankExclude?e.nonWhaleRanks:e.allRanks)?.[metric];return <tr key={e.id}><th scope="row">{date(e.occurredAt)} · {e.opponentGuild}</th><td>{fmt(e.player.metrics[metric])}</td><td>{ranks?.guild.rank==null?'—':'#'+ranks.guild.rank+' / '+ranks.guild.known}</td><td>{ranks?.class.rank==null?'—':'#'+ranks.class.rank+' / '+ranks.class.known}</td></tr>;})}</tbody></table></div></section>
     <section className="member-performance-group"><h4>Historical performance trend</h4><label className="roster-field">Metric<select value={metric} onChange={e=>setMetric(e.target.value as ExportMetric)}>{performanceMetrics.map(m=><option key={m} value={m}>{exportMetricLabel(m)}</option>)}</select></label><label className="roster-check"><input type="checkbox" checked={rival} onChange={e=>setRival(e.target.checked)}/>Show rival class average</label><Trend key={field+metric} rows={summary.rows} metric={metric} exclude={exclude} rival={rival}/></section>
    </>}
    <details><summary>How statistics are calculated</summary><p className="roster-note">Totals sum known recorded values; averages divide by known matches for each metric. Zero counts, unknown is excluded. Main and Sub are separate. Peers use the same recorded class and battlefield in each match; own average excludes this player. Current whale tags affect benchmarks only, never personal totals. Damage is cumulative, not DPS. Earlier names are not automatically linked. Legacy screenshot-only results are not included.</p></details>
   </>}
 </section>;
}
