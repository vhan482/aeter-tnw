import type {StrategySummary} from './lib/tactical-strategies';
type Props={items:StrategySummary[];offset:number;hasMore:boolean;chosen:string;onChoose:(id:string)=>void;onList:(offset:number)=>void;onOpen:(id:string,version?:number)=>void;saved:{id:string;version:number;latestVersion:number}|null;name:string;context:string;onName:(v:string)=>void;onContext:(v:string)=>void;onSave:(copy:boolean)=>void;onNew:()=>void;dirty:boolean;busy:boolean;locked:boolean;canEdit:boolean;sourceCurrent:boolean;points:number;error:string;notice:string};
export function TacticalStrategyPanel(p:Props){
 const historical=!!p.saved&&p.saved.version<p.saved.latestVersion;
 const tooLarge=p.points>10000;
 const canSave=p.canEdit&&!p.locked&&!!p.name.trim()&&p.sourceCurrent&&!tooLarge;
 return <section className="tactical-strategy" aria-label="Saved tactical strategies">
 <div className="roster-card-title"><div><h2>Battle strategies</h2><p>{p.saved?'Revision '+p.saved.version+' of '+p.saved.latestVersion:'New local strategy'} · {p.dirty?'Unsaved changes':p.saved?'Saved':'Not saved'}</p></div>{p.canEdit&&<button type="button" disabled={p.locked} onClick={p.onNew}>New strategy</button>}</div>
 <div className="tactical-toolbar">
 <label>Saved strategy <select value={p.chosen} disabled={p.locked} onChange={e=>p.onChoose(e.target.value)}><option value="">Choose strategy</option>{p.items.map(s=><option key={s.id} value={s.id}>{s.name} · v{s.version}</option>)}</select></label>
 <button type="button" disabled={p.locked||!p.chosen} onClick={()=>p.onOpen(p.chosen)}>Open latest</button>
 <button type="button" disabled={p.locked||p.offset===0} onClick={()=>p.onList(Math.max(0,p.offset-25))}>Previous page</button><span>Page {p.offset/25+1}</span><button type="button" disabled={p.locked||!p.hasMore||p.offset+25>100000} onClick={()=>p.onList(p.offset+25)}>Next page</button>
 <button type="button" disabled={p.locked} onClick={()=>p.onList(p.offset)}>Refresh</button>
 </div>
 {p.saved&&<div className="tactical-toolbar" aria-label="Strategy revisions"><button type="button" disabled={p.locked||p.saved.version<=1} onClick={()=>p.onOpen(p.saved!.id,p.saved!.version-1)}>Older revision</button><button type="button" disabled={p.locked||!historical} onClick={()=>p.onOpen(p.saved!.id,p.saved!.version+1)}>Newer revision</button><button type="button" disabled={p.locked} onClick={()=>p.onOpen(p.saved!.id)}>Reload latest</button></div>}
 {historical&&<p role="status">Historical strategy revision. Open latest to update this strategy, or save a separate copy.</p>}
 {!p.sourceCurrent&&<p className="phase-error" role="status">The referenced formation is no longer current. Historical placements remain visible. Reload an active formation before saving; affected party placements will require review.</p>}
 {p.canEdit?<><div className="tactical-strategy-fields"><label className="tactical-file-label">Strategy name<input value={p.name} maxLength={80} disabled={p.locked} onChange={e=>p.onName(e.target.value)} placeholder="Guild League opening plan"/></label><label className="tactical-file-label">Battle context / notes<textarea value={p.context} maxLength={500} rows={2} disabled={p.locked} onChange={e=>p.onContext(e.target.value)} placeholder="Optional opponent, date or commander instructions"/></label></div>
 <div className="tactical-toolbar"><button type="button" disabled={!canSave||historical||(!p.dirty&&!!p.saved)} onClick={()=>p.onSave(false)}>{p.saved?'Save new revision':'Save strategy'}</button>{p.saved&&<button type="button" disabled={!canSave} onClick={()=>p.onSave(true)}>Save as copy</button>}</div>
 <p className="roster-note">Both boards and the exact formation reference are saved together. Local artwork, viewport and undo stacks are not stored. {p.points.toLocaleString()} / 10,000 freehand points.</p>
 {tooLarge&&<p className="phase-error" role="alert">Remove some freehand strokes before saving. The limit is 10,000 points across both boards.</p>}</>:<><p>{p.name||'No strategy opened'}</p>{p.context&&<p className="tactical-context">{p.context}</p>}<p className="roster-note">Read-only strategy access.</p></>}
 {p.busy&&<p role="status">Working with saved strategies…</p>}{p.error&&<p className="phase-error" role="alert">{p.error}</p>}{p.notice&&<p role="status">{p.notice}</p>}
 </section>;
}
