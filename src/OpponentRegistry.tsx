import {useEffect,useState} from 'react';
import {LeagueJob} from './LeagueGuildComparison';
import {OpponentDossier} from './OpponentDossier';
import './opponent-dossier.css';

type Page<T>={items:T[];hasMore:boolean};
type Guild={id:string;guild:string;serverName:string|null;encounters:number;firstSeen:string|null;lastSeen:string|null};
type Coverage={saved:number;linked:number;unlinked:number;inconsistent:number};
type Directory=Page<Guild>&{coverage:Coverage};
type Profile=Guild&{wins:number;losses:number;draws:number;unknown:number;observedPlayers:number;returningPlayers:number;latest:{id:string;occurredAt:string}|null;latestComposition:{job:string;main:number;sub:number}[]};
type Encounter={workbookId:string;matchId:string;occurredAt:string;stage:string|null;result:string|null;main:number;sub:number;players:number};
type Unlinked=Pick<Encounter,'workbookId'|'matchId'|'occurredAt'|'stage'|'result'>&{guild:string};
type Player={name:string;encounters:number;firstSeen:string;lastSeen:string;main:number;sub:number;lastClasses:string[];lastFields:string[]};
const root='/api/management/league/opponent-registry',size=25;
const date=(v:string|null)=>v?new Date(v).toLocaleDateString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium'}):'Unknown';
const resultLabel=(v:string|null)=>v==='WIN'?'Victory':v==='LOSS'?'Defeat':v==='DRAW'?'Draw':'Unknown';
function useRegistry<T>(path:string|null,revision:number,onExpired:()=>void){
 const [state,setState]=useState<{key:string;data:T|null;error:string;loading:boolean}>({key:'',data:null,error:'',loading:false});
 const key=path===null?'':path+'#'+revision;
 useEffect(()=>{
  if(!path)return;
  const controller=new AbortController();let cancelled=false;
  setState({key,data:null,error:'',loading:true});
  void fetch(root+path,{credentials:'same-origin',cache:'no-store',signal:controller.signal})
   .then(async r=>{if(r.status===401&&!cancelled)onExpired();if(!r.ok)throw Error('Unable to load opponent intelligence');return await r.json() as T;})
   .then(data=>{if(!cancelled)setState({key,data,error:'',loading:false});})
   .catch(e=>{if(!cancelled)setState({key,data:null,error:e instanceof Error?e.message:'Unable to load opponent intelligence',loading:false});});
  return()=>{cancelled=true;controller.abort();};
 },[path,key,onExpired]);
 return path===null?{data:null,error:'',loading:false}:state.key===key?state:{data:null,error:'',loading:true};
}
function Paging({offset,more,busy,change,label}:{offset:number;more:boolean;busy:boolean;change:(n:number)=>void;label:string}){
 return <div className="league-export-controls" aria-label={label+' pagination'}><button type="button" disabled={busy||offset===0} onClick={()=>change(Math.max(0,offset-size))}>Previous</button><span>Page {offset/size+1}</span><button type="button" disabled={busy||!more||offset+size>100000} onClick={()=>change(offset+size)}>Next</button></div>;
}
function Status({loading,error}:{loading:boolean;error:string}){
 return <>{loading&&<p role="status">Loading intelligence…</p>}{error&&<p className="phase-error" role="alert">{error}. Use Refresh to retry.</p>}</>;
}
function useDebouncedSearch(value:string){
 const [settled,setSettled]=useState(value);
 useEffect(()=>{const timer=window.setTimeout(()=>setSettled(value),300);return()=>window.clearTimeout(timer);},[value]);
 return settled;
}
const query=(offset:number,search='')=>'offset='+offset+'&search='+encodeURIComponent(search);
export function OpponentRegistry({onExpired}:{onExpired:()=>void}){
 const [revision,setRevision]=useState(0),[view,setView]=useState<'registry'|'review'|'legacy'>('registry');
 const [search,setSearch]=useState(''),[offset,setOffset]=useState(0),[selected,setSelected]=useState('');
 const [reviewSearch,setReviewSearch]=useState(''),[reviewOffset,setReviewOffset]=useState(0);
 const settledSearch=useDebouncedSearch(search),settledReview=useDebouncedSearch(reviewSearch);
 const directory=useRegistry<Directory>('?'+query(offset,settledSearch),revision,onExpired);
 const unlinked=useRegistry<Page<Unlinked>>(view==='review'?'/unlinked?'+query(reviewOffset,settledReview):null,revision,onExpired);
 const chosen=directory.data?.items.find(g=>g.id===selected)??directory.data?.items[0];
 const coverage=directory.data?.coverage;
 return <section className="roster-card opponent-dossier opponent-registry" aria-label="Opponent guild registry">
  <div className="roster-card-title"><div><span className="roster-eyebrow">ADVANCED INTELLIGENCE / INT-02B</span><h2>Opponent Guild Registry</h2><p>Persistent historical intelligence from reviewed League workbooks. Not a live roster.</p></div><button type="button" onClick={()=>setRevision(v=>v+1)}>Refresh</button></div>
  <Status loading={directory.loading} error={directory.error}/>
  {coverage&&<><div className="opponent-kpis">{[{label:'Saved encounters',value:coverage.saved},{label:'Linked consistently',value:coverage.linked-coverage.inconsistent},{label:'Not yet linked',value:coverage.unlinked}].map(k=><div key={k.label}><small>{k.label}</small><strong>{k.value}</strong></div>)}</div>
  {coverage.unlinked>0&&<p className="opponent-review-warning" role="status">{coverage.unlinked} saved encounters await backfill or identity review. Registry profiles exclude these encounters; legacy dossier remains available.</p>}
  {coverage.inconsistent>0&&<p className="phase-error" role="alert">{coverage.inconsistent} inconsistent source links require operator review. Excluded from registry profiles.</p>}</>}
  <div className="member-performance-tabs" role="group" aria-label="Opponent intelligence views"><button type="button" aria-pressed={view==='registry'} onClick={()=>setView('registry')}>Guild directory</button><button type="button" aria-pressed={view==='review'} onClick={()=>setView('review')}>Unlinked sources {coverage?'('+coverage.unlinked+')':''}</button><button type="button" aria-pressed={view==='legacy'} onClick={()=>setView('legacy')}>Legacy dossier</button></div>
  {view==='registry'&&<><label className="roster-field">Search guilds<input type="search" value={search} maxLength={128} onChange={e=>{setSearch(e.target.value);setOffset(0);setSelected('');}} placeholder="Guild name"/></label>
   {directory.data&&<><div className="opponent-registry-directory" role="group" aria-label="Encountered guilds">{directory.data.items.map(g=><button type="button" key={g.id} aria-pressed={chosen?.id===g.id} onClick={()=>setSelected(g.id)}><strong>{g.guild}</strong><small>{g.encounters} linked encounters · {date(g.lastSeen)}</small><small>{g.serverName??'Server unknown'}</small></button>)}</div>
   {!directory.data.items.length&&<p className="roster-note">{search?'No matching registered guilds.':'No registered opponent guilds yet. Reviewed saves and approved historical backfill populate this directory.'}</p>}
   <Paging offset={offset} more={directory.data.hasMore} busy={directory.loading} change={n=>{setOffset(n);setSelected('');}} label="Guild directory"/></>}
   {chosen&&<GuildProfile key={chosen.id} guildId={chosen.id} revision={revision} onExpired={onExpired}/>}</>}
  {view==='review'&&<><h3>Saved encounters without a registry link</h3><p className="roster-note">These sources may await historical backfill or have identity conflicts. Their original battle data is preserved. No automatic alias merge or correction is available here.</p>
   <label className="roster-field">Search unlinked guild labels<input type="search" maxLength={128} value={reviewSearch} onChange={e=>{setReviewSearch(e.target.value);setReviewOffset(0);}}/></label>
   <Status loading={unlinked.loading} error={unlinked.error}/>
   {unlinked.data&&<><div className="league-merged-table opponent-table"><table><thead><tr><th>Recorded guild</th><th>Date (Manila)</th><th>Aeternum result</th><th>Stage</th></tr></thead><tbody>{unlinked.data.items.map(e=><tr key={e.workbookId}><td>{e.guild}</td><td>{date(e.occurredAt)}</td><td>{resultLabel(e.result)}</td><td>{e.stage??'Unknown'}</td></tr>)}</tbody></table></div>
   {!unlinked.data.items.length&&<p>No unlinked sources in this view.</p>}<Paging offset={reviewOffset} more={unlinked.data.hasMore} busy={unlinked.loading} change={setReviewOffset} label="Unlinked sources"/></>}</>}
  {view==='legacy'&&<OpponentDossier onExpired={onExpired}/>}
 </section>;
}
function GuildProfile({guildId,revision,onExpired}:{guildId:string;revision:number;onExpired:()=>void}){
 const [tab,setTab]=useState<'encounters'|'players'>('encounters'),[historyOffset,setHistoryOffset]=useState(0),[playerOffset,setPlayerOffset]=useState(0),[search,setSearch]=useState('');
 const profile=useRegistry<Profile>('/'+guildId,revision,onExpired);
 const encounters=useRegistry<Page<Encounter>>(tab==='encounters'?'/'+guildId+'/encounters?offset='+historyOffset:null,revision,onExpired);
 const settledSearch=useDebouncedSearch(search);
 const players=useRegistry<Page<Player>>(tab==='players'?'/'+guildId+'/players?'+query(playerOffset,settledSearch):null,revision,onExpired);
 const p=profile.data,max=Math.max(1,...(p?.latestComposition.map(c=>c.main+c.sub)??[]));
 return <section className="opponent-registry-profile" aria-label="Selected guild history">
 <Status loading={profile.loading} error={profile.error}/>
 {p&&<><h3 className="opponent-name">{p.guild}</h3><p className="roster-note">Provisional exact-label identity · {p.serverName??'Server unknown'} · First seen {date(p.firstSeen)} · Last seen {date(p.lastSeen)}</p>
 <div className="opponent-kpis">{[{label:'Linked encounters',value:p.encounters},{label:'Observed unique names',value:p.observedPlayers},{label:'Recurring names',value:p.returningPlayers},{label:'Aeternum W / L / D',value:p.wins+' / '+p.losses+' / '+p.draws}].map(k=><div key={k.label}><small>{k.label}</small><strong>{k.value}</strong></div>)}</div>
 <p className="roster-note">{p.unknown} unknown match results. Counts cover all consistently linked encounters, not unlinked sources or current membership.</p>
 <h3>Latest recorded class composition</h3><p className="roster-note">{date(p.latest?.occurredAt??null)} · Main/Sub battlefield entries, not unique players.</p>
 {p.latestComposition.map(c=><div className="opponent-composition" key={c.job}><LeagueJob job={c.job}/><div><small>Main {c.main} · Sub {c.sub}</small><div className="opponent-track"><i style={{width:(c.main+c.sub)/max*100+'%'}}/></div></div><strong>{c.main+c.sub}</strong></div>)}
 {!p.latestComposition.length&&<p>No recorded composition available.</p>}
 <div className="member-performance-tabs" role="group" aria-label="Historical detail"><button type="button" aria-pressed={tab==='encounters'} onClick={()=>setTab('encounters')}>Encounter history</button><button type="button" aria-pressed={tab==='players'} onClick={()=>setTab('players')}>Observed players</button></div>
 {tab==='encounters'&&<><Status loading={encounters.loading} error={encounters.error}/>{encounters.data&&<><div className="league-merged-table opponent-table"><table><thead><tr><th>Date (Manila)</th><th>Aeternum result</th><th>Stage</th><th>Main</th><th>Sub</th><th>Unique names</th></tr></thead><tbody>{encounters.data.items.map(e=><tr key={e.workbookId}><td>{date(e.occurredAt)}</td><td>{resultLabel(e.result)}</td><td>{e.stage??'Unknown'}</td><td>{e.main}</td><td>{e.sub}</td><td>{e.players}</td></tr>)}</tbody></table></div>{!encounters.data.items.length&&<p>No encounters in this view.</p>}<Paging offset={historyOffset} more={encounters.data.hasMore} busy={encounters.loading} change={setHistoryOffset} label="Encounters"/></>}</>}
 {tab==='players'&&<><p className="roster-note">Exact observed names within this guild label only. Main/Sub encounter counts can overlap. No identity or transfer inference.</p><label className="roster-field">Search all observed names<input type="search" maxLength={128} value={search} onChange={e=>{setSearch(e.target.value);setPlayerOffset(0);}}/></label><Status loading={players.loading} error={players.error}/>
 {players.data&&<><div className="league-merged-table opponent-table"><table><thead><tr><th>Observed name</th><th>Last classes / fields</th><th>Encounters</th><th>Main / Sub</th><th>First seen</th><th>Last seen</th></tr></thead><tbody>{players.data.items.map(r=><tr key={r.name}><td>{r.name}</td><td>{r.lastClasses.map(c=><LeagueJob key={c} job={c}/>)}<small>{r.lastFields.join(' / ')}</small></td><td>{r.encounters}</td><td>{r.main} / {r.sub}</td><td>{date(r.firstSeen)}</td><td>{date(r.lastSeen)}</td></tr>)}</tbody></table></div>{!players.data.items.length&&<p>No matching observed names.</p>}<Paging offset={playerOffset} more={players.data.hasMore} busy={players.loading} change={setPlayerOffset} label="Observed players"/></>}</>}
 <p className="roster-note">Current GR, equipment, membership and future assignments remain unknown.</p></>}
 </section>;
}
