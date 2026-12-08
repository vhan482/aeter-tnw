import {useState} from 'react';
export type BenchmarkPolicy={grRange:number;minPeers:number;supportClasses:string[];overrides:{memberId:string;role:'support'|'damage'}[]};
export type PolicyRecord={version:number;policy:BenchmarkPolicy};
export type Evaluation={status:string;peerCount:number;medianCP:string|null;efficiency:string|null};
export const evaluationLabels:Record<string,string>={support:'Support exempt',whale:'Whale excluded',unknown:'Missing GR/class',insufficient:'Insufficient peers','zero-median':'Zero peer median',exceptional:'Exceptional',standout:'Standout',above:'Above benchmark',expected:'Within expected range',review:'Review suggested'};
type Person={memberId:string;characterName:string;gearContext?:{job:string|null}|null};
export function MirrorBenchmarkSettings({record,rows,canEdit,onSave,disabled}:{record:PolicyRecord;rows:Person[];canEdit:boolean;onSave:(record:PolicyRecord)=>Promise<void>;disabled:boolean}){
 const [draft,setDraft]=useState(record.policy),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const [person,setPerson]=useState('');
 const jobs=[...new Set([...record.policy.supportClasses,...draft.supportClasses,...rows.flatMap(r=>r.gearContext?.job?[r.gearContext.job]:[])])].sort((a,b)=>a.localeCompare(b));
 const others=draft.overrides.filter(o=>!rows.some(r=>r.memberId===o.memberId));
 const dirty=JSON.stringify(draft)!==JSON.stringify(record.policy);
 const setOverride=(id:string,role:string)=>setDraft(old=>({...old,overrides:[...old.overrides.filter(o=>o.memberId!==id),...(role==='support'||role==='damage'?[{memberId:id,role} as const]:[])]}));
 return <details className="mirror-benchmark-settings"><summary>Benchmark settings · version {record.version} {dirty?'(unsaved)':''}</summary>
   <p className="roster-note">Shared current rules apply to all sessions, including historical views. They do not change recorded damage, GR or class. No class is designated automatically.</p>
   <fieldset disabled={!canEdit||saving||disabled}><legend>Comparable peers</legend>
   <label className="roster-field">GR range (± %)<select value={draft.grRange} onChange={e=>setDraft(v=>({...v,grRange:Number(e.target.value)}))}>{Array.from({length:36},(_,i)=>i+5).map(v=><option key={v}>{v}</option>)}</select></label>
   <label className="roster-field">Minimum other peers<select value={draft.minPeers} onChange={e=>setDraft(v=>({...v,minPeers:Number(e.target.value)}))}>{Array.from({length:8},(_,i)=>i+3).map(v=><option key={v}>{v}</option>)}</select></label>
   <h4>Support classes</h4><p className="roster-note">Designated classes are excluded from damage evaluation unless an individual override is set.</p>
   <div className="mirror-support-classes">{jobs.map(job=><label key={job} className="roster-check"><input type="checkbox" checked={draft.supportClasses.includes(job)} onChange={e=>setDraft(v=>({...v,supportClasses:e.target.checked?[...v.supportClasses,job]:v.supportClasses.filter(j=>j!==job)}))}/>{job}</label>)}</div>
   {!jobs.length&&<p className="roster-note">No recorded classes in this session.</p>}
   <h4>Individual member overrides</h4>
   <label className="roster-field">Member in selected session<select value={person} onChange={e=>setPerson(e.target.value)}><option value="">Choose member</option>{rows.map(r=><option key={r.memberId} value={r.memberId}>{r.characterName}</option>)}</select></label>
   {person&&<label className="roster-field">Override<select value={draft.overrides.find(o=>o.memberId===person)?.role??'inherit'} onChange={e=>setOverride(person,e.target.value)}><option value="inherit">Use class setting</option><option value="support">Support</option><option value="damage">Damage dealer</option></select></label>}
   {draft.overrides.filter(o=>rows.some(r=>r.memberId===o.memberId)).map(o=><div key={o.memberId} className="mirror-actions"><span>{rows.find(r=>r.memberId===o.memberId)?.characterName} · {o.role}</span><button type="button" onClick={()=>setOverride(o.memberId,'inherit')}>Clear</button></div>)}
   {others.length>0&&<p className="roster-note">{others.length} override(s) for members outside this session retained.</p>}
   {canEdit&&<div className="mirror-actions"><button type="button" disabled={!dirty} onClick={()=>{setDraft(record.policy);setError('');}}>Discard changes</button><button type="button" className="roster-primary" disabled={!dirty||draft.overrides.length>500||draft.supportClasses.length>100} onClick={async()=>{if(!window.confirm('Apply these shared benchmark rules to all Mirror World views?'))return;setSaving(true);setError('');try{await onSave({version:record.version,policy:draft});}catch(e){setError(e instanceof Error?e.message:'Unable to save settings');}finally{setSaving(false);}}}>{saving?'Saving…':'Save benchmark settings'}</button></div>}
   </fieldset>{!canEdit&&<p className="roster-note">Officer review access required to edit shared settings.</p>}{error&&<p role="alert" className="roster-error">{error}</p>}
 </details>;
}
