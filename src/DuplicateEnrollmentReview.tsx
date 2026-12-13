import {useState} from 'react';
type Member={id:string;characterName:string;jobClass:string|null;version:number};
type Preview={original:{id:string;name:string};duplicate:{id:string;name:string};counts:{label:string;count:number}[];blockers:string[];gearScore:number|null;comparisonWillUpdate:boolean};
const endpoint='/api/management/roster-snapshots/registry-merge';
export function DuplicateEnrollmentReview({original,candidates,snapshotId,onExpired,onApplied,onClose}:{original:Member;candidates:Member[];snapshotId:string;onExpired:()=>void;onApplied:()=>Promise<void>;onClose:()=>void}){
 const [selected,setSelected]=useState(''),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[preview,setPreview]=useState<Preview|null>(null),[error,setError]=useState('');
 const duplicate=candidates.find(m=>m.id===selected);
 async function request(apply:boolean){
  if(!duplicate||busy)return;
  if(apply&&(!preview||preview.blockers.length||!window.confirm('Confirm these are the SAME player? Keep '+original.characterName+'’s member ID and history, adopt '+duplicate.characterName+' as the current IGN, and retire the duplicate enrollment.')))return;
  setBusy(true);setError('');
  try{
   const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({snapshotId,originalId:original.id,duplicateId:duplicate.id,originalVersion:original.version,duplicateVersion:duplicate.version,apply,...(apply?{confirmed:true}:{})})});
   if(response.status===401)onExpired();
   const data=await response.json();if(!response.ok)throw Error(data.error||'Duplicate review failed');
   setPreview(data.preview);
   if(apply){await onApplied();onClose();}
  }catch(e){setError(e instanceof Error?e.message:'Duplicate review failed');}
  finally{setBusy(false);}
 }
 return <div className="roster-card">
  <h3>Correct duplicate enrollment — {original.characterName}</h3>
  <p className="roster-note">Keep this original member ID and history. Select the already-enrolled new IGN. Only unused snapshot enrollments can be retired here; existing duplicate performance or formations require separate reconciliation.</p>
  <label className="roster-field">Search current IGN<input value={query} disabled={busy} onChange={e=>setQuery(e.target.value)} placeholder="Search current members"/></label>
  <label className="roster-field">Changed name to<select value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);setPreview(null);setError('');}}><option value="">Choose the duplicate current IGN</option>{candidates.filter(m=>m.id===selected||m.characterName.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(m=><option key={m.id} value={m.id}>{m.characterName} · {m.jobClass??'Unknown class'}</option>)}</select></label>
  <div className="roster-row-actions"><button type="button" disabled={busy||!duplicate} onClick={()=>void request(false)}>Preview merge</button><button type="button" disabled={busy} onClick={onClose}>Cancel</button></div>
  {error&&<p role="alert" className="roster-error">{error}</p>}
  {preview&&<><p><strong>{preview.original.name} → {preview.duplicate.name}</strong> · Latest GR {preview.gearScore?.toLocaleString('en-PH')??'—'}</p>
   <p>Original identity and all its assignments retained. Duplicate record and enrollment audit retained in the archive.</p>
   {preview.blockers.length?<><p role="alert" className="roster-error">Manual reconciliation required; no records changed.</p><ul>{preview.blockers.map(b=><li key={b}>{b}</li>)}</ul></>:<p className="roster-success">No dependent duplicate records or conflicting profile edits found.</p>}
   <p className="roster-note">{preview.comparisonWillUpdate?'The preceding snapshot comparison will also be corrected.':'No preceding comparison needs or supports an automatic change.'}</p>
   <button type="button" className="roster-primary" disabled={busy||!!preview.blockers.length} onClick={()=>void request(true)}>Confirm merge</button>
  </>}
 </div>;
}
