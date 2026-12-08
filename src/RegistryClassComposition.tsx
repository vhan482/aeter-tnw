import {useMemo} from 'react';
import {ClassBadge,classAccent} from './ClassBadge';
import {registryClassComposition,unknownFilter,type RegistryProfile} from './lib/registry-filters';
import type {MemberExportRow} from './lib/member-export';
type Props={members:RegistryProfile[];observations:ReadonlyMap<string,MemberExportRow>;total:number;loading:boolean;snapshotAvailable:boolean;selectedClass:string|null;onClass:(key:string)=>void};
export function RegistryClassComposition({members,observations,total,loading,snapshotAvailable,selectedClass,onClass}:Props){
 const composition=useMemo(()=>registryClassComposition(members,observations),[members,observations]);
 const max=Math.max(1,...composition.classes.map(c=>c.count));
 return <section className="roster-card registry-composition" aria-label="Active guild class composition">
   <div className="roster-card-title"><div><h2>Guild class composition</h2><p>{loading?'Loading roster…':composition.active+' active members · '+composition.classes.length+' class groups'}{!loading&&total>members.length?' · Partial roster':''}</p></div><button type="button" aria-pressed={selectedClass===''} disabled={loading||!composition.active} onClick={()=>onClass('')}>All active members</button></div>
   {!loading&&composition.classes.length>0&&<div className="registry-class-grid">{composition.classes.map(c=><button type="button" key={c.key} className="registry-class-tile" style={classAccent(c.key===unknownFilter?null:c.label)} aria-pressed={selectedClass===c.key} onClick={()=>onClass(selectedClass===c.key?'':c.key)} aria-label={c.label+': '+c.count+' active members, filter roster'}>
     <span className="registry-composition-job"><ClassBadge job={c.key===unknownFilter?null:c.label}/><span>{c.label}</span></span><strong>{c.count}</strong><small>{(c.count/composition.active*100).toFixed(1)}%</small>
     <span className="registry-class-track" aria-hidden="true"><i style={{width:(c.count/max*100)+'%'}}/></span>
   </button>)}</div>}
   {!loading&&!composition.active&&<p className="roster-note">No active members loaded.</p>}
   <p className="registry-composition-note">{snapshotAvailable?'Latest matched Dossier class, falling back to registry class.':'Registry class only; no matched Dossier source currently loaded.'} Inactive, on-leave and left profiles are excluded. Select a class to replace roster filters with that active class.</p>
 </section>;
}
