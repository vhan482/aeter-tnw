import {isFormer} from './member-membership';
import {knownGearScore,type MemberExportRow} from './member-export';
export type RegistryProfile={id:string;characterName:string;jobClass:string|null;guildRole:string|null;combatRole:string|null;memberStatus:string};
export type RegistryFilters={search:string;job:string;role:string;position:string;status:string;score:string;sort:string;whale:string;snapshotOnly:boolean};
export const emptyRegistryFilters:RegistryFilters={search:'',job:'',role:'',position:'',status:'',score:'',sort:'name',whale:'',snapshotOnly:false};
export const unknownFilter='unknown:';
export const filterKey=(value:string|null|undefined)=>value?'value:'+value:unknownFilter;
export function registryFields(m:RegistryProfile,observations:ReadonlyMap<string,MemberExportRow>){
  const row=observations.get(m.id);
  return {job:row?.job??m.jobClass,position:row?.position??m.guildRole,role:m.combatRole,score:knownGearScore(row)};
}
export function registryOptions<T extends RegistryProfile>(members:T[],observations:ReadonlyMap<string,MemberExportRow>,field:'job'|'position'|'role'){
  return [...new Set(members.map(m=>filterKey(registryFields(m,observations)[field])))].sort((a,b)=>a===unknownFilter?b===unknownFilter?0:1:b===unknownFilter?-1:a.localeCompare(b));
}
export function filterRegistry<T extends RegistryProfile>(members:T[],observations:ReadonlyMap<string,MemberExportRow>,f:RegistryFilters,marked:ReadonlySet<string>=new Set()):T[]{
  const name=(a:T,b:T)=>a.characterName.localeCompare(b.characterName)||a.id.localeCompare(b.id);
  const q=f.search.trim().normalize('NFC').toLowerCase();
  return members.filter(m=>{
    const d=registryFields(m,observations);
    return (!f.whale||(f.whale==='marked'?marked.has(m.characterName.trim().normalize('NFC')):!marked.has(m.characterName.trim().normalize('NFC'))))&&(!q||m.characterName.normalize('NFC').toLowerCase().includes(q))&&(!f.job||filterKey(d.job)===f.job)&&(!f.role||filterKey(d.role)===f.role)&&(!f.position||filterKey(d.position)===f.position)&&(!f.status||(f.status==='current'?!isFormer(m.memberStatus):f.status==='former'?isFormer(m.memberStatus):m.memberStatus===f.status))&&(!f.snapshotOnly||observations.has(m.id))&&(!f.score||(f.score==='known'?d.score!==null:d.score===null));
  }).sort((a,b)=>{
    if(f.sort==='name')return name(a,b);
    if(f.sort==='name-desc')return -name(a,b);
    const x=registryFields(a,observations).score,y=registryFields(b,observations).score;
    if(x===null)return y===null?name(a,b):1;
    if(y===null)return -1;
    return (f.sort==='gr-asc'?x-y:y-x)||name(a,b);
  });
}

/** Active canonical members only, using exactly the class key used by the roster filter. */
export function registryClassComposition<T extends RegistryProfile>(members:T[],observations:ReadonlyMap<string,MemberExportRow>){
  const counts=new Map<string,number>();let active=0;
  for(const m of members){if(m.memberStatus!=='ACTIVE')continue;active++;const key=filterKey(registryFields(m,observations).job);counts.set(key,(counts.get(key)??0)+1);}
  const classes=[...counts].map(([key,count])=>({key,label:key===unknownFilter?'Unknown class':key.slice(6),count})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
  return {active,classes};
}
