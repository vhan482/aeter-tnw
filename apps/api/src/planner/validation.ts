import {z} from 'zod';
const label=z.string().trim().min(1).max(80).refine(s=>!/[\x00-\x1f\x7f]/.test(s));
export const fields=['MAIN','SUB','RESERVE'] as const;
export const partyInput=z.object({id:z.string().uuid(),name:label,field:z.enum(fields),raid:label.nullable(),capacity:z.number().int().min(1).max(10),memberIds:z.array(z.string().uuid()).max(10),leaderId:z.string().uuid().nullable()}).strict();
export const planInput=z.object({name:label,eventOn:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{const d=new Date(s+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s;}),mainCapacity:z.number().int().min(1).max(150),subCapacity:z.number().int().min(1).max(150),parties:z.array(partyInput).max(60)}).strict();
export type PlanInput=z.infer<typeof planInput>;
export function planIssues(plan:PlanInput):string[]{
 const errors:string[]=[],ids=new Set<string>(),people=new Set<string>(),counts={MAIN:0,SUB:0,RESERVE:0};
 for(const party of plan.parties){
   if(ids.has(party.id))errors.push('Duplicate party ID');ids.add(party.id);
   if(party.memberIds.length>party.capacity)errors.push('Party capacity exceeded: '+party.name);
   if(party.leaderId&&!party.memberIds.includes(party.leaderId))errors.push('Party leader must belong to that party');
   if(party.field!=='MAIN'&&party.raid!==null)errors.push('Raid groups belong to Main Battlefield');
   counts[party.field]+=party.memberIds.length;
   for(const id of party.memberIds){if(people.has(id))errors.push('Member assigned more than once');people.add(id);}
 }
 if(counts.MAIN>plan.mainCapacity)errors.push('Main Battlefield capacity exceeded');
 if(counts.SUB>plan.subCapacity)errors.push('Sub Battlefield capacity exceeded');
 if(people.size>300)errors.push('At most 300 assigned members per draft');
 return [...new Set(errors)];
}
export const isCurrentMember=(status:string)=>['ACTIVE','INACTIVE','ON_LEAVE'].includes(status);
