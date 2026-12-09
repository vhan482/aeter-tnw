export type Point={x:number;y:number};
export type Viewport={x:number;y:number;size:number};
export type Battlefield='MAIN'|'SUB';
export const GRID_SIZE=16;
export const MAPS={
 MAIN:{id:'30020',label:'Main battlefield',bytes:81238,sha256:'bc0c105ce2b52129aedcf23e9e811eb134641738b723689270b8739755bfb502'},
 SUB:{id:'30021',label:'Sub battlefield',bytes:73520,sha256:'762220125a354e804d8f337a2ce815c29928909218d17c588c1200031451cee2'}
} as const;
export const fullViewport=():Viewport=>({x:0,y:0,size:1});
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function boundViewport(v:Viewport):Viewport{
 if(!Number.isFinite(v.size)||!Number.isFinite(v.x)||!Number.isFinite(v.y))return fullViewport();
 const size=clamp(v.size,.125,1);
 return {size,x:clamp(v.x,0,1-size),y:clamp(v.y,0,1-size)};
}
export function zoomViewport(v:Viewport,factor:number,anchor:Point={x:.5,y:.5}):Viewport{
 const base=boundViewport(v);
 if(!Number.isFinite(factor)||factor<=0)return base;
 const size=clamp(base.size/factor,.125,1);
 const x=clamp(anchor.x,0,1),y=clamp(anchor.y,0,1);
 return boundViewport({size,x:base.x+(base.size-size)*x,y:base.y+(base.size-size)*y});
}
export function panViewport(v:Viewport,dx:number,dy:number):Viewport{
 return boundViewport({...v,x:v.x+dx*v.size,y:v.y+dy*v.size});
}
export function boardPoint(v:Viewport,relative:Point):Point{
 const base=boundViewport(v);
 return {x:clamp(base.x+relative.x*base.size,0,1),y:clamp(base.y+relative.y*base.size,0,1)};
}
export function gridCell(p:Point):string{
 const col=clamp(Math.floor(p.x*GRID_SIZE),0,GRID_SIZE-1);
 const row=clamp(Math.floor(p.y*GRID_SIZE),0,GRID_SIZE-1);
 return String.fromCharCode(65+col)+(row+1);
}
