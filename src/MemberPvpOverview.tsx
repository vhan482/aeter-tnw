import {useEffect,useState} from 'react';
import {exportMetricLabel,type ExportMetric} from './lib/league-export';
import {rankBucket,type PerformanceHistory} from './lib/member-performance';
const date=(s:string)=>new Date(s).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
export function MemberPvpOverview({memberId,combatRole,onExpired,onOpen}:{memberId:string;combatRole:string|null|undefined;onExpired:()=>void;onOpen:()=>void}){
 const [history,setHistory]=useState<PerformanceHistory|null>(null),[error,setError]=useState(''),[exclude,setExclude]=useState(true);
 useEffect(()=>{let active=true;setHistory(null);setError('');void fetch('/api/management/league/member-performance/'+memberId+'?limit=1',{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(r.status===401)onExpired();if(!r.ok)throw Error('Unable to load League rankings');return r.json() as Promise<PerformanceHistory>;}).then(d=>{if(active)setHistory(d);}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Ranking unavailable');});return()=>{active=false;};},[memberId,onExpired]);
 const metrics:ExportMetric[]=combatRole==='Healer'||combatRole==='Support'?['Heal','Revive','Assist']:combatRole==='Tank'?['Endure','Assist','Deaths']:combatRole==='DPS'?['Player Damage','Kill','Assist']:['Player Damage','Building Damage','Assist','Heal','Revive','Endure'];
 return <section className="member-performance member-performance-compact"><div className="roster-card-title"><div><h3>PvP · latest recorded match</h3><p>Metric-specific contribution rankings</p></div><button type="button" onClick={onOpen}>View League performance</button></div>
 {error?<p role="alert" className="roster-error">{error}</p>:!history?<p role="status">Loading League rankings…</p>:!history.entries.length?<p className="roster-note">No saved League observations under this exact character name.</p>:<>
 <label className="roster-check"><input type="checkbox" checked={!exclude} onChange={e=>setExclude(!e.target.checked)}/>Include marked whales in rankings</label>
 <p className="roster-note">Highlights use current registry role ({combatRole??'unassigned'}), not inferred match-time role. No overall PvP score.</p>
 {history.entries.map(e=><div key={e.id+e.player.field} className="member-performance-group"><h4>{e.player.field==='MAIN'?'Main':'Sub'} · vs {e.opponentGuild}</h4><p className="roster-note">{date(e.occurredAt)} (Manila) · {e.player.job}</p><div className="roster-table-wrap"><table><thead><tr><th>Metric</th><th>Value</th><th>Guild rank</th><th>Class rank</th></tr></thead><tbody>{metrics.map(m=>{const r=rankBucket(e,m,exclude);return <tr key={m}><th scope="row">{exportMetricLabel(m)}</th><td>{e.player.metrics[m]?.toLocaleString()??'—'}{e.player.anomalies?.some(a=>a.metric===m&&a.action==='recover')&&<small>Reviewed estimate</small>}</td><td>{r?.guild.rank==null?'—':'#'+r.guild.rank+' / '+r.guild.known}</td><td>{r?.class.rank==null?'—':'#'+r.class.rank+' / '+r.class.known}</td></tr>;})}</tbody></table></div></div>)}
 </>}
 </section>;
}
