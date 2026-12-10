import type {PvpField} from './planner-pvp';
export type Field='MAIN'|'SUB'|'RESERVE';
export type Party={id:string;name:string;field:Field;raid:string|null;capacity:number;memberIds:string[];leaderId:string|null};
export type Draft={name:string;eventOn:string;mainCapacity:number;subCapacity:number;parties:Party[]};
export type PlannerMember={id:string;characterName:string;jobClass:string|null;combatRole:string|null;memberStatus:string;gr:number|null;cp:string|null;cpGr:number|null;cpClass:string|null;damageRaw:string|null;league?:PvpField[]};
export const currentMember=(m:PlannerMember|undefined)=>!!m&&['ACTIVE','INACTIVE','ON_LEAVE'].includes(m.memberStatus);
export const fieldLabels:Record<Field,string>={MAIN:'Main Battlefield',SUB:'Sub Battlefield',RESERVE:'Reserves'};
export function newDraft():Draft{return {name:'Guild League formation',eventOn:new Date(Date.now()+8*3600000).toISOString().slice(0,10),mainCapacity:60,subCapacity:90,parties:[]};}
export function fieldCount(draft:Draft,field:Field){return draft.parties.filter(p=>p.field===field).reduce((n,p)=>n+p.memberIds.length,0);}
export function moveMember(draft:Draft,id:string,targetId:string|null,member:PlannerMember|undefined):Draft{
 const target=draft.parties.find(p=>p.id===targetId);
 if(targetId!==null&&!target)throw Error('Party not found');
 if(target?.memberIds.includes(id))return draft;
 if(target&&!currentMember(member))throw Error('Only current guild members can be assigned');
 if(target&&target.memberIds.length>=target.capacity)throw Error('Party is full');
 const parties=draft.parties.map(p=>({...p,memberIds:p.memberIds.filter(m=>m!==id),leaderId:p.leaderId===id?null:p.leaderId}));
 const result={...draft,parties:parties.map(p=>p.id===targetId?{...p,memberIds:[...p.memberIds,id]}:p)};
 if(fieldCount(result,'MAIN')>draft.mainCapacity||fieldCount(result,'SUB')>draft.subCapacity)throw Error('Battlefield capacity exceeded');
 return result;
}
export function cloneDraft(draft:Draft,people:Map<string,PlannerMember>,id:()=>string):Draft{
 return {...draft,name:(draft.name.slice(0,72)+' (copy)'),parties:draft.parties.map(p=>{
  const memberIds=p.memberIds.filter(m=>currentMember(people.get(m)));
  return {...p,id:id(),memberIds,leaderId:p.leaderId&&memberIds.includes(p.leaderId)?p.leaderId:null};
 })};
}
export function formationText(draft:Draft,people:Map<string,PlannerMember>){
 return [draft.name+' — '+draft.eventOn+' (Manila)',...(['MAIN','SUB','RESERVE'] as const).flatMap(field=>[fieldLabels[field],...draft.parties.filter(p=>p.field===field).map(p=>[p.raid?[p.raid,p.name].join(' / '):p.name,...p.memberIds.map(id=>{const m=people.get(id);return '  '+(m?.characterName??'Unknown member')+' — '+(m?.jobClass??'Class unknown')+(id===p.leaderId?' (Leader)':'');})].join('\n'))])].join('\n');
}

/** Reorder only within a party, including a full party. Leader and assignments remain unchanged. */
export function reorderMember(draft:Draft,partyId:string,memberId:string,targetId:string,after=false):Draft{
 const party=draft.parties.find(p=>p.id===partyId);
 if(!party||!party.memberIds.includes(memberId)||!party.memberIds.includes(targetId)||memberId===targetId)return draft;
 const order=party.memberIds.filter(id=>id!==memberId);
 const index=order.indexOf(targetId)+(after?1:0);
 order.splice(index,0,memberId);
 if(order.every((id,i)=>id===party.memberIds[i]))return draft;
 return {...draft,parties:draft.parties.map(p=>p.id===partyId?{...p,memberIds:order}:p)};
}
