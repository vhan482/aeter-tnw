import type {Draft,Party,PlannerMember} from './strategic-roster';
export const standardRaids=['Alpha','Bravo','Charlie'] as const;
export const standardPartyCount=4,standardPartyCapacity=5,standardRaidCapacity=20;
/** Explicit template action: add missing parties only; never rename, resize or move existing parties. */
export function fillStandardRaid(draft:Draft,raid:string,id:()=>string):Draft{
 if(!standardRaids.some(r=>r===raid))return draft;
 const missing=Math.min(60-draft.parties.length,Math.max(0,standardPartyCount-draft.parties.filter(p=>p.field==='MAIN'&&p.raid===raid).length));
 if(missing<=0)return draft;
 const names=new Set(draft.parties.map(p=>p.name)),added:Party[]=[];
 let number=standardRaids.findIndex(r=>r===raid)*standardPartyCount+1;
 for(let i=0;i<missing;i++){
  while(names.has('Party '+number))number++;
  const name='Party '+number++;names.add(name);
  added.push({id:id(),name,field:'MAIN',raid,capacity:standardPartyCapacity,memberIds:[],leaderId:null});
 }
 return {...draft,parties:[...draft.parties,...added]};
}
export function standardMainDraft(draft:Draft,id:()=>string):Draft{
 return standardRaids.reduce((d,r)=>fillStandardRaid(d,r,id),draft);
}
export function formationCoverage(parties:Party[],people:ReadonlyMap<string,PlannerMember>){
 const members=parties.flatMap(p=>p.memberIds.map(id=>people.get(id)));
 const known=members.filter(m=>m?.gr!=null),total=known.reduce((n,m)=>n+(m?.gr??0),0);
 const roles=new Map<string,number>();for(const m of members){const role=m?.combatRole??'Unknown role';roles.set(role,(roles.get(role)??0)+1);}
 return {assigned:members.length,capacity:parties.reduce((n,p)=>n+p.capacity,0),known:known.length,total:known.length?total:null,average:known.length?total/known.length:null,roles:[...roles],incomplete:parties.filter(p=>p.memberIds.length<p.capacity).length};
}
