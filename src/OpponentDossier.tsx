import {useEffect,useState} from 'react';
import {LeagueJob} from './LeagueGuildComparison';
import './opponent-dossier.css';
type Opponent={guild:string;count:number;lastSeen:string};
type Dossier={guild:string;truncated:boolean;observedPlayers:number;returningPlayers:number;playersTruncated:boolean;results:{wins:number;losses:number;draws:number;unknown:number};history:{id:string;matchId:string;occurredAt:string;stage:string|null;result:string|null;players:number;main:number;sub:number}[];latestComposition:{job:string;main:number;sub:number}[];players:{name:string;encounters:number;lastSeen:string;lastFields:string[];lastClasses:string[];main:number;sub:number}[]};
const ROOT='/api/management/league';
const date=(v:string)=>new Date(v).toLocaleDateString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium'});
export function OpponentDossier({onExpired}:{onExpired:()=>void}){
 const [index,setIndex]=useState<Opponent[]>([]),[offset,setOffset]=useState(0),[more,setMore]=useState(false),[guild,setGuild]=useState(''),[data,setData]=useState<Dossier|null>(null),[error,setError]=useState(''),[indexError,setIndexError]=useState(''),[loading,setLoading]=useState(true),[pending,setPending]=useState(false),[reload,setReload]=useState(0),[search,setSearch]=useState(''),[page,setPage]=useState(0);
 useEffect(()=>{
  let cancelled=false;setLoading(true);setIndexError('');
  void fetch(ROOT+'/opponents?offset='+offset,{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(r.status===401)onExpired();if(!r.ok)throw Error('Unable to load encountered guilds');return await r.json() as {opponents:Opponent[];hasMore:boolean};}).then(r=>{if(!cancelled){setIndex(r.opponents);setMore(r.hasMore);setGuild(old=>r.opponents.some(p=>p.guild===old)?old:r.opponents[0]?.guild??'');}}).catch(e=>{if(!cancelled)setIndexError(String(e.message??e));}).finally(()=>{if(!cancelled)setLoading(false);});return()=>{cancelled=true;};
 },[offset,reload,onExpired]);
 useEffect(()=>{
  let cancelled=false;setData(null);setError('');setPage(0);setSearch('');setPending(!!guild);if(!guild)return;
  void fetch(ROOT+'/opponent-dossier?guild='+encodeURIComponent(guild),{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(r.status===401)onExpired();if(!r.ok)throw Error('Unable to load opponent dossier');return await r.json() as Dossier;}).then(r=>{if(!cancelled)setData(r);}).catch(e=>{if(!cancelled)setError(String(e.message??e));}).finally(()=>{if(!cancelled)setPending(false);});return()=>{cancelled=true;};
 },[guild,reload,onExpired]);
 const current=data?.guild===guild&&!loading?data:null;
 const filtered=current?.players.filter(p=>p.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))??[];
 const activePage=Math.min(page,Math.max(0,Math.ceil(filtered.length/25)-1));
 const max=Math.max(1,...(current?.latestComposition.map(c=>c.main+c.sub)??[]));
 return <section className="roster-card opponent-dossier" aria-label="Opponent intelligence dossier">
 <div className="roster-card-title"><div><span className="roster-eyebrow">ADVANCED INTELLIGENCE / INT-02</span><h2>Opponent Dossier</h2><p>Historical observations from saved Guild League exports only. Not a live opponent roster.</p></div><button type="button" disabled={loading||pending} onClick={()=>setReload(v=>v+1)}>Refresh</button></div>
 <div className="league-export-controls"><label>Encountered guild<select value={guild} disabled={loading||!index.length} onChange={e=>setGuild(e.target.value)}>{!index.length&&<option value="">No saved opponents</option>}{index.map(p=><option key={p.guild} value={p.guild}>{p.guild} · {p.count} saved encounters</option>)}</select></label><button type="button" disabled={loading||offset===0} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Previous guilds</button><button type="button" disabled={loading||!more} onClick={()=>setOffset(v=>v+50)}>Next guilds</button></div>
 {indexError&&<p className="phase-error" role="alert">{indexError}</p>}
 {error&&<p className="phase-error" role="alert">{error}</p>}
 {(loading||pending)&&<p role="status">Loading historical intelligence…</p>}
 {!loading&&!index.length&&!indexError&&<p className="roster-note">Save a reviewed League workbook with an opponent to begin accumulating intelligence. Screenshot-only matches are not included.</p>}
 {current&&<>
 <h3 className="opponent-name">{current.guild}</h3>
 <p className="roster-note">{current.truncated?'Latest 20 saved encounters only':'All saved workbook encounters for this exact guild label'} · Last recorded battle: {current.history[0]?date(current.history[0].occurredAt):'Unknown'}</p>
 <div className="opponent-kpis">{[{label:'Encounters in view',value:current.history.length},{label:'Observed unique names',value:current.observedPlayers},{label:'Names seen repeatedly',value:current.returningPlayers},{label:'Aeternum W / L / D',value:current.results.wins+' / '+current.results.losses+' / '+current.results.draws}].map(k=><div key={k.label}><small>{k.label}</small><strong>{k.value}</strong></div>)}</div>
 <p className="roster-note">{current.results.unknown} unknown match results. Returning names appeared in at least two saved encounters; not evidence of current membership or attendance.</p>
 <h3>Latest recorded class composition</h3>
 <p className="roster-note">Main and Sub counts represent battlefield entries. Class is recorded at the encounter, not inferred from player history.</p>
 {current.latestComposition.map(c=><div className="opponent-composition" key={c.job}><LeagueJob job={c.job}/><div><small>Main {c.main} · Sub {c.sub}</small><div className="opponent-track"><i style={{width:(c.main+c.sub)/max*100+'%'}}/></div></div><strong>{c.main+c.sub}</strong></div>)}
 {!current.latestComposition.length&&<p>No matching opponent rows in the latest workbook.</p>}
 <h3>Encounter history</h3><div className="league-merged-table opponent-table"><table><thead><tr><th>Date (Manila)</th><th>Aeternum result</th><th>Stage</th><th>Main</th><th>Sub</th><th>Unique names</th></tr></thead><tbody>{current.history.map(h=><tr key={h.id}><td>{date(h.occurredAt)}</td><td>{h.result==='WIN'?'Victory':h.result==='LOSS'?'Defeat':h.result==='DRAW'?'Draw':'Unknown'}</td><td>{h.stage??'Unknown'}</td><td>{h.main}</td><td>{h.sub}</td><td>{h.players}</td></tr>)}</tbody></table></div>
 <details><summary>Observed opponent players ({current.observedPlayers})</summary><p className="roster-note">Exact name within selected guild only. Last seen classes and fields are historical observations. No alias or transfer inference.</p>{current.playersTruncated&&<p role="status">Showing the first 200 names by encounter frequency and recency; search applies to these names only.</p>}
 <label className="roster-field">Search observed names<input type="search" value={search} maxLength={128} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label>
 <div className="league-merged-table opponent-table"><table><thead><tr><th>Player</th><th>Last recorded classes</th><th>Encounters seen</th><th>Main encounters</th><th>Sub encounters</th><th>Last seen</th></tr></thead><tbody>{filtered.slice(activePage*25,(activePage+1)*25).map(p=><tr key={p.name}><td>{p.name}</td><td>{p.lastClasses.map(j=><LeagueJob key={j} job={j}/>)}</td><td>{p.encounters}/{current.history.length}</td><td>{p.main}</td><td>{p.sub}</td><td>{date(p.lastSeen)}</td></tr>)}</tbody></table></div>
 <div className="league-export-controls"><button type="button" disabled={activePage===0} onClick={()=>setPage(activePage-1)}>Previous</button><span>{filtered.length} matching names</span><button type="button" disabled={(activePage+1)*25>=filtered.length} onClick={()=>setPage(activePage+1)}>Next</button></div></details>
 <p className="roster-note">Current GR, equipment, runes, guild membership and future assignments remain unknown. Use this dossier as preparation context, not a prediction.</p>
 </>}
 </section>;
}
