import {useEffect,useState} from 'react';
import {knownGearScore,type MemberExportRow} from './lib/member-export';

type Profile={id:string;characterName:string;jobClass:string|null;memberStatus:string;version:number};
type Plan={snapshot:{id:string;originalName:string;capturedAt:string|null;createdAt:string}|null;canReview:boolean;complete:boolean;unmatched:MemberExportRow[];missing:Profile[];archive:Profile[];review:{player:string;reason:string|null}[];newNames:string[]};
type Action={kind:'new';player:string}|{kind:'rename';player:string;memberId:string;version:number}|{kind:'left';memberId:string;version:number;effectiveOn:string};
const root='/api/management/roster-snapshots/registry-reconcile';
const today=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const format=(n:number|null)=>n===null?'—':n.toLocaleString('en-PH');
export function CurrentMemberReview({onExpired,onApplied,refreshToken=0,onNewNames}:{onExpired:()=>void;onApplied:()=>void;refreshToken?:number;onNewNames?:(snapshotId:string|null,names:string[])=>void}){
 const [plan,setPlan]=useState<Plan|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[reload,setReload]=useState(0);
 const [choices,setChoices]=useState<Record<string,string>>({}),[departure,setDeparture]=useState(today);
 async function request<T>(init:RequestInit={}):Promise<T>{
   const response=await fetch(root,{credentials:'same-origin',cache:'no-store',...init});
   if(response.status===401)onExpired();
   if(!response.ok){const b=await response.json().catch(()=>({}));throw Error(b.error||'Unable to review current membership');}
   return response.json() as Promise<T>;
 }
 useEffect(()=>{
   let live=true;setLoading(true);setError('');setPlan(null);setChoices({});
   void request<Plan>().then(p=>{if(live){setPlan(p);onNewNames?.(p.snapshot?.id??null,p.newNames);}}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Review unavailable');}).finally(()=>{if(live)setLoading(false);});
   return()=>{live=false;};
 },[refreshToken,reload,onExpired,onNewNames]);
 async function apply(action:Action,description:string){
   if(!plan?.snapshot||busy||!plan.canReview||!window.confirm(description))return;
   setBusy(true);setError('');setNotice('');
   try{
     const result=await request<{applied:boolean;comparisonSaved:boolean}>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({snapshotId:plan.snapshot.id,confirmed:true,action})});
     setNotice('Member change saved. '+(result.comparisonSaved?'Previous snapshot comparison updated. ':'No matching previous snapshot comparison was changed. ')+'Existing formations retained.');
     setReload(v=>v+1);onApplied();
   }catch(e){setError(e instanceof Error?e.message:'Unable to apply member change');}
   finally{setBusy(false);}
 }
 const disabled=busy||loading||!plan?.canReview||!plan.complete;
 return <section className="roster-card">
  <div className="roster-card-title"><div><h2>Review current membership</h2><p>Resolve new names, name changes and departures in the latest Guild Dossier.</p></div><button disabled={busy||loading} onClick={()=>setReload(v=>v+1)}>Refresh review</button></div>
  {loading&&<p role="status">Checking latest membership…</p>}
  {error&&<p role="alert" className="roster-error">{error}</p>}{notice&&<p role="status" className="roster-success">{notice}</p>}
  {plan&&!plan.snapshot&&<p>No saved roster snapshot.</p>}
  {plan&&!plan.complete&&<p role="alert">Registry exceeds safe review limits. No changes can be applied.</p>}
  {plan?.snapshot&&plan.complete&&<>
   <p className="roster-note">{plan.snapshot.originalName} · Latest effective snapshot only. Missing names do not prove departure. Each confirmation is saved immediately; historical comparisons cannot undo live registry changes.</p>
   {!plan.canReview&&<p>Only Guild Leaders and Officers can confirm membership changes.</p>}
   <p><strong>{plan.unmatched.length} unmatched · {plan.missing.length} missing · {plan.review.length} need manual review</strong></p>
   {plan.unmatched.length>0&&<div className="roster-table-wrap"><table><thead><tr><th>Unrecognized name</th><th>Class</th><th>GR</th><th>Action</th></tr></thead><tbody>
    {plan.unmatched.map(row=>{const previous=plan.missing.find(p=>p.id===choices[row.player]);return <tr key={row.player}><td><strong>{row.player}</strong></td><td>{row.job??'—'}</td><td>{format(knownGearScore(row))}</td><td><div className="roster-row-actions"><label className="roster-field">Changed from<select value={choices[row.player]??''} disabled={disabled} onChange={e=>setChoices(p=>({...p,[row.player]:e.target.value}))}><option value="">Choose previous IGN</option>{plan.missing.map(p=><option key={p.id} value={p.id}>{p.characterName} · {p.jobClass??'Unknown class'}</option>)}</select></label><button disabled={disabled||!previous} onClick={()=>{if(previous)void apply({kind:'rename',player:row.player,memberId:previous.id,version:previous.version},'Confirm name change '+previous.characterName+' → '+row.player+'? The existing member ID and assignments are retained.');}}>Changed name</button><button disabled={disabled} onClick={()=>void apply({kind:'new',player:row.player},'Confirm '+row.player+' is a genuinely new member, not a renamed existing member?')}>New member</button></div></td></tr>;})}
   </tbody></table></div>}
   {plan.missing.length>0&&<><h3>Missing members</h3><p className="roster-note">If someone changed names, use Changed name above. Only mark Left guild when confirmed.</p><label className="roster-field">Confirmed departure date (Manila)<input type="date" max={today()} value={departure} disabled={disabled} onChange={e=>setDeparture(e.target.value)}/></label><div className="roster-table-wrap"><table><thead><tr><th>Previous IGN</th><th>Class</th><th>Action</th></tr></thead><tbody>{plan.missing.map(p=><tr key={p.id}><td>{p.characterName}</td><td>{p.jobClass??'—'}</td><td><button disabled={disabled||!departure||departure>today()} onClick={()=>void apply({kind:'left',memberId:p.id,version:p.version,effectiveOn:departure},'Confirm '+p.characterName+' left the guild on '+departure+'? Their record is archived, not deleted; existing assignments will be flagged.')}>Left guild</button></td></tr>)}</tbody></table></div></>}
   {plan.review.length>0&&<details><summary>Other identity / status exceptions ({plan.review.length})</summary><p>Resolve ambiguous names, aliases or returning members in Member Registry before enrolling or archiving them.</p>{plan.review.map(r=><p key={r.player}>{r.player} — {r.reason}</p>)}</details>}
   {plan.newNames.length>0&&<details open><summary>New members in latest snapshot ({plan.newNames.length})</summary>{plan.newNames.map(name=><p key={name}><strong>{name}</strong> · NEW</p>)}</details>}
  </>}
  {plan?.complete&&<details><summary>Archived members ({plan.archive.length})</summary><p className="roster-note">Former members are excluded from active registry and available planner selection; historical records remain intact. Restore through Member Registry.</p>{plan.archive.length?<div className="roster-table-wrap"><table><thead><tr><th>Player</th><th>Class</th><th>Status</th></tr></thead><tbody>{plan.archive.map(p=><tr key={p.id}><td>{p.characterName}</td><td>{p.jobClass??'—'}</td><td>{p.characterName.startsWith('[Merged duplicate] ')?'Merged duplicate':p.memberStatus==='LEFT'?'Left guild':'Removed'}</td></tr>)}</tbody></table></div>:<p>No archived members.</p>}</details>}
 </section>;
}
