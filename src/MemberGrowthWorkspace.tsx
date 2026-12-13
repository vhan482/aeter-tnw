import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {readMemberWorkbook,compareMemberSnapshots,knownGearScore,type MemberExportRow,type Resolution,type ResolutionChange} from './lib/member-export';
import {DossierOverview} from './DossierOverview';
import {MemberChangeReview} from './MemberChangeReview';
import {CurrentMemberReview} from './CurrentMemberReview';
import './member-growth.css';
import {ClassBadge,classAccent} from './ClassBadge';
type Meta={id:string;originalName:string;rowCount:number;createdAt:string;capturedAt:string|null;notes:string|null;uploader:string|null};
type Snapshot=Meta&{rows:MemberExportRow[]};
const root='/api/management/roster-snapshots';
const date=(s:string)=>new Date(s).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
const fmt=(n:number|null|undefined)=>n==null?'—':n.toLocaleString('en-US');
const signed=(n:number|null)=>n===null?'—':(n>0?'+':'')+fmt(n);
export function MemberGrowthView({onExpired}:{onExpired:()=>void}){
  const [importOpen,setImportOpen]=useState(false);
  const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState<MemberExportRow[]>([]);
  const [captured,setCaptured]=useState(''),[notes,setNotes]=useState(''),[reviewed,setReviewed]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [history,setHistory]=useState<Meta[]>([]),[offset,setOffset]=useState(0),[more,setMore]=useState(false),[version,setVersion]=useState(0);
  const [current,setCurrent]=useState<Snapshot|null>(null),[baseline,setBaseline]=useState<Snapshot|null>(null);
  const [query,setQuery]=useState(''),[job,setJob]=useState(''),[sort,setSort]=useState('gear'),[page,setPage]=useState(0);
  const [status,setStatus]=useState('all');
  const [newMarks,setNewMarks]=useState<{snapshotId:string|null;names:string[]}>({snapshotId:null,names:[]});
  const markNew=useCallback((snapshotId:string|null,names:string[])=>setNewMarks({snapshotId,names}),[]);
  const [reviewState,setReviewState]=useState<{key:string;version:number;resolutions:Resolution[];ready:boolean}>({key:'',version:0,resolutions:[],ready:false});
  const [reviewReload,setReviewReload]=useState(0),[reviewError,setReviewError]=useState('');
  const pairKey=current&&baseline&&current.id!==baseline.id?current.id+'/comparisons/'+baseline.id:'';
  const chronological=!!current&&!!baseline&&new Date(baseline.capturedAt??baseline.createdAt)<new Date(current.capturedAt??current.createdAt);
  const reviewReady=reviewState.key===pairKey&&reviewState.ready&&!!pairKey;
  useEffect(()=>{
    let cancelled=false;setReviewError('');setStatus('all');setPage(0);
    setReviewState({key:pairKey,version:0,resolutions:[],ready:false});
    if(!pairKey)return;
    void call<{review:{version:number;resolutions:Resolution[]}}>('/'+pairKey).then(({review})=>{if(!cancelled)setReviewState({key:pairKey,...review,ready:true});})
      .catch(e=>{if(!cancelled)setReviewError(e instanceof Error?e.message:'Unable to load membership decisions');});
    return ()=>{cancelled=true;};
  },[pairKey,reviewReload,onExpired]);
  async function resolve(change:ResolutionChange){
    if(!reviewReady||!chronological||busy)return;
    setBusy(true);setReviewError('');
    try{
      const {review}=await call<{review:{version:number;resolutions:Resolution[]}}>('/'+pairKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...change,version:reviewState.version})});
      setReviewState({key:pairKey,...review,ready:true});setPage(0);
    }catch(e){setReviewError(e instanceof Error?e.message:'Unable to save decision');}
    finally{setBusy(false);}
  }
  const seq=useRef(0),autoOpened=useRef(false);
  async function call<T>(path:string,init:RequestInit={}):Promise<T>{
    const response=await fetch(root+path,{credentials:'same-origin',cache:'no-store',...init});
    if(response.status===401)onExpired();
    if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(body.error||'Request failed');}
    return response.json() as Promise<T>;
  }
  useEffect(()=>{
    let cancelled=false;
    void call<{snapshots:Meta[];hasMore:boolean}>('?offset='+offset).then(data=>{if(!cancelled){setHistory(data.snapshots);setMore(data.hasMore);}})
      .catch(e=>{if(!cancelled)setError(e instanceof Error?e.message:'Unable to load snapshots');});
    return ()=>{cancelled=true;};
  },[offset,version,onExpired]);
  async function load(f:File){
    if(file&&!window.confirm('Replace this unsaved snapshot preview?'))return;
    const token=++seq.current;setBusy(true);setError('');setMessage('');setFile(null);setPreview([]);setReviewed(false);setCaptured('');setNotes('');
    try{const rows=await readMemberWorkbook(f);if(token===seq.current){setPreview(rows);setFile(f);}}
    catch(e){if(token===seq.current)setError(e instanceof Error?e.message:'Invalid workbook');}
    finally{if(token===seq.current)setBusy(false);}
  }
  async function open(id:string,asBaseline=false){
    if(!asBaseline)autoOpened.current=true;
    setBusy(true);setError('');
    try{const {snapshot}=await call<{snapshot:Snapshot}>('/'+id);if(asBaseline)setBaseline(snapshot);else {setCurrent(snapshot);setBaseline(old=>old&&Date.parse(old.capturedAt??old.createdAt)<Date.parse(snapshot.capturedAt??snapshot.createdAt)?old:null);}setPage(0);setJob('');}
    catch(e){setError(e instanceof Error?e.message:'Unable to open snapshot');}
    finally{setBusy(false);}
  }
  async function save(){
    if(!file||!reviewed||busy)return;
    autoOpened.current=true;
    setBusy(true);setError('');setMessage('');
    try{
      const data=new FormData();data.append('workbook',file);data.append('reviewed','true');
      data.append('context',JSON.stringify({capturedAt:captured?new Date(captured+':00+08:00').toISOString():null,notes}));
      const {snapshot}=await call<{snapshot:Meta}>('',{method:'POST',body:data});
      setFile(null);setPreview([]);setReviewed(false);setCaptured('');setNotes('');setImportOpen(false);setBaseline(null);setOffset(0);setVersion(v=>v+1);
      setMessage('Snapshot saved. Review current membership below to confirm new names, name changes or departures.');
      const result=await call<{snapshot:Snapshot}>('/'+snapshot.id);setCurrent(result.snapshot);setPage(0);setJob('');
    }catch(e){setError(e instanceof Error?e.message:'Unable to save snapshot');}
    finally{setBusy(false);}
  }
  const suggested=current?history.filter(s=>s.id!==current.id&&Date.parse(s.capturedAt??s.createdAt)<Date.parse(current.capturedAt??current.createdAt)).sort((a,b)=>Date.parse(b.capturedAt??b.createdAt)-Date.parse(a.capturedAt??a.createdAt))[0]:undefined;
  const rows=current?.rows??[];
  const compared=useMemo(()=>compareMemberSnapshots(current?.rows??[],baseline?.rows??[],reviewReady?reviewState.resolutions:[]),[current,baseline,reviewReady,reviewState.resolutions]);
  const jobs=useMemo(()=>[...new Set(compared.map(r=>r.current?.job??r.previous?.job).filter((x):x is string=>!!x))].sort(),[compared]);
  const filtered=compared.filter(r=>(status==='all'||r.status===status)&&(!query.trim()||r.player.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))&&(!job||(r.current?.job??r.previous?.job)===job)).sort((a,b)=>{
    if(sort==='name')return a.player.localeCompare(b.player);
    const av=sort==='growth'?a.delta:knownGearScore(a.current),bv=sort==='growth'?b.delta:knownGearScore(b.current);
    return av===null?bv===null?a.player.localeCompare(b.player):1:bv===null?-1:bv-av||a.player.localeCompare(b.player);
  });
  const known=rows.filter(r=>knownGearScore(r)!==null),matched=compared.filter(r=>r.delta!==null);
  const currentPage=Math.min(page,Math.max(0,Math.ceil(filtered.length/25)-1));
  const average=known.length?known.reduce((s,r)=>s+BigInt(r.gearScore!),0n)/BigInt(known.length):null;
  return <div className="member-growth">
    <header className="roster-top"><div><span className="roster-eyebrow">GUILD COMMAND CENTER / GROWTH</span><h1>Guild Dossier</h1><p>Review guild strength and compare member Gear Rating over time.</p></div></header>
    {error&&<p className="roster-error" role="alert">{error}</p>}{message&&<p className="roster-success" role="status">{message}</p>}
    <DossierOverview onExpired={onExpired} version={version} onOpen={id=>{if(!busy)void open(id);}} onInitial={id=>{if(!busy&&!autoOpened.current)void open(id);}}/>
    <CurrentMemberReview onExpired={onExpired} refreshToken={version} onNewNames={markNew} onApplied={()=>{setVersion(v=>v+1);setReviewReload(v=>v+1);}}/>
    {current&&<section className="roster-card">
      <h2>Member growth comparison</h2><p>Selected roster: {date(current.capturedAt??current.createdAt)} (Manila)</p>
      <details><summary>Selected snapshot details</summary><p>{current.originalName} · uploaded {date(current.createdAt)}{current.capturedAt?' · captured '+date(current.capturedAt):''}</p>{current.notes&&<p>{current.notes}</p>}<a href={root+'/'+current.id+'/file'}>Download original file</a></details>
      {baseline?<div className="roster-row-actions"><span>Baseline: {baseline.originalName} · {date(baseline.capturedAt??baseline.createdAt)}</span><button onClick={()=>{setBaseline(null);setPage(0);setJob('');}}>Clear baseline</button></div>:<div><p className="roster-note">Choose an earlier roster to calculate growth.</p>{suggested&&<button type="button" disabled={busy} onClick={()=>void open(suggested.id,true)}>Compare with {date(suggested.capturedAt??suggested.createdAt)} (latest earlier on loaded page)</button>}</div>}
      {baseline&&(new Date(baseline.capturedAt??baseline.createdAt)>=new Date(current.capturedAt??current.createdAt))&&<p className="roster-note">The baseline is not earlier than the selected snapshot. Deltas are selected minus baseline, not necessarily forward growth.</p>}
      <div className="roster-kpis"><div><small>Recorded members</small><strong>{rows.length}</strong></div><div><small>Average Gear Score (rounded down)</small><strong>{average===null?'—':average.toLocaleString('en-US')}</strong><span>{known.length}/{rows.length} known</span></div><div><small>Comparable players</small><strong>{baseline?matched.length:'—'}</strong><span>{baseline?matched.filter(r=>r.delta!>0).length+' increased · '+matched.filter(r=>r.delta!<0).length+' decreased':'Choose baseline'}</span></div></div>
      <div className="member-growth-controls"><label className="roster-field">Search player<input value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label><label className="roster-field">Class<select value={job} onChange={e=>{setJob(e.target.value);setPage(0);}}><option value="">All classes</option>{jobs.map(j=><option key={j}>{j}</option>)}</select></label><label className="roster-field">Sort<select value={sort} onChange={e=>{setSort(e.target.value);setPage(0);}}><option value="gear">Highest Gear Score</option><option value="growth">Largest GR change</option><option value="name">Player name</option></select></label></div>
      {baseline&&<><div className="member-growth-controls"><label className="roster-field">Membership filter<select value={status} disabled={!reviewReady&&!!pairKey} onChange={e=>{setStatus(e.target.value);setPage(0);}}><option value="all">All players</option>{[['continuing','Continuing'],['new','New members'],['left','Left guild'],['renamed','Name changed'],['unreviewed','Needs review']].map(([v,label])=><option value={v} key={v}>{label} ({compared.filter(r=>r.status===v).length})</option>)}</select></label></div>
      {pairKey&&<button type="button" disabled={busy} onClick={()=>setReviewReload(v=>v+1)}>Refresh membership decisions</button>}
      {reviewError&&<p role="alert" className="roster-error">{reviewError}</p>}
      {pairKey&&!reviewReady&&<p className="roster-note">Membership decisions unavailable until loaded. Comparisons below use exact names only.</p>}
      {reviewReady&&chronological&&<MemberChangeReview key={pairKey} current={rows} baseline={baseline.rows} resolutions={reviewState.resolutions} disabled={busy} onChange={change=>void resolve(change)}/>}</>}
      <p className="roster-note">Exact names and confirmed name changes only. Zero or missing Gear Score is unknown for growth; source values remain unchanged. Missing players are not treated as having left the guild until confirmed.</p>
      <div className="roster-table-wrap"><table><thead><tr><th>Player</th><th>Class</th><th>Level</th><th>Gear Score</th>{baseline&&<><th>Baseline GR</th><th>Change</th><th>Change %</th></>}<th>Weekly</th><th>Weekly Contribution</th><th>Total Contribution</th></tr></thead><tbody>{filtered.slice(currentPage*25,(currentPage+1)*25).map(r=><tr key={r.player}><td><strong>{r.player}</strong>{current.id===newMarks.snapshotId&&newMarks.names.includes(r.player)&&<small className="growth-positive">NEW MEMBER</small>}{baseline&&<small>{r.status==='renamed'?'Name changed from '+r.previous?.player:r.status==='new'?'New member':r.status==='left'?'Left guild':r.status==='continuing'?'Continuing':'Needs review'}</small>}{baseline&&!r.current&&<small>Not recorded in selected snapshot</small>}{baseline&&r.current&&!r.previous&&<small>Not recorded in baseline</small>}</td><td><span className="dossier-class-label" style={classAccent(r.current?.job??r.previous?.job)}><ClassBadge job={r.current?.job??r.previous?.job}/><span>{r.current?.job??r.previous?.job??'—'}</span></span></td><td>{fmt(r.current?.level)}</td><td>{fmt(knownGearScore(r.current))}</td>{baseline&&<><td>{fmt(knownGearScore(r.previous))}</td><td className={r.delta===null?'':r.delta>0?'growth-positive':r.delta<0?'growth-negative':''}>{signed(r.delta)}</td><td>{r.percent===null?'—':(r.percent>0?'+':'')+r.percent.toFixed(2)+'%'}</td></>}<td>{fmt(r.current?.weekly)}</td><td>{fmt(r.current?.weeklyContribution)}</td><td>{fmt(r.current?.totalContribution)}</td></tr>)}</tbody></table></div>
      <div className="roster-row-actions"><button disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous</button><span>{filtered.length?currentPage*25+1:0}–{Math.min(filtered.length,(currentPage+1)*25)} of {filtered.length}</span><button disabled={(currentPage+1)*25>=filtered.length} onClick={()=>setPage(currentPage+1)}>Next</button></div>
    </section>}
    <details className="roster-card officer-secondary"><summary>Saved roster snapshots</summary><p className="roster-note">Open a snapshot, then choose an earlier snapshot as the comparison baseline. Upload times are always recorded; capture times are optional.</p>
      <div className="roster-table-wrap"><table><thead><tr><th>Workbook</th><th>Uploaded (Manila)</th><th>Members</th><th>Actions</th></tr></thead><tbody>{history.map(s=><tr key={s.id}><td>{s.originalName}<small>{s.capturedAt?'Captured '+date(s.capturedAt):'Capture time not specified'}</small></td><td>{date(s.createdAt)}<small>{s.uploader??'Unknown officer'}</small></td><td>{s.rowCount}</td><td><div className="roster-row-actions"><button disabled={busy} onClick={()=>void open(s.id)}>{current?.id===s.id?'Selected':'Open'}</button><button disabled={busy} onClick={()=>void open(s.id,true)}>{baseline?.id===s.id?'Baseline selected':'Use as baseline'}</button></div></td></tr>)}</tbody></table></div>
      {!history.length&&<p>No saved snapshots on this page.</p>}
      <div className="roster-row-actions"><button disabled={busy||offset===0} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Previous</button><button disabled={busy||!more} onClick={()=>setOffset(v=>v+50)}>Next</button><button disabled={busy} onClick={()=>setVersion(v=>v+1)}>Refresh</button></div>
    </details>
    <section className="roster-card"><div className="roster-card-title"><div><h2>Record a roster snapshot</h2><p>Save the latest in-game roster to track guild growth.</p></div><button type="button" className="roster-primary" disabled={busy} aria-expanded={importOpen} onClick={()=>{if(importOpen&&file&&!window.confirm('Discard this unsaved snapshot preview?'))return;if(importOpen){setFile(null);setPreview([]);setReviewed(false);}setImportOpen(v=>!v);}}>{importOpen?'Close import':'+ Import roster snapshot'}</button></div>
      {importOpen&&<><details><summary>File format help</summary><p className="roster-note">CSV with native headers or XLSX with one Members worksheet, up to 2 MiB. Online Status is ignored. Verified weekly GR is unchanged.</p></details><p className="roster-note">After saving, review new names and missing members in Review current membership above.</p>
      <label className="roster-field">CSV or Excel file<input type="file" accept=".csv,.xlsx" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void load(f);}}/></label>
      {file&&<><p>{file.name} · {preview.length} recorded members</p><div className="member-growth-controls">
        <label className="roster-field">Captured date & time (Manila, optional)<input type="datetime-local" value={captured} disabled={busy} onChange={e=>{setCaptured(e.target.value);setReviewed(false);}}/></label>
        <label className="roster-field">Comments (optional)<textarea maxLength={2000} value={notes} disabled={busy} onChange={e=>setNotes(e.target.value)}/></label></div>
        <details><summary>Review extracted rows ({preview.length})</summary><div className="roster-table-wrap"><table><thead><tr><th>Player</th><th>Level</th><th>Class</th><th>Title</th><th>Gender</th><th>Position</th><th>Gear Score</th><th>Weekly</th><th>Weekly Contribution</th><th>Total Contribution</th></tr></thead><tbody>{preview.map(r=><tr key={r.player}><td>{r.player}</td><td>{fmt(r.level)}</td><td>{r.job??'—'}</td><td>{r.title??'—'}</td><td>{r.gender??'—'}</td><td>{r.position??'—'}</td><td>{fmt(r.gearScore)}</td><td>{fmt(r.weekly)}</td><td>{fmt(r.weeklyContribution)}</td><td>{fmt(r.totalContribution)}</td></tr>)}</tbody></table></div></details>
        <label className="roster-check"><input type="checkbox" checked={reviewed} disabled={busy} onChange={e=>setReviewed(e.target.checked)}/>I reviewed the workbook and confirm Gear Score is the rating to compare in this snapshot.</label>
        <div className="roster-row-actions"><button type="button" className="roster-primary" disabled={busy||!reviewed} onClick={()=>void save()}>Save reviewed snapshot</button><button type="button" disabled={busy} onClick={()=>{setFile(null);setPreview([]);setReviewed(false);}}>Discard preview</button></div></>}
      {busy&&<p role="status">Working…</p>}</>}
    </section>
  </div>;
}
