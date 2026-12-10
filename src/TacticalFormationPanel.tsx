import type {DragEvent} from 'react';
import {ClassBadge} from './ClassBadge';
import {fieldParties,tokens,overlappingParties,type Formation,type FormationSummary,type TacticalMember} from './lib/tactical-parties';
import {gridCell,type Battlefield} from './lib/tactical-viewport';
import type {Annotation} from './lib/tactical-drawing';
type Props={plans:FormationSummary[];truncated:boolean;plan:Formation|null;requested:string;onRequest:(id:string)=>void;onLoad:()=>void;onRefresh:()=>void;busy:boolean;error:string;field:Battlefield;items:Annotation[];members:ReadonlyArray<TacticalMember>;armed:string;selected:string|null;canEdit:boolean;locked:boolean;sourceLocked:boolean;onArm:(id:string)=>void;onDrag:(e:DragEvent<HTMLButtonElement>,id:string)=>void;onDragEnd:()=>void;onCenter:(id:string)=>void;onSelect:(id:string)=>void};
export function TacticalFormationPanel(p:Props){
 const parties=fieldParties(p.plan,p.field),placed=tokens(p.items),byId=new Map(placed.map(t=>[t.partyId,t])),people=new Map(p.members.map(m=>[m.id,m]));
 const selected=parties.find(t=>t.id===p.selected)||parties.find(t=>t.id===p.armed),overlap=overlappingParties(p.items);
 const listed=p.plans.find(t=>t.id===p.plan?.id),changed=!!p.plan&&!!listed&&listed.version!==p.plan.version;
 const stale=parties.flatMap(t=>t.memberIds).filter(id=>{const m=people.get(id);return !m||!['ACTIVE','INACTIVE','ON_LEAVE'].includes(m.memberStatus);}).length;
 return <section className="tactical-formation" aria-label="Formation deployment">
 <h3>Saved formation</h3><label className="tactical-file-label">Select formation<select value={p.requested} disabled={p.busy||p.locked||p.sourceLocked} onChange={e=>p.onRequest(e.target.value)}><option value="">Choose a saved formation</option>{p.plans.map(plan=><option key={plan.id} value={plan.id}>{plan.name} · {plan.eventOn} · v{plan.version}</option>)}{p.plan&&!p.plans.some(plan=>plan.id===p.plan?.id)&&<option value={p.plan.id}>{p.plan.name} · loaded version</option>}</select></label>
 <div className="tactical-toolbar"><button type="button" disabled={!p.requested||p.busy||p.locked||p.sourceLocked} onClick={p.onLoad}>{p.requested===p.plan?.id?'Check / reload version':'Load formation'}</button><button type="button" disabled={p.busy||p.locked} onClick={p.onRefresh}>Refresh list</button></div>
 {p.busy&&<p role="status">Loading saved formation…</p>}{p.error&&<p className="phase-error" role="alert">{p.error}</p>}{p.truncated&&<p>Showing the latest 100 active formations. Older formations may not be listed.</p>}
 {!p.plan&&<p>Select a saved roster to explore its parties. No formation is changed by this board.</p>}
 {p.plan&&<><p><strong>{p.plan.name}</strong> · {p.plan.eventOn} · version {p.plan.version}</p><p>{placed.length}/{parties.length} parties placed · {parties.reduce((n,t)=>n+t.memberIds.length,0)} assigned members in this field.</p>
 <p>Loaded version is a snapshot. Check / reload before using a changed formation.</p>{changed&&<p className="phase-error" role="status">A different formation version is listed. Review and reload before relying on this board.</p>}
 {stale>0&&<p className="phase-error" role="status">{stale} assigned members are missing or no longer current in the loaded member directory. Review the roster before relying on this plan.</p>}
 {overlap>0&&<p role="status">{overlap} overlapping token pair(s). Stacking is allowed; check visibility.</p>}
 {!parties.length&&<p>No {p.field==='MAIN'?'Main':'Sub'} parties in this formation.</p>}
 {p.canEdit&&<p>Choose a party then click the board, drag from the list, or place at the current view center. Select a placed token to move it.</p>}
 <div className="tactical-party-list">{parties.map(t=>{const token=byId.get(t.id);return <div className="tactical-party-row" key={t.id}><button type="button" draggable={p.canEdit&&!p.busy&&!p.locked} disabled={p.locked||p.busy} aria-pressed={p.armed===t.id||p.selected===t.id} onDragStart={e=>p.onDrag(e,t.id)} onDragEnd={p.onDragEnd} onClick={()=>token?p.onSelect(token.id):p.onArm(t.id)}><strong>{t.raid?t.raid+' / ':''}{t.name}</strong><small>{t.memberIds.length}/{t.capacity} assigned · {token?gridCell(token.at):'Not placed'}</small></button>{p.canEdit&&<button type="button" disabled={p.locked||p.busy} onClick={()=>p.onCenter(t.id)} aria-label={'Place '+t.name+' at view center'}>Center</button>}</div>;})}</div>
 {selected&&<div className="tactical-party-details"><h3>{selected.name}</h3><p>{selected.raid??'No raid label'} · {selected.memberIds.length}/{selected.capacity} assigned</p>{!selected.memberIds.length&&<p>Empty party.</p>}{selected.memberIds.map(id=>{const m=people.get(id);return <div className="tactical-party-member" key={id}><ClassBadge job={m?.jobClass}/><div><strong>{m?.characterName??'Unknown member'}</strong><small>{m?.jobClass??'Class unknown'} · {m?.combatRole??'Role unknown'}{id===selected.leaderId?' · Leader':''}</small><small>{m?.memberStatus??'Membership unknown'}</small></div></div>;})}<p>Class and role are from the loaded Member Registry, not frozen battle stats.</p></div>}
 </>}
 </section>;
}
