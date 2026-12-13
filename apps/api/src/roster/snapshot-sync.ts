import {formerMember} from './membership.js';
import type {MemberExportRow} from './workbook.js';
type Profile={id:string;characterName:string;memberStatus:string};
type Alias={memberId:string;alias:string};
export type SyncRow={row:MemberExportRow;state:'matched'|'new'|'review';memberId:string|null;reason:string|null};
const folded=(s:string)=>s.trim().normalize('NFC').toLowerCase();
export function planRegistrySync(rows:MemberExportRow[],profiles:Profile[],aliases:Alias[]):SyncRow[]{
  const names=new Map<string,Set<string>>(),aliasNames=new Map<string,Set<string>>(),counts=new Map<string,number>();
  const add=(m:Map<string,Set<string>>,name:string,id:string)=>{const k=folded(name),ids=m.get(k)??new Set<string>();ids.add(id);m.set(k,ids);};
  for(const p of profiles)add(names,p.characterName,p.id);
  for(const a of aliases)add(aliasNames,a.alias,a.memberId);
  for(const row of rows)counts.set(folded(row.player),(counts.get(folded(row.player))??0)+1);
  const byId=new Map(profiles.map(p=>[p.id,p]));
  return rows.map(row=>{
    const k=folded(row.player),current=names.get(k)??new Set<string>(),historic=aliasNames.get(k)??new Set<string>();
    const candidates=new Set([...current,...historic]);
    const review=(reason:string):SyncRow=>({row,state:'review',memberId:null,reason});
    if(row.player.startsWith('[Merged duplicate] '))return review('Reserved retired identity name');
    if(counts.get(k)!>1)return review('Multiple names collide under registry name matching');
    if(candidates.size>1)return review('Ambiguous registry name or alias');
    if(candidates.size===1){
      const id=[...candidates][0],p=byId.get(id);
      if(!p||p.characterName.trim().normalize('NFC')!==row.player)return review('Existing alias or case variant; reconcile the registry name manually');
      return {row,state:'matched',memberId:id,reason:formerMember(p.memberStatus)?(p.memberStatus==='LEFT'?'Previously marked left; verify membership status manually':'Previously removed; verify membership status manually'):null};
    }
    if((row.job?.length??0)>80||(row.position?.length??0)>80)return review('Class or guild position exceeds registry limits');
    return {row,state:'new',memberId:null,reason:null};
  });
}

/** Exclude every profile with a plausible current name or alias match, even if
 * the row itself requires review. Absence is only a review candidate. */
export function missingRegistryProfiles<T extends Profile>(rows:MemberExportRow[],profiles:T[],aliases:Alias[]):T[]{
 const observed=new Set(rows.map(r=>folded(r.player)));
 const aliasMatches=new Set(aliases.filter(a=>observed.has(folded(a.alias))).map(a=>a.memberId));
 return profiles.filter(p=>!formerMember(p.memberStatus)&&!observed.has(folded(p.characterName))&&!aliasMatches.has(p.id));
}
