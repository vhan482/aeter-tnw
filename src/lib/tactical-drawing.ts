import type {Point} from './tactical-viewport';
export const COLORS=['#f4d27e','#f87171','#60a5fa','#4ade80','#ffffff'] as const;
export type Ink=typeof COLORS[number];
export const WIDTHS=[.003,.006,.012] as const;
export type InkWidth=typeof WIDTHS[number];
export type ShapeKind='line'|'arrow'|'rectangle'|'ellipse';
export type DrawingTool='pan'|'select'|'pen'|ShapeKind|'text'|'marker'|'party';
type Base={id:string;color:Ink;width:InkWidth};
export type Annotation=Base&(
 {kind:'pen';points:Point[]}|
 {kind:ShapeKind;start:Point;end:Point}|
 {kind:'text'|'marker';at:Point;text:string}|
 {kind:'party';partyId:string;at:Point}
);
export type History={past:Annotation[][];present:Annotation[];future:Annotation[][]};
export const MAX_ANNOTATIONS=150,MAX_POINTS=512,MAX_HISTORY=40,MAX_LABEL=80;
export const emptyHistory=():History=>({past:[],present:[],future:[]});
export function commit(h:History,next:Annotation[]):History{
 if(next===h.present||next.length>MAX_ANNOTATIONS)return h;
 return {past:[...h.past,h.present].slice(-MAX_HISTORY),present:next,future:[]};
}
export function undo(h:History):History{
 if(!h.past.length)return h;
 return {past:h.past.slice(0,-1),present:h.past[h.past.length-1],future:[h.present,...h.future]};
}
export function redo(h:History):History{
 if(!h.future.length)return h;
 return {past:[...h.past,h.present].slice(-MAX_HISTORY),present:h.future[0],future:h.future.slice(1)};
}
export function addPoint(points:Point[],p:Point):Point[]{
 if(points.length>=MAX_POINTS)return points;
 const last=points[points.length-1];
 if(last&&Math.hypot(p.x-last.x,p.y-last.y)<.0008)return points;
 return [...points,p];
}
export function annotationPoints(a:Annotation):Point[]{
 if(a.kind==='pen')return a.points;
 if('at' in a)return [a.at];
 if('start' in a)return [a.start,a.end];
 return [];
}
export function bounds(a:Annotation){
 const p=annotationPoints(a);
 return {left:Math.min(...p.map(v=>v.x)),right:Math.max(...p.map(v=>v.x)),top:Math.min(...p.map(v=>v.y)),bottom:Math.max(...p.map(v=>v.y))};
}
export function translate(a:Annotation,dx:number,dy:number):Annotation{
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return a;
 const b=bounds(a),x=Math.max(-b.left,Math.min(1-b.right,dx)),y=Math.max(-b.top,Math.min(1-b.bottom,dy));
 const move=(p:Point):Point=>({x:p.x+x,y:p.y+y});
 if(a.kind==='pen')return {...a,points:a.points.map(move)};
 if('at' in a)return {...a,at:move(a.at)};
 return {...a,start:move(a.start),end:move(a.end)};
}
export function useful(a:Annotation):boolean{
 if(a.kind==='party')return !!a.partyId;
 if(a.kind==='text'||a.kind==='marker')return !!a.text.trim();
 if(a.kind==='pen')return a.points.length>1;
 if('start' in a){
  const x=Math.abs(a.end.x-a.start.x),y=Math.abs(a.end.y-a.start.y);
  return a.kind==='rectangle'||a.kind==='ellipse'?x>=.002&&y>=.002:Math.hypot(x,y)>=.002;
 }
 return false;
}
export function labelText(value:string):string{return value.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,MAX_LABEL);}
export function annotationName(a:Annotation):string{
 return 'text' in a?a.kind+': '+a.text:a.kind==='pen'?'Freehand':a.kind;
}
