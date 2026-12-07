import {useState} from 'react';
import type {MemberExportRow,Resolution,ResolutionChange} from './lib/member-export';
export function MemberChangeReview({current,baseline,resolutions,disabled,onChange}:{current:MemberExportRow[];baseline:MemberExportRow[];resolutions:Resolution[];disabled:boolean;onChange:(change:ResolutionChange)=>void}){
  const [oldName,setOldName]=useState(''),[newName,setNewName]=useState('');
  const now=new Set(current.map(r=>r.player)),before=new Set(baseline.map(r=>r.player));
  const old=baseline.filter(r=>!now.has(r.player)&&!resolutions.some(d=>d.previous===r.player));
  const added=current.filter(r=>!before.has(r.player)&&!resolutions.some(d=>d.current===r.player));
  return <section className="member-change-review">
    <h3>Review membership changes</h3><p className="roster-note">Only confirm changes you know are correct. Missing from an export does not prove someone left. Decisions apply to this snapshot pair and can be undone.</p>
    <div className="member-growth-controls">
      <label className="roster-field">Previous name<select disabled={disabled} value={oldName} onChange={e=>setOldName(e.target.value)}><option value="">Choose missing player</option>{old.map(r=><option key={r.player}>{r.player}</option>)}</select></label>
      <label className="roster-field">New name<select disabled={disabled} value={newName} onChange={e=>setNewName(e.target.value)}><option value="">Choose unmatched player</option>{added.map(r=><option key={r.player}>{r.player}</option>)}</select></label>
    </div>
    <div className="roster-row-actions"><button type="button" disabled={disabled||!old.some(r=>r.player===oldName)||!added.some(r=>r.player===newName)} onClick={()=>{onChange({kind:'rename',previous:oldName,current:newName});setOldName('');setNewName('');}}>Confirm name change</button></div>
    <details><summary>Unmatched new names ({added.length})</summary>{added.map(r=><div key={r.player} className="roster-row-actions"><span>{r.player}</span><button disabled={disabled} onClick={()=>onChange({kind:'new',previous:null,current:r.player})}>Confirm new member</button></div>)}{!added.length&&<p>None awaiting review.</p>}</details>
    <details><summary>Missing previous names ({old.length})</summary>{old.map(r=><div key={r.player} className="roster-row-actions"><span>{r.player}</span><button disabled={disabled} onClick={()=>onChange({kind:'left',previous:r.player,current:null})}>Confirm left guild</button></div>)}{!old.length&&<p>None awaiting review.</p>}</details>
    <details open={resolutions.length>0?true:undefined}><summary>Confirmed changes ({resolutions.length})</summary>{resolutions.map(r=><div className="roster-row-actions" key={JSON.stringify([r.previous,r.current])}><span>{r.kind==='rename'?r.previous+' → '+r.current+' · Name changed':r.kind==='new'?r.current+' · New member':r.previous+' · Left guild'}</span><button disabled={disabled} onClick={()=>onChange({kind:'clear',previous:r.previous,current:r.current})}>Undo</button></div>)}</details>
  </section>;
}
