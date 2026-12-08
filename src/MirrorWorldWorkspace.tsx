import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import './mirror-world.css';
import {ClassBadge,classAccent} from './ClassBadge';
import {membershipLabel,type MembershipIdentity} from './lib/member-membership';
import { uploadMirrorEvidence } from './lib/mirror-evidence';
import { MirrorOcrReview } from './MirrorOcrReview';
import { MirrorBossInsights } from './MirrorBossInsights';
import {MirrorGearReview} from './MirrorGearReview';
import {MirrorBenchmarkSettings,evaluationLabels,type PolicyRecord,type Evaluation} from './MirrorBenchmarkSettings';
import {defaultFilters,filterMirrorRows,validGRRange,type MirrorFilters,type MirrorRanks,type RankBucket} from './lib/mirror-leaderboard';

type Officer={id:string;role:'GUILD_LEADER'|'OFFICER'|'CLERK'};
type Context={officer:Officer;onExpired:()=>void};
type Boss={id:string;name:string;race:string|null;size:string|null;element:string|null;elementLevel:number|null;version:number};
type BossPreset={key:string;name:string;element:string;race:string;size:string;monsterLevel:number;bossId:string|null;status:'new'|'ready'|'incomplete'|'conflict'|'ambiguous';missing:string[];conflicts:string[]};
type Session={id:string;bossId:string;bossName:string;startsAt:string;durationSeconds:number;rotation:string|null};
type Member=MembershipIdentity;
type Result={
  id:string;memberId:string;characterName:string;rank:number|null;damageRaw:string;
  damageEstimate:string;approximate:boolean;averageDpsEstimate:string;
  characterPower?:string|null;gearContext?:{snapshotId:string|null;capturedAt:string|null;sourceRow:number|null;sourcePlayer:string|null;gearScore:number|null;job:string|null;reason:string|null}|null;
  sourceReference:string;evidenceUploadId:string|null;version:number;reviewedAt:string;
  marked?:boolean;support?:boolean;allEvaluation?:Evaluation|null;nonWhaleEvaluation?:Evaluation|null;
  allRanks?:MirrorRanks|null;nonWhaleRanks?:MirrorRanks|null;
};
type Detail={session:Session;results:Result[];truncated?:boolean;benchmarkPolicy?:PolicyRecord};
const root='/api/management/mirror-world';
function localDateTime(){
  const now=new Date();
  return new Date(now.getTime()+8*60*60000).toISOString().slice(0,16);
}
function message(error:unknown){return error instanceof Error?error.message:'Unable to complete the request';}
async function api<T>(path:string,init:RequestInit={},onExpired?:()=>void):Promise<T>{
  const res=await fetch(path,{credentials:'same-origin',cache:'no-store',...init,
    headers:{...(init.body?{'Content-Type':'application/json'}:{}),...init.headers}});
  if(res.status===401)onExpired?.();
  if(!res.ok){const body=await res.json().catch(()=>({})) as {error?:string};
    throw new Error(body.error||`Request failed (${res.status})`);}
  return res.status===204?undefined as T:res.json() as Promise<T>;
}
const empty={memberId:'',rank:'',damageRaw:'',sourceReference:'',reviewed:false,reason:''};
function formatDamage(value:string){try{return BigInt(value).toLocaleString('en-US');}catch{return value;}}
function formatDecimal(value:string|null|undefined){if(value==null)return '—';const [whole,fraction]=value.split('.');return formatDamage(whole)+(fraction?'.'+fraction:'');}
function rankLabel(r:RankBucket|null|undefined){return r?.rank!=null?'#'+r.rank+' / '+r.known:'—';}
function dateLabel(instant:string){return new Date(instant).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});}

