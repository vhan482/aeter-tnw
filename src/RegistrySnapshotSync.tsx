import {useEffect,useState} from 'react';
import {knownGearScore,type MemberExportRow} from './lib/member-export';
export type RegistryObservation={row:MemberExportRow;state:'matched'|'new'|'review';memberId:string|null;reason:string|null;combatRole?:string|null};
export type RegistrySyncPlan={snapshot:{id:string;originalName:string;capturedAt:string|null;createdAt:string;rowCount:number;uploader?:string|null}|null;entries:RegistryObservation[]};
const root='/api/management/roster-snapshots/registry-sync';
export function RegistrySnapshotSync({onExpired,onSynced,onPlan,refreshToken}:{onExpired:()=>void;onSynced:()=>Promise<void>;onPlan:(plan:RegistrySyncPlan|null)=>void;refreshToken:number}){
  const [plan,setPlan]=useState<RegistrySyncPlan|null>(null),[selected,setSelected]=useState<Set<string>>(new Set()),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState(''),[reload,setReload]=useState(0);
  async function request<T>(init:RequestInit={}):Promise<T>{
    const response=await fetch(root,{credentials:'same-origin',cache:'no-store',...init});
    if(response.status===401)onExpired();
    if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(body.error||'Registry sync unavailable');}
    return response.json() as Promise<T>;
  }
  useEffect(()=>{
    let cancelled=false;setLoading(true);setPlan(null);onPlan(null);setError('');setSelected(new Set());setConfirmed(false);
    void request<RegistrySyncPlan>().then(p=>{if(!cancelled){setPlan(p);onPlan(p);}}).catch(e=>{if(!cancelled)setError(e instanceof Error?e.message:'Unable to load latest snapshot');}).finally(()=>{if(!cancelled)setLoading(false);});
    return ()=>{cancelled=true;};
  },[refreshToken,reload,onExpired,onPlan]);
  const candidates=plan?.entries.filter(r=>r.state==='new')??[];
  const review=plan?.entries.filter(r=>r.state==='review'||r.reason)??[];
  function toggle(player:string,checked:boolean){setSelected(old=>{const next=new Set(old);if(checked)next.add(player);else next.delete(player);return next;});setConfirmed(false);}
  async function save(){
    if(!plan?.snapshot||!selected.size||!confirmed||busy)return;
    setBusy(true);setError('');setMessage('');
    try{
      const result=await request<{imported:number}>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({snapshotId:plan.snapshot.id,players:[...selected],reviewed:true})});
      setMessage(result.imported+' member profiles added from Guild Dossier. Existing profiles preserved.');
      setSelected(new Set());setConfirmed(false);setReload(v=>v+1);await onSynced();
    }catch(e){setError(e instanceof Error?e.message:'Unable to synchronize registry');}
    finally{setBusy(false);}
  }
  return <section className="roster-card registry-snapshot-sync">
    <div className="roster-card-title"><div><h2>Latest Guild Dossier</h2>{plan?.snapshot&&<p className="registry-source-filename">{new Date(plan.snapshot.capturedAt??plan.snapshot.createdAt).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'})} (Manila)</p>}</div><button disabled={busy||loading} onClick={()=>setReload(v=>v+1)}>Refresh</button></div>
    {loading&&<p role="status">Loading latest snapshot…</p>}
    {error&&<p role="alert" className="roster-error">{error}</p>}{message&&<p className="roster-success" role="status">{message}</p>}
    {plan&&!plan.snapshot&&<p>No saved snapshots. Upload a roster export in Guild Dossier first.</p>}
    {plan?.snapshot&&<>
      <div className="registry-sync-summary">
        <span><strong>{plan.entries.filter(r=>r.state==='matched').length}/{plan.entries.length}</strong> snapshot profiles matched</span>
        {candidates.length===0&&review.length===0?<span className="registry-sync-ok">No enrollment or identity review required</span>:<>
          {candidates.length>0&&<span className="registry-sync-attention">{candidates.length} awaiting enrollment</span>}
          {review.length>0&&<span className="registry-sync-attention">{review.length} need identity/status review</span>}
        </>}
      </div>
      <details className="registry-sync-policy"><summary>Source & synchronization details</summary><p>{plan.snapshot.originalName}</p><p className="roster-note">Latest capture date is used, falling back to upload time. Existing profiles, roles, member status and verified weekly GR are never overwritten. Missing names are not automatically marked left.</p></details>
      {candidates.length>0&&<details><summary>Review &amp; enroll unmatched players ({candidates.length})</summary>
        <p className="roster-note">Select only genuinely new registry identities. If a player renamed their character, edit their existing registry profile first and refresh rather than creating a duplicate.</p>
        <label className="roster-check"><input type="checkbox" disabled={busy} checked={selected.size===candidates.length} onChange={e=>{setSelected(new Set(e.target.checked?candidates.map(r=>r.row.player):[]));setConfirmed(false);}}/>Select all eligible names</label>
        <div className="roster-table-wrap"><table><thead><tr><th>Enroll</th><th>Character</th><th>Class</th><th>Guild position</th><th>Gear Score</th></tr></thead><tbody>{candidates.map(({row})=><tr key={row.player}><td><input aria-label={'Enroll '+row.player} type="checkbox" disabled={busy} checked={selected.has(row.player)} onChange={e=>toggle(row.player,e.target.checked)}/></td><td>{row.player}</td><td>{row.job??'—'}</td><td>{row.position??'—'}</td><td>{knownGearScore(row)?.toLocaleString()??'—'}</td></tr>)}</tbody></table></div>
        <label className="roster-check"><input type="checkbox" disabled={busy||!selected.size} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I reviewed the selected names as distinct guild members, not renamed existing profiles.</label>
        <button className="roster-primary" disabled={busy||!confirmed||!selected.size} onClick={()=>void save()}>Enroll {selected.size} selected members</button>
      </details>}
      {review.length>0&&<details><summary>Identity or status review ({review.length})</summary>{review.map(r=><p key={r.row.player}>{r.row.player} — {r.reason}</p>)}</details>}
    </>}
  </section>;
}
