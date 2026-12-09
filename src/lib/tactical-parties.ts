import type {Draft,Party} from './strategic-roster';
import type {Battlefield,Point} from './tactical-viewport';
import {commit,emptyHistory,MAX_ANNOTATIONS,type Annotation,type History,type Ink} from './tactical-drawing';
export type Formation=Draft&{id:string;version:number;updatedAt:string};
export type FormationSummary=Omit<Formation,'parties'>;
export type PartyToken=Extract<Annotation,{kind:'party'}>;
export type TacticalMember={id:string;characterName:string;jobClass:string|null;combatRole:string|null;memberStatus:string};
export function fieldParties(plan:Formation|null,field:Battlefield):Party[]{return plan?.parties.filter(p=>p.field===field)??[];}
export function tokens(items:Annotation[]):PartyToken[]{return items.filter((a):a is PartyToken=>a.kind==='party');}
export function partyColor(p:Party):Ink{return p.raid==='Bravo'?'#60a5fa':p.raid==='Charlie'?'#4ade80':'#f4d27e';}
export function placeParty(h:History,plan:Formation|null,field:Battlefield,partyId:string,at:Point,id:string):History{
 const party=fieldParties(plan,field).find(p=>p.id===partyId);
 if(!party)throw Error('Choose a party from the selected battlefield');
 if(!Number.isFinite(at.x)||!Number.isFinite(at.y)||at.x<0||at.x>1||at.y<0||at.y>1)throw Error('Position must be inside the battlefield');
 const existing=tokens(h.present).find(t=>t.partyId===party.id);
 if(existing){
  if(existing.at.x===at.x&&existing.at.y===at.y)return h;
  return commit(h,h.present.map(a=>a.id===existing.id?{...existing,at}:a));
 }
 if(h.present.length>=MAX_ANNOTATIONS)throw Error('Board object limit reached');
 return commit(h,[...h.present,{id,kind:'party',partyId:party.id,at,color:partyColor(party),width:.006}]);
}
export function hasTokenHistory(h:History):boolean{return [h.present,...h.past,...h.future].some(items=>tokens(items).length>0);}
export function withoutPartyHistory(h:History):History{
 if(!hasTokenHistory(h))return h;
 return {...emptyHistory(),present:h.present.filter(a=>a.kind!=='party')};
}
export function sameFormation(a:Formation|null,b:Formation):boolean{return a?.id===b.id&&a.version===b.version;}
export function overlappingParties(items:Annotation[]):number{
 const placed=tokens(items);let pairs=0;
 for(let i=0;i<placed.length;i++)for(let j=i+1;j<placed.length;j++)if(Math.abs(placed[i].at.x-placed[j].at.x)<.10&&Math.abs(placed[i].at.y-placed[j].at.y)<.05)pairs++;
 return pairs;
}