export function MirrorWorldView({officer,onExpired}:Context){
  const [bosses,setBosses]=useState<Boss[]>([]);
  const [presets,setPresets]=useState<BossPreset[]>([]);
  const [sessions,setSessions]=useState<Session[]>([]);
  const [members,setMembers]=useState<Member[]>([]);
  const [selected,setSelected]=useState('');
  const [viewBoss,setViewBoss]=useState('');
  const [recordOpen,setRecordOpen]=useState(false),[manualOpen,setManualOpen]=useState(false);
  const initialSelection=useRef(false);
  const [detail,setDetail]=useState<Detail|null>(null);
  const [excludeWhales,setExcludeWhales]=useState(true);
  const [rankExclude,setRankExclude]=useState(true),[filters,setFilters]=useState<MirrorFilters>(defaultFilters),[page,setPage]=useState(0);
  function changeFilter<K extends keyof MirrorFilters>(key:K,value:MirrorFilters[K]){setFilters(old=>({...old,[key]:value}));setPage(0);}
  useEffect(()=>{setFilters(defaultFilters);setPage(0);},[selected]);
  const [bossName,setBossName]=useState('');
  const [bossId,setBossId]=useState('');
  const [date,setDate]=useState(localDateTime);
  const [duration,setDuration]=useState('600');
  const [rotation,setRotation]=useState('');
  const [form,setForm]=useState(empty);
  const [screenshot,setScreenshot]=useState<File|null>(null);
  const [editing,setEditing]=useState<Result|null>(null);
  const [busy,setBusy]=useState(false);
  const [importBusy,setImportBusy]=useState(false);
  const detailRequest=useRef(0);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [refreshCounter,setRefreshCounter]=useState(0);

  const refresh=useCallback(async()=>{
    const [b,s,m,p]=await Promise.all([
      api<{bosses:Boss[]}>(root+'/bosses',{},onExpired),
      api<{sessions:Session[]}>(root+'/sessions',{},onExpired),
      api<{members:Member[]}>('/api/management/members?limit=250',{},onExpired),
      api<{presets:BossPreset[]}>(root+'/boss-presets',{},onExpired)
    ]);
    setPresets(p.presets);setBosses(b.bosses);setSessions(s.sessions);setMembers(m.members);
    setBossId(old=>old||b.bosses[0]?.id||'');
    if(!initialSelection.current){initialSelection.current=true;const first=[...s.sessions].sort((a,b)=>Date.parse(b.startsAt)-Date.parse(a.startsAt))[0];setSelected(first?.id??'');setViewBoss(first?.bossId??b.bosses[0]?.id??'');if(first)setBossId(first.bossId);}
  },[onExpired]);
  const refreshDetail=useCallback(async(id:string)=>{
    const request=++detailRequest.current;
    const data=await api<Detail>(root+'/sessions/'+id,{},onExpired);
    if(request!==detailRequest.current)return;
    setDetail(data);
    setRefreshCounter(old=>old+1);
  },[onExpired]);
  useEffect(()=>{void refresh().catch(e=>setError(message(e)));},[refresh]);
  useEffect(()=>{
    setDetail(null);
    if(!selected){detailRequest.current++;return;}
    void refreshDetail(selected).catch(e=>setError(message(e)));
    return()=>{detailRequest.current++;};
  },[selected,refreshDetail]);

  async function execute(action:()=>Promise<void>){
    setBusy(true);setError('');setNotice('');
    try{await action();}catch(e){setError(message(e));}
    finally{setBusy(false);}
  }
  function installPresets(){void execute(async()=>{
    const r=await api<{created:number;updated:number;skipped:string[]}>(root+'/boss-presets',{method:'POST',body:JSON.stringify({reviewed:true})},onExpired);
    await refresh();setNotice('Boss presets: '+r.created+' added, '+r.updated+' completed.'+(r.skipped.length?' Review existing conflicts: '+r.skipped.join(', '):''));
  });}
  function addBoss(e:FormEvent){e.preventDefault();void execute(async()=>{
    const data=await api<{boss:Boss}>(root+'/bosses',{
      method:'POST',body:JSON.stringify({name:bossName,race:null,size:null,element:null,elementLevel:null})
    },onExpired);
    await refresh();setBossId(data.boss.id);setBossName('');
    setNotice('Boss added. Its race, size and element are unknown until verified.');
  });}
  function chooseBoss(id:string){if(busy||importBusy)return;if((recordOpen||manualOpen)&&!window.confirm('Switch boss and discard any unsaved result entry?'))return;setRecordOpen(false);setManualOpen(false);resetResult();setViewBoss(id);setBossId(id);setSelected([...sessions].filter(s=>s.bossId===id).sort((a,b)=>Date.parse(b.startsAt)-Date.parse(a.startsAt))[0]?.id??'');}
  function chooseSession(id:string){if(busy||importBusy)return;if((recordOpen||manualOpen)&&!window.confirm('Switch session and discard any unsaved result entry?'))return;setRecordOpen(false);setManualOpen(false);resetResult();setSelected(id);}
  function addSession(e:FormEvent){e.preventDefault();void execute(async()=>{
    if(!bossId)throw new Error('Choose an existing boss first');
    if(selected&&!window.confirm('Create a new session? Any unsaved result entry in the selected session will be discarded.'))return;
    const dateObj=new Date(date+':00+08:00');
    if(Number.isNaN(dateObj.getTime()))throw new Error('Select a valid event time');
    const data=await api<{session:Session}>(root+'/sessions',{
      method:'POST',body:JSON.stringify({
        bossId,startsAt:dateObj.toISOString(),durationSeconds:Number(duration),
        rotation:rotation.trim()||null
      })
    },onExpired);
    await refresh();resetResult();setViewBoss(bossId);setSelected(data.session.id);setRotation('');setRecordOpen(true);setManualOpen(false);
    setNotice('Mirror World session created. Review individual results before saving.');
  });}
  function deleteSession(){
    if(officer.role!=='GUILD_LEADER'||busy||importBusy||!detail||detail.session.id!==selected||detail.truncated)return;
    const target=detail.session,expectedResults=detail.results.length;
    const reason=window.prompt('Why remove '+target.bossName+' on '+dateLabel(target.startsAt)+'? (At least 5 characters)');
    if(reason===null)return;
    if(reason.trim().length<5||reason.trim().length>1000){setError('Enter a removal reason of 5–1000 characters.');return;}
    if(!window.confirm('Remove this session and its '+expectedResults+' reviewed results from active rankings and history? Stored records and evidence references are retained. Unsaved intake will be discarded.'))return;
    void execute(async()=>{
      await api(root+'/sessions/'+target.id,{method:'DELETE',body:JSON.stringify({reason:reason.trim(),expectedResults,confirmed:true})},onExpired);
      setRecordOpen(false);setManualOpen(false);resetResult();setSelected('');setDetail(null);detailRequest.current++;
      setSessions(old=>old.filter(s=>s.id!==target.id));
      setNotice('Session removed from active views; historical data retained.');
      await refresh();
    });
  }
  function editResult(r:Result){
    if(importBusy||busy)return;if(manualOpen&&!window.confirm('Replace unsaved manual result entry?'))return;setManualOpen(true);setEditing(r);setScreenshot(null);
    setForm({memberId:r.memberId,rank:r.rank===null?'':String(r.rank),
      damageRaw:r.damageRaw,sourceReference:r.sourceReference,reviewed:false,reason:''});
    setError('');setNotice('');
  }
  function resetResult(){setEditing(null);setForm(empty);setScreenshot(null);}
  function saveResult(e:FormEvent){e.preventDefault();if(!selected||importBusy||busy||detail?.session.id!==selected||detail.session.bossId!==viewBoss)return;void execute(async()=>{
    if(!form.reviewed)throw new Error('You must personally review the source before saving');
    if(!form.memberId)throw new Error('Match the result to an actual member');
    if(editing&&screenshot)throw new Error('For an audited correction, retain the linked screenshot and update the reference');
    let membershipReviewed=false;
    if(!editing||editing.memberId!==form.memberId){
      const index=await api<{members:MembershipIdentity[]}>(root+'/roster-index?sessionId='+encodeURIComponent(selected),{},onExpired);
      const member=index.members.find(m=>m.id===form.memberId);
      if(!member||member.membershipEligibility==='excluded'||!member.membershipEligibility)throw Error('This member is not eligible for the selected encounter; refresh the registry.');
      if(member.membershipEligibility==='review'){
        if(!window.confirm('Historical membership is uncertain. Confirm that '+member.characterName+' was a member at this encounter based on your source?'))return;
        membershipReviewed=true;
      }
    }
    const image=screenshot?await uploadMirrorEvidence(screenshot,onExpired):null;
    const body={
      memberId:form.memberId,rank:form.rank.trim()?Number(form.rank):null,
      damageRaw:form.damageRaw,sourceReference:(image?.originalName||form.sourceReference).trim(),
      evidenceUploadId:image?.id??editing?.evidenceUploadId??null,reviewed:true,...(membershipReviewed?{membershipReviewed:true}:{})
    };
    if(editing){
      await api(root+'/sessions/'+selected+'/results/'+editing.id,{
        method:'PATCH',body:JSON.stringify({...body,version:editing.version,reason:form.reason})
      },onExpired);
    }else{
      await api(root+'/sessions/'+selected+'/results',{
        method:'POST',body:JSON.stringify(body)
      },onExpired);
    }
    await refreshDetail(selected);resetResult();
    setNotice(image?'Reviewed result saved with private screenshot. Image bytes expire after 7 days.':
      'Reviewed result saved.');
  });}

  const selectedResults=detail?.session.id===selected&&detail.session.bossId===viewBoss?detail.results:[];
  const jobs=[...new Set(selectedResults.flatMap(r=>r.gearContext?.job?[r.gearContext.job]:[]))].sort((a,b)=>a.localeCompare(b));
  const visible=filterMirrorRows(selectedResults,filters,excludeWhales);
  const pageCount=Math.max(1,Math.ceil(visible.length/25)),activePage=Math.min(page,pageCount-1);
  const topDamage=selectedResults.reduce<bigint|null>((top,r)=>{const damage=BigInt(r.damageEstimate);return top===null||damage>top?damage:top;},null);
  return <div className="mirror-world">
    <header className="phase-header"><span className="roster-eyebrow">GUILD COMMAND CENTER / PERFORMANCE</span>
      <h1>Mirror World</h1>
      <p>Boss-specific accumulated damage from reviewed screenshots. Average DPS is a secondary duration-based estimate.</p>
    </header>
    {error&&<p className="phase-error" role="alert">{error}</p>}
    {notice&&<p className="phase-success" role="status">{notice}</p>}
    <section className="roster-card mirror-preset-catalog">
      <div className="roster-card-title"><div><h2>Choose a boss</h2><p>View results by encounter.</p></div>{officer.role!=='CLERK'&&presets.some(p=>p.status==='new'||p.status==='incomplete')&&<button type="button" disabled={busy||importBusy} onClick={installPresets}>Install / complete presets</button>}</div>
      <div className="mirror-preset-grid">{presets.map(p=><button key={p.key} type="button" disabled={!p.bossId||busy||importBusy} aria-pressed={!!p.bossId&&viewBoss===p.bossId} onClick={()=>{if(p.bossId)chooseBoss(p.bossId);}}>
        <strong>{p.name}</strong><small>Lv. {p.monsterLevel}</small><span>{p.element} · {p.race} · {p.size}</span><small>{p.status==='ready'?'':p.status==='new'?'Not installed':p.status==='incomplete'?'Missing metadata':p.status==='ambiguous'?'Duplicate names — review':'Existing metadata differs — review'}</small>
      </button>)}</div>
      <details><summary>Boss preset information</summary><p className="roster-note">Setup adds missing bosses and fills missing attributes on matching records. Existing non-null attributes, element levels and saved sessions remain unchanged. Officers must resolve conflicts using audited boss editing. Monster level is reference-only, not elemental level.</p></details>
    </section>
    <section className="roster-card">
      <div className="roster-card-title"><div><h2>Session results</h2><p>Choose a recorded session for this boss.</p></div></div>
      <label className="roster-field">Boss<select value={viewBoss} disabled={busy||importBusy} onChange={e=>chooseBoss(e.target.value)}><option value="">Choose boss</option>{bosses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label className="roster-field">Session (Manila)<select disabled={busy||importBusy} value={selected} onChange={e=>chooseSession(e.target.value)}><option value="">Choose session</option>{sessions.filter(s=>s.bossId===viewBoss).map(s=><option key={s.id} value={s.id}>{dateLabel(s.startsAt)} · {s.durationSeconds}s</option>)}</select></label>
      {!selected?<p className="roster-note">No session selected. Choose a saved session or record results below. History is limited to the latest 100 sessions across bosses.</p>:detail?.session.id!==selected?<p role="status">Loading session results…</p>:<div className="mirror-session-summary"><h3>{detail.session.bossName}</h3><p>{dateLabel(detail.session.startsAt)} (Manila) · {detail.session.durationSeconds}s · {detail.results.length} reviewed players</p><div className="mirror-summary-metrics"><div><small>Reviewed players</small><strong>{selectedResults.length}</strong></div><div><small>Highest recorded damage (estimate)</small><strong>{topDamage===null?'—':topDamage.toLocaleString('en-US')}</strong></div></div><small>Damage totals are screenshot observations. Average DPS is an estimate.</small>{officer.role==='GUILD_LEADER'&&<details><summary>Session management</summary><p className="roster-note">Remove an erroneous session from active analytics while retaining its original records.</p><button type="button" disabled={busy||importBusy||!!detail.truncated} onClick={deleteSession}>Delete session</button>{detail.truncated&&<small>Removal unavailable because the full result count is not visible.</small>}</details>}</div>}
    </section>
    {detail?.session.id===selected&&detail.session.bossId===viewBoss&&<section className="roster-card">
        <h2>Damage leaderboard</h2><p>Reviewed results for the selected session. Original in-game ranks remain unchanged.</p>
        {!detail.results.length&&<p className="roster-note">No reviewed results yet. Missing ranks are not zero scores.</p>}
        <p className="roster-note">GR available for {detail.results.filter(r=>r.gearContext?.gearScore!=null).length}/{detail.results.length} reviewed players. CP = damage ÷ session GR. Average DPS uses the recorded session duration; standard duration is 600 seconds. Historical GR is a dated observation, not a live equipment reading.</p>
        <div className="mirror-actions"><label className="roster-check"><input type="checkbox" checked={excludeWhales} onChange={e=>setExcludeWhales(e.target.checked)}/>Exclude marked whales from benchmarks</label><button type="button" disabled={busy||importBusy} onClick={()=>void refreshDetail(selected).catch(e=>setError(message(e)))}>Refresh results & settings</button></div>
        {detail.truncated&&<p className="roster-note" role="alert">Only 500 reviewed results shown; comparative rankings and benchmarks paused because the session exceeds the review limit.</p>}
        {detail.benchmarkPolicy?<><p className="roster-note">Comparable peers: same recorded class/session · GR ±{detail.benchmarkPolicy.policy.grRange}% · at least {detail.benchmarkPolicy.policy.minPeers} other eligible players. Support designations always exempt. Current rules and whale tags apply to historical views.</p><MirrorBenchmarkSettings key={detail.session.id+':'+detail.benchmarkPolicy.version} record={detail.benchmarkPolicy} rows={detail.results} canEdit={officer.role!=='CLERK'} disabled={busy||importBusy} onSave={async record=>{await api(root+'/benchmark-policy',{method:'PUT',body:JSON.stringify(record)},onExpired);await refreshDetail(selected);}}/></>:<p className="roster-note">Benchmark settings unavailable. Refresh after API update.</p>}
        {officer.role!=='CLERK'&&<MirrorGearReview key={selected} sessionId={selected} onExpired={onExpired} onSaved={()=>refreshDetail(selected)} disabled={busy||importBusy} onBusyChange={setImportBusy}/>}
        <div className="mirror-filter-controls">
          <label className="roster-field">Search player<input value={filters.search} onChange={e=>changeFilter('search',e.target.value)} placeholder="Character name"/></label>
          <label className="roster-field">Class<select value={filters.job} onChange={e=>changeFilter('job',e.target.value)}><option value="">All classes</option>{jobs.map(j=><option key={j} value={'job:'+j}>{j}</option>)}<option value="unknown">Unknown class</option></select></label>
          <label className="roster-field">Sort by<select value={filters.sort} onChange={e=>changeFilter('sort',e.target.value as MirrorFilters['sort'])}>{([['damage','Total damage'],['dps','Average DPS'],['gr','Gear Rating'],['cp','Character Power'],['efficiency','Efficiency'],['rank','In-game rank'],['name','Player name']] as const).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
        </div>
        <details className="mirror-benchmark-settings"><summary>Advanced display filters</summary><div className="mirror-filter-controls">
          <label className="roster-field">Minimum GR<input type="number" min="0" step="1" value={filters.grMin} onChange={e=>changeFilter('grMin',e.target.value)} placeholder="Any"/></label>
          <label className="roster-field">Maximum GR<input type="number" min="0" step="1" value={filters.grMax} onChange={e=>changeFilter('grMax',e.target.value)} placeholder="Any"/></label>
          <label className="roster-field">GR availability<select value={filters.knownGR} onChange={e=>changeFilter('knownGR',e.target.value as MirrorFilters['knownGR'])}><option value="all">All</option><option value="known">Known GR</option><option value="unknown">Unknown GR</option></select></label>
          <label className="roster-field">Whale visibility<select disabled={!detail.benchmarkPolicy} value={filters.whales} onChange={e=>changeFilter('whales',e.target.value as MirrorFilters['whales'])}><option value="all">All players</option><option value="hide">Hide marked whales</option><option value="only">Marked whales only</option></select></label>
          <label className="roster-field">Support visibility<select disabled={!detail.benchmarkPolicy} value={filters.support} onChange={e=>changeFilter('support',e.target.value as MirrorFilters['support'])}><option value="all">All players</option><option value="hide">Hide designated support</option><option value="only">Designated support only</option></select></label>
          <label className="roster-field">Efficiency status<select value={filters.status} onChange={e=>changeFilter('status',e.target.value)}><option value="">All statuses</option>{Object.entries(evaluationLabels).map(([v,label])=><option key={v} value={v}>{label}</option>)}<option value="unavailable">Not evaluated</option></select></label>
        </div></details>
        {!validGRRange(filters)&&<p className="roster-error" role="alert">Enter a valid nonnegative whole-number GR range; minimum must not exceed maximum.</p>}
        <div className="mirror-actions mirror-leaderboard-actions"><label className="roster-check"><input type="checkbox" checked={!rankExclude} onChange={e=>setRankExclude(!e.target.checked)}/>Include marked whales in comparative rankings</label><button type="button" onClick={()=>{setFilters(defaultFilters);setPage(0);}}>Reset display filters</button></div>
        <p className="roster-note">Showing {visible.length} of {selectedResults.length} reviewed players. Display filters do not alter rankings or peer benchmarks. Comparative ranks include support players; CP uses known positive GR. Rank denominators count known observations, including zero; only positive values earn a rank.</p>
        {!visible.length&&selectedResults.length>0&&<p className="roster-note">No players match the selected display filters.</p>}
        <div className="roster-table-wrap mirror-leaderboard-scroll" tabIndex={0} aria-label="Mirror World performance table"><table className="mirror-performance-table"><thead><tr><th>Game rank</th><th>Player</th><th>Class</th><th>GR</th><th>Total damage</th><th>Avg. DPS</th><th>Character Power</th><th>Damage rank</th><th>CP rank</th><th>Efficiency</th><th>Details</th></tr></thead><tbody>
          {visible.slice(activePage*25,(activePage+1)*25).map(r=>{const evaluation=excludeWhales?r.nonWhaleEvaluation:r.allEvaluation,ranks=rankExclude?r.nonWhaleRanks:r.allRanks;return <tr key={r.id}><td>{r.rank??'—'}</td><th scope="row" className="mirror-player-name"><strong>{r.characterName}</strong>{r.marked&&<small className="mirror-whale-tag">🐋 Whale</small>}{r.support&&<small>Support</small>}</th><td><span className="mirror-class-label" style={classAccent(r.gearContext?.job)}><ClassBadge job={r.gearContext?.job}/><span>{r.gearContext?.job??'—'}</span></span></td><td>{r.gearContext?.gearScore?.toLocaleString('en-US')??'—'}</td><td><strong>{r.damageRaw}</strong><small>{r.approximate?'≈ ':''}{formatDamage(r.damageEstimate)}</small></td><td>{formatDecimal(r.averageDpsEstimate)}</td><td><strong>{formatDecimal(r.characterPower)}</strong></td><td><strong>{rankLabel(ranks?.damage.guild)}</strong><small>Guild</small><small>Class {rankLabel(ranks?.damage.class)}</small></td><td><strong>{rankLabel(ranks?.cp.guild)}</strong><small>Guild</small><small>Class {rankLabel(ranks?.cp.class)}</small></td><td>{evaluation?.efficiency!=null&&<strong>{formatDecimal(evaluation.efficiency)}%</strong>}<small>{evaluation?evaluationLabels[evaluation.status]??evaluation.status:'Not evaluated'}</small>{evaluation&&evaluation.peerCount>0&&<small>{evaluation.peerCount} peers{evaluation.medianCP!==null?' · median CP '+formatDecimal(evaluation.medianCP):''}</small>}</td><td><details><summary>Source & correction</summary><small>{r.sourceReference} · version {r.version}</small>{r.gearContext?.capturedAt&&<small>Dossier: {dateLabel(r.gearContext.capturedAt)} (Manila) · {r.gearContext.snapshotId}{r.gearContext.sourceRow?' · row '+r.gearContext.sourceRow:''}</small>}<small>{r.gearContext?r.gearContext.reason??'Dated exact-name observation saved with result':'Historical GR/class not captured (legacy result)'}</small>{r.evidenceUploadId&&<a target="_blank" rel="noopener noreferrer" href={'/api/management/attendance/evidence/'+r.evidenceUploadId+'/file'}>View private screenshot (7-day window)</a>}<button type="button" disabled={busy||importBusy} onClick={()=>editResult(r)}>Correct</button></details></td></tr>;})}
        </tbody></table></div>
        {visible.length>25&&<div className="mirror-actions"><button type="button" disabled={activePage===0} onClick={()=>setPage(activePage-1)}>Previous</button><span>Page {activePage+1} of {pageCount}</span><button type="button" disabled={activePage+1>=pageCount} onClick={()=>setPage(activePage+1)}>Next</button></div>}
        <details><summary>How efficiency is calculated</summary><p className="roster-note">Character Power is total damage divided by recorded GR. Efficiency is CP divided by median comparable peer CP, multiplied by 100. Self excluded; zero damage is known, zero median cannot be evaluated. Thresholds: 150% exceptional, 120% standout, 100% above benchmark, 80% within expected range, below 80% review suggested. These are provisional descriptive indicators, not grades or evidence of poor play. Damage and gear observations may be approximate. Display filters must not change peer pools.</p></details>
      </section>}
    <details className="roster-card officer-secondary"><summary>Historical performance & boss information</summary>
<MirrorBossInsights bosses={bosses} members={members}
      activeBossId={viewBoss} role={officer.role}
      refreshCounter={refreshCounter} onExpired={onExpired}
      onBossUpdated={async()=>{await refresh();if(selected)await refreshDetail(selected);}} />
    </details>
    <section className="roster-card"><div className="roster-card-title"><div><h2>Record Mirror World results</h2><p>Create a session or add reviewed screenshots to the selected session.</p></div><button type="button" className="roster-primary" disabled={busy||importBusy} aria-expanded={recordOpen} onClick={()=>{if(recordOpen&&!window.confirm('Close intake and discard any unsaved screenshot candidates?'))return;setRecordOpen(v=>!v);}}>{recordOpen?'Close intake':'+ Record results'}</button></div></section>
    {recordOpen&&<>
<section className="roster-card">
        <h2>New session</h2>
        <p className="roster-note">Use the preset catalog above. Custom boss creation is available for future encounters.</p>
        {officer.role!=='CLERK'&&<details><summary>Add custom boss</summary><form className="mirror-form" onSubmit={addBoss}>
          <label>Boss name<input value={bossName} maxLength={100} required
            onChange={e=>setBossName(e.target.value)} placeholder="Enter verified boss name"/></label>
          <button className="roster-primary" disabled={busy||importBusy}>Add boss</button>
        </form></details>}
        <form className="mirror-form" onSubmit={addSession}>
          <label>Boss<select required value={bossId} onChange={e=>setBossId(e.target.value)}>
            <option value="">Select boss</option>
            {bosses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
          </select></label>
          <label>Event date & time (Manila)<input type="datetime-local" required value={date}
            onChange={e=>setDate(e.target.value)}/></label>
          <label>Duration (seconds, tentative 600s default; verify)<input type="number" min={60} max={7200} step={1}
            value={duration} onChange={e=>setDuration(e.target.value)}/></label>
          <label>Rotation (optional)<input maxLength={80} value={rotation}
            onChange={e=>setRotation(e.target.value)}/></label>
          <button className="roster-primary" disabled={busy||importBusy||!bossId}>Create session</button>
        </form>
      </section>
{detail?.session.id===selected&&<MirrorOcrReview key={selected} sessionId={detail.session.id} role={officer.role} existing={detail.results}
      onExpired={onExpired} onBusyChange={setImportBusy} onSaved={()=>refreshDetail(detail.session.id)} />}
    </>}
    {detail?.session.id===selected&&<div className="roster-row-actions"><button type="button" disabled={busy||importBusy} aria-expanded={manualOpen} onClick={()=>{if(manualOpen&&!window.confirm('Discard unsaved manual result entry?'))return;resetResult();setManualOpen(v=>!v);}}>{manualOpen?'Close manual entry':'Enter a result manually'}</button></div>}
{detail?.session.id===selected&&manualOpen&&<section className="roster-card">
        <h2>{editing?'Correct reviewed result':'Record player result'}</h2>
        <p className="roster-note">Use manual entry or the screenshot reader above. Verify every value against the original image before saving.</p>
        <form className="mirror-form" onSubmit={saveResult}>
          <label>Member<select required value={form.memberId}
            onChange={e=>setForm({...form,memberId:e.target.value})}>
            <option value="">Match a guild member</option>
            {members.map(m=><option key={m.id} value={m.id}>{m.characterName} ({membershipLabel(m.memberStatus)})</option>)}
          </select></label>
          <label>Visible rank (optional)<input type="number" min={1} max={500}
            value={form.rank} onChange={e=>setForm({...form,rank:e.target.value})}/>
          </label>
          <label>Total damage as displayed<input required maxLength={32}
            placeholder="18.8B" value={form.damageRaw}
            onChange={e=>setForm({...form,damageRaw:e.target.value})}/></label>
          <label>Screenshot/source reference<input required={!screenshot} maxLength={255}
            placeholder="mirror-ranking-page1.png" value={form.sourceReference}
            onChange={e=>setForm({...form,sourceReference:e.target.value})}/></label>
          {!editing&&<label>Private screenshot (optional, expires after 7 days)
            <input type="file" accept="image/png,image/jpeg,image/webp"
              onChange={e=>setScreenshot(e.target.files?.[0]??null)}/></label>}
          {editing&&<label>Correction reason<textarea required minLength={5} maxLength={1000}
            value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})}
            placeholder="Explain what changed in the source review"/></label>}
          <label className="mirror-review"><input type="checkbox" checked={form.reviewed}
            onChange={e=>setForm({...form,reviewed:e.target.checked})}/>
            I checked the member, rank and total damage against the source screenshot</label>
          <div className="mirror-actions">
            <button className="roster-primary" disabled={busy||importBusy||!form.reviewed}>
              {busy?'Saving…':editing?'Save audited correction':'Save reviewed result'}</button>
            {editing&&<button type="button" onClick={resetResult}>Cancel</button>}
          </div>
        </form>
      </section>}
  </div>;
}
