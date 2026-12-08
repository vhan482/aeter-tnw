import {useEffect,useMemo,useState} from 'react';
import {ClassBadge,classAccent} from './ClassBadge';
import type {RegistrySyncPlan} from './RegistrySnapshotSync';
import {dossierOverview,roleLabels} from './lib/dossier-overview';
const root='/api/management/roster-snapshots/registry-sync';
const date=(value:string)=>new Date(value).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
const fmt=(value:number|bigint|null)=>value===null?'—':value.toLocaleString('en-US');
export function DossierOverview({onExpired,version,onOpen,onInitial}:{onExpired:()=>void;version:number;onOpen:(id:string)=>void;onInitial:(id:string)=>void}){
  const [plan,setPlan]=useState<RegistrySyncPlan|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[reload,setReload]=useState(0);
  useEffect(()=>{
    let cancelled=false;setPlan(null);setLoading(true);setError('');
    void (async()=>{
      try{
        const res=await fetch(root,{credentials:'same-origin',cache:'no-store'});
        if(res.status===401)onExpired();
        if(!res.ok)throw Error('Unable to load latest Dossier overview');
        const data=await res.json() as RegistrySyncPlan;
        if(!cancelled)setPlan(data);
      }catch(e){if(!cancelled)setError(e instanceof Error?e.message:'Overview unavailable');}
      finally{if(!cancelled)setLoading(false);}
    })();
    return ()=>{cancelled=true;};
  },[onExpired,version,reload]);
  useEffect(()=>{if(plan?.snapshot)onInitial(plan.snapshot.id);},[plan,onInitial]);
  const stats=useMemo(()=>dossierOverview(plan?.entries??[]),[plan]);
  return <section className="dossier-overview" aria-labelledby="dossier-overview-heading">
    <div className="dossier-overview-head"><div><h2 id="dossier-overview-heading">Guild overview</h2><p>Latest saved roster · {plan?.snapshot?date(plan.snapshot.capturedAt??plan.snapshot.createdAt)+' (Manila)':'no snapshot'}</p></div><button type="button" disabled={loading} onClick={()=>setReload(v=>v+1)}>Refresh overview</button></div>
    {loading?<p role="status">Loading latest guild overview…</p>:error?<p role="alert" className="roster-error">{error}</p>:!plan?.snapshot?<div className="roster-card"><p>No saved snapshots yet. Upload a roster export below to populate the overview.</p></div>:<>
      <div className="dossier-kpis">
        <div className="roster-card"><small>Recorded members</small><strong>{fmt(stats.count)}</strong><span>{fmt(stats.matched)} registered matches</span></div>
        <div className="roster-card"><small>Total GR</small><strong>{fmt(stats.total)}</strong><span>{stats.known}/{stats.count} known scores</span></div>
        <div className="roster-card"><small>Average GR</small><strong>{fmt(stats.average)}</strong><span>Known scores only · rounded down</span></div>
        <div className="roster-card"><small>Role assignments</small><strong>{stats.assigned}/{stats.count}</strong><span>{stats.roles.Unassigned} unassigned or unresolved</span></div>
      </div>
      <div className="dossier-panels">
        <details className="roster-card officer-secondary"><summary>Class distribution</summary><p className="roster-note">Share of all recorded members</p>
          <div className="dossier-bars">{stats.classes.map(({job,count})=><div className="dossier-bar-row" key={job===null?'unknown':JSON.stringify(job)}><span className="dossier-class-label" style={classAccent(job)}><ClassBadge job={job}/><span>{job??'Unknown class'}</span></span><div className="dossier-bar-track" aria-hidden="true" style={classAccent(job)}><div style={{width:(count/stats.count*100)+'%',background:"var(--class-accent)"}}/></div><strong>{count}</strong></div>)}</div>
        </details>
        <section className="roster-card"><h3>Top 10 by GR</h3><p className="roster-note">Positive recorded Gear Score · all members</p>
          {stats.top.length?<div className="roster-table-wrap dossier-ranking"><table><thead><tr><th>#</th><th>Player / class</th><th>GR</th></tr></thead><tbody>{stats.top.map((r,i)=><tr key={r.player}><td>{i+1}</td><td><strong>{r.player}</strong><small><span className="dossier-class-label" style={classAccent(r.job)}><ClassBadge job={r.job}/><span>{r.job??'Unknown class'}</span></span></small></td><td>{fmt(r.score)}</td></tr>)}</tbody></table></div>:<p>No known positive Gear Scores.</p>}
        </section>
        <section className="roster-card"><h3>Role mix</h3><p className="roster-note">Assigned in Member Registry, never inferred from class.</p>
          <div className="dossier-bars">{roleLabels.map(role=><div className="dossier-bar-row" key={role}><span>{role}</span><div className="dossier-bar-track" aria-hidden="true"><div className={role==='Unassigned'?'dossier-unknown':''} style={{width:(stats.roles[role]/stats.count*100)+'%'}}/></div><strong>{stats.roles[role]}</strong></div>)}</div>
          <h3>Registry coverage</h3><p className="roster-note">{stats.matched} matched · {stats.awaiting} eligible for enrollment · {stats.review} need identity/status review (may include matched profiles).</p>
        </section>
        <details className="roster-card officer-secondary"><summary>Snapshot source details</summary><dl className="dossier-source"><dt>Source file</dt><dd>{plan.snapshot.originalName}</dd><dt>Capture time (Manila)</dt><dd>{plan.snapshot.capturedAt?date(plan.snapshot.capturedAt):'Not provided'}</dd><dt>Uploaded (Manila)</dt><dd>{date(plan.snapshot.createdAt)}</dd><dt>Uploaded by</dt><dd>{plan.snapshot.uploader??'Unknown officer'}</dd><dt>Gear Score coverage</dt><dd>{stats.known}/{stats.count} known · {stats.count-stats.known} missing or zero</dd></dl>
          <button type="button" onClick={()=>onOpen(plan.snapshot!.id)}>Open latest snapshot</button>
        </details>
      </div>
    </>}
  </section>;
}
