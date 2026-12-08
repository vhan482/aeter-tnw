import {useEffect,useState} from 'react';
import {type MirrorRanks,type RankBucket} from './lib/mirror-leaderboard';
import {evaluationLabels,type Evaluation} from './MirrorBenchmarkSettings';
import './member-performance.css';
type Run={session:{id:string;bossId:string;bossName:string;startsAt:string;durationSeconds:number};truncated:boolean;result:{rank:number|null;damageRaw:string;damageEstimate:string;approximate:boolean;averageDpsEstimate:string;characterPower:string|null;gearContext?:{gearScore:number|null;job:string|null;capturedAt:string|null;reason:string|null}|null;marked:boolean;support:boolean;allEvaluation:Evaluation|null;nonWhaleEvaluation:Evaluation|null;allRanks:MirrorRanks|null;nonWhaleRanks:MirrorRanks|null}};
type History={bosses:{id:string;name:string}[];entries:Run[];hasMore:boolean;benchmarkPolicyVersion:number};
const date=(s:string)=>new Date(s).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
const fmt=(s:string|number|null|undefined)=>s==null?'—':String(s).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const rank=(r:RankBucket|null|undefined)=>r?.rank==null?'—':'#'+r.rank+' / '+r.known;
export function MemberMirrorProfile({memberId,onExpired,compact=false,onOpen}:{memberId:string;onExpired:()=>void;compact?:boolean;onOpen?:()=>void}){
 const [history,setHistory]=useState<History|null>(null),[boss,setBoss]=useState(''),[session,setSession]=useState(''),[rankExclude,setRankExclude]=useState(true),[peerExclude,setPeerExclude]=useState(true),[error,setError]=useState(''),[loading,setLoading]=useState(true),[reload,setReload]=useState(0);
 useEffect(()=>{let active=true;setLoading(true);setError('');setHistory(null);
   const query=new URLSearchParams({limit:compact?'1':'20',...(!compact&&boss?{bossId:boss}:{})});
   void fetch('/api/management/mirror-world/member-performance/'+memberId+'?'+query,{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(r.status===401)onExpired();if(!r.ok)throw Error('Unable to load Mirror World history');return r.json() as Promise<History>;}).then(data=>{if(active){setHistory(data);setSession('');}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'History unavailable');}).finally(()=>{if(active)setLoading(false);});
   return()=>{active=false;};
 },[memberId,boss,compact,onExpired,reload]);
 const selected=history?.entries.find(e=>e.session.id===session)??history?.entries[0];
 const rows=history?.entries??[],sameBoss=selected?rows.filter(r=>r.session.bossId===selected.session.bossId):[];
 const result=selected?.result,ranks=result?(rankExclude?result.nonWhaleRanks:result.allRanks):null,evaluation=result?(peerExclude?result.nonWhaleEvaluation:result.allEvaluation):null;
 return <section className="member-performance"><div className="roster-card-title"><div><h3>{compact?'PvE · latest reviewed result':'Mirror World performance'}</h3><p>Boss-specific recorded results</p></div>{compact?<button type="button" onClick={onOpen}>View PvE history</button>:<button type="button" disabled={loading} onClick={()=>setReload(v=>v+1)}>Refresh</button>}</div>
 {loading?<p role="status">Loading Mirror World…</p>:error?<p role="alert" className="roster-error">{error}</p>:!history?<p className="roster-note">History unavailable.</p>:<>
 {!compact&&<label className="roster-field">Boss<select value={boss} onChange={e=>setBoss(e.target.value)}><option value="">Latest across bosses</option>{history.bosses.map(b=><option value={b.id} key={b.id}>{b.name}</option>)}</select></label>}
 {!selected||!result?<p className="roster-note">No reviewed results in this scope.</p>:<>
 {!compact&&<label className="roster-field">Session<select value={selected.session.id} onChange={e=>setSession(e.target.value)}>{rows.map(r=><option key={r.session.id} value={r.session.id}>{r.session.bossName} · {date(r.session.startsAt)}</option>)}</select></label>}
 <p className="roster-note">{selected.session.bossName} · {date(selected.session.startsAt)} (Manila) · {selected.session.durationSeconds}s · {result.gearContext?.job??'Unknown class'}{result.support?' · Support':''}{result.marked?' · Whale':''}</p>
 {selected.truncated&&<p role="alert" className="roster-note">Session exceeds ranking limit; comparative results unavailable.</p>}
 <div className="member-intel-grid">{[['Session GR',fmt(result.gearContext?.gearScore)],['Character Power',fmt(result.characterPower)],['Total damage',result.damageRaw],['Average DPS',fmt(result.averageDpsEstimate)]].map(([label,value])=><div key={label} className="member-performance-gr"><small>{label}</small><strong>{value}</strong></div>)}</div>
 <label className="roster-check"><input type="checkbox" checked={!rankExclude} onChange={e=>setRankExclude(!e.target.checked)}/>Include marked whales in rankings</label>
 <div className="member-performance-group"><h4>Recorded participant rankings</h4><div className="roster-table-wrap"><table><thead><tr><th>Metric</th><th>Guild rank</th><th>Class rank</th></tr></thead><tbody><tr><th scope="row">Damage</th><td>{rank(ranks?.damage.guild)}</td><td>{rank(ranks?.damage.class)}</td></tr><tr><th scope="row">Character Power</th><td>{rank(ranks?.cp.guild)}</td><td>{rank(ranks?.cp.class)}</td></tr></tbody></table></div></div>
 {!compact&&<><label className="roster-check"><input type="checkbox" checked={peerExclude} onChange={e=>setPeerExclude(e.target.checked)}/>Exclude whales from efficiency benchmarks</label><p className="roster-note">Efficiency: {evaluation?.efficiency!=null?fmt(evaluation.efficiency)+'% · ':''}{evaluation?evaluationLabels[evaluation.status]??evaluation.status:'Not evaluated'}{evaluation?.peerCount?' · '+evaluation.peerCount+' peers':''}</p>
 <p className="roster-note">GR observation: {result.gearContext?.capturedAt?date(result.gearContext.capturedAt)+' (Manila)': 'Unavailable'}. {result.gearContext?.reason??''}</p>
 <div className="member-performance-group"><h4>{selected.session.bossName} progression</h4><p className="roster-note">Same-boss recorded runs in this loaded history. CP uses accumulated damage; different session durations affect CP comparability.</p><div className="roster-table-wrap"><table><thead><tr><th>Session</th><th>GR</th><th>Damage</th><th>DPS</th><th>CP</th><th>Guild damage rank</th><th>Guild CP rank</th></tr></thead><tbody>{sameBoss.map(r=>{const k=rankExclude?r.result.nonWhaleRanks:r.result.allRanks;return <tr key={r.session.id}><th scope="row">{date(r.session.startsAt)}<small>{r.session.durationSeconds}s</small></th><td>{fmt(r.result.gearContext?.gearScore)}</td><td>{r.result.damageRaw}</td><td>{fmt(r.result.averageDpsEstimate)}</td><td>{fmt(r.result.characterPower)}</td><td>{rank(k?.damage.guild)}</td><td>{rank(k?.cp.guild)}</td></tr>;})}</tbody></table></div></div></>}
 {history.hasMore&&!compact&&<p className="roster-note">Latest 20 matching runs shown. Select a specific boss for more focused history.</p>}
 <details><summary>About these results</summary><p className="roster-note">CP and full-duration DPS are estimates, not official in-game stats. Rankings use known positive observations within each reviewed session, not the entire roster. Missing GR remains unknown. Current whale tags and shared support policy version {history.benchmarkPolicyVersion} apply to historical comparisons; original data remains unchanged.</p></details>
 </>}
 </>}
 </section>;
}
