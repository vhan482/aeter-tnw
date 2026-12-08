import {useState} from 'react';
import {exportMetricLabel,type ExportMetric} from './lib/league-export';
import {rankBucket,performanceGroups,type PerformanceEntry} from './lib/member-performance';
const fmt=(n:number|null|undefined)=>n==null?'—':n.toLocaleString('en-US');
const date=(s:string)=>new Date(s).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
const roles=[
 {name:'All contributions',metrics:['Player Damage','Building Damage','Kill','Assist','Heal','Revive','Endure','Flag Repair','Boss Damage','Boss Kill']},
 {name:'Damage dealer',metrics:['Player Damage','Kill','Assist']},
 {name:'Tank',metrics:['Endure','Assist']},
 {name:'Support',metrics:['Heal','Revive','Assist']},
 {name:'Objective specialist',metrics:['Building Damage','Flag Repair','Boss Damage','Boss Kill']}
] satisfies {name:string;metrics:ExportMetric[]}[];
export function MemberPvpRanks({entry,exclude,onExclude,combatRole}:{entry:PerformanceEntry;exclude:boolean;onExclude:(v:boolean)=>void;combatRole?:string|null}){
 const [role,setRole]=useState(combatRole==='DPS'?'Damage dealer':combatRole==='Tank'?'Tank':combatRole==='Healer'||combatRole==='Support'?'Support':'All contributions'),[expanded,setExpanded]=useState(false);
 const metrics=roles.find(r=>r.name===role)?.metrics??roles[0].metrics;
 const shown=expanded?performanceGroups.flatMap(g=>g.metrics):metrics;
 const rankText=(metric:ExportMetric,scope:'guild'|'class')=>{
   const r=rankBucket(entry,metric,exclude)?.[scope];
   return r?.rank!=null?'#'+r.rank+' / '+r.known:'—';
 };
 return <section className="member-performance-group member-pvp-ranks">
   <h4>PvP contribution rankings</h4>
   <p className="roster-note">{date(entry.occurredAt)} (Manila) · vs {entry.opponentGuild} · {entry.player.field==='MAIN'?'Main':'Sub'} · {entry.player.job}</p>
   <p className="roster-note">Initial focus follows current assigned registry role ({combatRole??'unassigned'}); not match-time role inference.</p><label className="roster-field">Contribution focus<select value={role} onChange={e=>setRole(e.target.value)}>{roles.map(r=><option key={r.name}>{r.name}</option>)}</select></label>
   <label className="roster-check"><input type="checkbox" checked={!exclude} onChange={e=>onExclude(!e.target.checked)}/>Include marked whales in rankings</label>
   {exclude&&entry.marked&&<p className="roster-note">This member is a marked whale; excluded from the selected ranking pool. Their recorded values remain visible.</p>}
   {!entry.allRanks?<p className="roster-note">Ranking data unavailable. Refresh after the API has been updated.</p>:<div className="roster-table-wrap"><table><thead><tr><th>Contribution</th><th>Recorded value</th><th>Guild rank</th><th>Class rank</th></tr></thead><tbody>{shown.map(m=><tr key={m}><th scope="row">{exportMetricLabel(m)}</th><td>{fmt(entry.player.metrics[m])}{entry.player.anomalies?.some(a=>a.metric===m&&a.action==='recover')&&<small>Reviewed estimate</small>}</td><td>{rankText(m,'guild')}</td><td>{rankText(m,'class')}</td></tr>)}</tbody></table></div>}
   <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Show selected contributions':'View all recorded metrics'}</button>
   <details><summary>About rankings</summary><p className="roster-note">Ranks compare positive recorded values with known values in the same guild, saved match and battlefield. Class rank uses the recorded class. Equal values share rank; unknowns are excluded from the denominator, known zero remains in coverage but receives no rank. Deaths and Monster are context only. Higher damage taken means more exposure, not necessarily better tanking. Contribution focus changes displayed metrics only, not member role or scores. Whale tags use current exact names. No composite score or automatic evaluation.</p></details>
 </section>;
}
