import type {Annotation} from './lib/tactical-drawing';
import {bounds} from './lib/tactical-drawing';
/** SVG geometry is expressed in map coordinates, not pixels or current viewport. */
export function TacticalAnnotation({a,selected=false,interactive=false}:{a:Annotation;selected?:boolean;interactive?:boolean}){
 const b=bounds(a),stroke=a.color,w=a.width;
 const path=a.kind==='pen'?a.points.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' '):null;
 return <g data-annotation-id={interactive?a.id:undefined} pointerEvents={interactive?'auto':'none'}>
  {a.kind==='pen'&&<><path d={path!} fill="none" stroke="transparent" strokeWidth={Math.max(w,.014)} strokeLinecap="round" strokeLinejoin="round"/><path d={path!} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"/></>}
  {(a.kind==='line'||a.kind==='arrow')&&<><line x1={a.start.x} y1={a.start.y} x2={a.end.x} y2={a.end.y} stroke="transparent" strokeWidth={Math.max(w,.014)}/><line x1={a.start.x} y1={a.start.y} x2={a.end.x} y2={a.end.y} stroke={stroke} strokeWidth={w} strokeLinecap="round"/>{a.kind==='arrow'&&<ArrowHead a={a}/>}</>}
  {a.kind==='rectangle'&&<rect x={b.left} y={b.top} width={b.right-b.left} height={b.bottom-b.top} fill={stroke} fillOpacity=".16" stroke={stroke} strokeWidth={w}/>}
  {a.kind==='ellipse'&&<ellipse cx={(b.left+b.right)/2} cy={(b.top+b.bottom)/2} rx={(b.right-b.left)/2} ry={(b.bottom-b.top)/2} fill={stroke} fillOpacity=".16" stroke={stroke} strokeWidth={w}/>}
  {(a.kind==='text'||a.kind==='marker')&&<g>
   {a.kind==='marker'&&<><circle cx={a.at.x} cy={a.at.y} r=".013" stroke="#0e1726" strokeWidth=".004" fill={stroke}/><circle cx={a.at.x} cy={a.at.y} r=".004" fill="#0e1726"/></>}
   <text x={a.at.x} y={a.at.y-(a.kind==='marker'?.020:0)} fontSize=".025" fontWeight="700" textAnchor="middle" dominantBaseline="middle" fill={stroke} stroke="#111827" strokeWidth=".0035" paintOrder="stroke" strokeLinejoin="round">{a.text}</text>
  </g>}
  {selected&&<rect x={b.left-.009} y={b.top-.009} width={Math.max(.018,b.right-b.left+.018)} height={Math.max(.018,b.bottom-b.top+.018)} fill="none" stroke="#fff" strokeWidth=".0018" strokeDasharray=".007 .004" pointerEvents="none"/>}
 </g>;
}
function ArrowHead({a}:{a:Annotation}){
 if(a.kind!=='arrow')return null;
 const dx=a.end.x-a.start.x,dy=a.end.y-a.start.y,len=Math.hypot(dx,dy);
 if(len<.002)return null;
 const ux=dx/len,uy=dy/len,head=Math.min(len*.7,Math.max(.015,a.width*4)),half=head*.48;
 const x=a.end.x-ux*head,y=a.end.y-uy*head;
 return <polygon points={a.end.x+','+a.end.y+' '+(x-uy*half)+','+(y+ux*half)+' '+(x+uy*half)+','+(y-ux*half)} fill={a.color}/>;
}
