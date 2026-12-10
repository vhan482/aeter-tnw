import {z} from 'zod';
const uuid=z.string().uuid().transform(s=>s.toLowerCase());
const point=z.object({x:z.number().finite().min(0).max(1),y:z.number().finite().min(0).max(1)}).strict();
const color=z.enum(['#f4d27e','#f87171','#60a5fa','#4ade80','#ffffff']);
const width=z.union([z.literal(.003),z.literal(.006),z.literal(.012)]);
const base=z.object({id:uuid,color,width});
const label=z.string().trim().min(1).max(80).refine(s=>!/[\x00-\x1f\x7f]/.test(s));
const shape=base.extend({kind:z.enum(['line','arrow','rectangle','ellipse']),start:point,end:point}).strict().refine(a=>a.kind==='rectangle'||a.kind==='ellipse'?a.start.x!==a.end.x&&a.start.y!==a.end.y:a.start.x!==a.end.x||a.start.y!==a.end.y);
const annotation=z.union([
 base.extend({kind:z.literal('pen'),points:z.array(point).min(2).max(512)}).strict(),
 shape,
 base.extend({kind:z.enum(['text','marker']),at:point,text:label}).strict(),
 base.extend({kind:z.literal('party'),at:point,partyId:uuid}).strict()
]);
const board=z.object({grid:z.boolean(),objects:z.array(annotation).max(150)}).strict();
export const boardsInput=z.object({MAIN:board,SUB:board}).strict().superRefine((boards,ctx)=>{
 const ids=new Set<string>(),parties=new Set<string>();let points=0;
 for(const [field,b] of Object.entries(boards))for(const a of b.objects){
  if(ids.has(a.id))ctx.addIssue({code:'custom',path:[field],message:'Duplicate object ID'});
  ids.add(a.id);
  if(a.kind==='party'){
   if(parties.has(a.partyId))ctx.addIssue({code:'custom',path:[field],message:'Duplicate party token'});
   parties.add(a.partyId);
  }
  if(a.kind==='pen')points+=a.points.length;
 }
 if(points>10000)ctx.addIssue({code:'custom',message:'At most 10000 freehand points per strategy'});
});
export const strategyInput=z.object({
 name:label,context:z.string().trim().max(500).refine(s=>!/[\x00-\x08\x0b-\x1f\x7f]/.test(s)),
 source:z.object({id:uuid,version:z.number().int().positive().max(2147483647)}).strict().nullable(),
 boards:boardsInput
}).strict();
export type Boards=z.infer<typeof boardsInput>;
export type StrategyInput=z.infer<typeof strategyInput>;
export function partyIssues(boards:Boards,parties:ReadonlyArray<{id:string;field:string}>):string[]{
 const byId=new Map(parties.map(p=>[p.id,p.field]));
 for(const field of ['MAIN','SUB'] as const)for(const a of boards[field].objects){
  if(a.kind==='party'&&byId.get(a.partyId)!==field)return ['Party token is not in the referenced formation battlefield'];
 }
 return [];
}
