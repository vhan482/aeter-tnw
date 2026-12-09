import type {Annotation} from './tactical-drawing';
import type {Formation} from './tactical-parties';
export type StrategyDraft={name:string;context:string;source:{id:string;version:number}|null;boards:Record<'MAIN'|'SUB',{grid:boolean;objects:Annotation[]}>};
export type StrategySummary={id:string;version:number;name:string;context:string;createdAt:string;actorId:string|null;formationId:string|null;formationVersion:number|null};
export type StrategyDetail=StrategySummary&{boards:StrategyDraft['boards'];latestVersion:number};
export type OpenStrategy={strategy:StrategyDetail;formation:Formation|null;sourceCurrent:boolean};
export const blankStrategy=():StrategyDraft=>({name:'',context:'',source:null,boards:{MAIN:{grid:true,objects:[]},SUB:{grid:true,objects:[]}}});
export function strategyKey(d:StrategyDraft){return JSON.stringify(d);}
export function draftFromSaved(r:OpenStrategy):StrategyDraft{
 return {name:r.strategy.name,context:r.strategy.context,source:r.formation?{id:r.formation.id,version:r.formation.version}:null,boards:{MAIN:{grid:r.strategy.boards.MAIN.grid,objects:r.strategy.boards.MAIN.objects},SUB:{grid:r.strategy.boards.SUB.grid,objects:r.strategy.boards.SUB.objects}}};
}
export function saveDraft(d:StrategyDraft):StrategyDraft{
 // Explicit precision bound keeps wire size predictable. No point removal.
 const point=(p:{x:number;y:number})=>({x:Math.round(p.x*1e6)/1e6,y:Math.round(p.y*1e6)/1e6});
 const object=(a:Annotation):Annotation=>a.kind==='pen'?{...a,points:a.points.map(point)}:'at' in a?{...a,at:point(a.at)}:{...a,start:point(a.start),end:point(a.end)};
 return {...d,name:d.name.trim(),context:d.context.trim(),boards:{MAIN:{grid:d.boards.MAIN.grid,objects:d.boards.MAIN.objects.map(object)},SUB:{grid:d.boards.SUB.grid,objects:d.boards.SUB.objects.map(object)}}};
}
export function pointCount(d:StrategyDraft){return Object.values(d.boards).reduce((n,b)=>n+b.objects.reduce((s,a)=>s+(a.kind==='pen'?a.points.length:0),0),0);}
