import {useEffect,useId,useRef,useState,type PointerEvent,type KeyboardEvent} from 'react';
import {MAPS,GRID_SIZE,fullViewport,zoomViewport,panViewport,boardPoint,gridCell,type Battlefield,type Viewport,type Point} from './lib/tactical-viewport';
import './tactical-board.css';

type BoardState={view:Viewport;grid:boolean;image:string|null};
const blank=():BoardState=>({view:fullViewport(),grid:true,image:null});
type Drag={id:number;x:number;y:number;view:Viewport;width:number;height:number};
export function TacticalBoard(){
 const [field,setField]=useState<Battlefield>('MAIN');
 const [boards,setBoards]=useState<Record<Battlefield,BoardState>>(()=>({MAIN:blank(),SUB:blank()}));
 const [busy,setBusy]=useState<Battlefield|null>(null),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [cursor,setCursor]=useState<Point|null>(null),[dragging,setDragging]=useState(false);
 const drag=useRef<Drag|null>(null),alive=useRef(true),input=useRef<HTMLInputElement>(null);
 const patternId=useId().replace(/:/g,'');
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const board=boards[field],map=MAPS[field],v=board.view;
 function update(target:Battlefield,change:Partial<BoardState>){setBoards(old=>({...old,[target]:{...old[target],...change}}));}
 function switchField(next:Battlefield){if(next===field)return;drag.current=null;setDragging(false);setCursor(null);setField(next);setError('');setNotice('');}
 function zoom(factor:number){update(field,{view:zoomViewport(v,factor)});setCursor(null);}
 function pan(dx:number,dy:number){update(field,{view:panViewport(v,dx,dy)});setCursor(null);}
 function relative(e:PointerEvent<SVGSVGElement>){const r=e.currentTarget.getBoundingClientRect();return {x:(e.clientX-r.left)/Math.max(1,r.width),y:(e.clientY-r.top)/Math.max(1,r.height)};}
 function start(e:PointerEvent<SVGSVGElement>){
  if(e.button!==0||drag.current||v.size===1)return;
  const r=e.currentTarget.getBoundingClientRect();
  e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,view:v,width:r.width,height:r.height};setDragging(true);
 }
 function move(e:PointerEvent<SVGSVGElement>){
  const d=drag.current;
  if(d?.id===e.pointerId){
   update(field,{view:panViewport(d.view,(d.x-e.clientX)/Math.max(1,d.width),(d.y-e.clientY)/Math.max(1,d.height))});setCursor(null);
  }else setCursor(boardPoint(v,relative(e)));
 }
 function end(e:PointerEvent<SVGSVGElement>){if(drag.current?.id===e.pointerId){drag.current=null;setDragging(false);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}
 function keyboard(e:KeyboardEvent<SVGSVGElement>){
  const moves:Record<string,[number,number]>={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,-.15],ArrowDown:[0,.15]};
  if(moves[e.key]){e.preventDefault();pan(...moves[e.key]);}
  else if(e.key==='+'||e.key==='='){e.preventDefault();zoom(1.25);}
  else if(e.key==='-'){e.preventDefault();zoom(.8);}
  else if(e.key==='Home'){e.preventDefault();update(field,{view:fullViewport()});setCursor(null);}
 }
 async function load(file:File|undefined){
  if(!file||busy)return;
  const target=field,expected=MAPS[target];setBusy(target);setError('');setNotice('');
  try{
   if(file.size!==expected.bytes)throw Error('Choose the supplied map '+expected.id+' WebP copy (exact file).');
   const bytes=await file.arrayBuffer();
   if(!globalThis.crypto?.subtle)throw Error('Map verification requires a secure HTTPS or localhost session.');
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   if(digest!==expected.sha256)throw Error('This file does not match map '+expected.id+'. Check Main/Sub selection.');
   let binary='';for(const byte of new Uint8Array(bytes))binary+=String.fromCharCode(byte);
   const image='data:image/webp;base64,'+btoa(binary);
   if(alive.current){update(target,{image});setNotice(expected.label+' loaded locally.');}
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:'Unable to load map.');}
  finally{if(alive.current){setBusy(null);if(input.current)input.current.value='';}}
 }
 const center=boardPoint(v,{x:.5,y:.5});
 return <section className="tactical-board" aria-label="Battlefield tactical whiteboard">
  <header className="phase-header"><span className="roster-eyebrow">GUILD COMMAND CENTER / STRATEGIC COMMAND</span><h1>Tactical Whiteboard</h1><p>Explore Main and Sub battlefields with an optional reference grid.</p></header>
  <section className="roster-card tactical-panel">
   <div className="roster-card-title"><div><h2>{map.label}</h2><p>Map {map.id} · {board.image?'Verified local map copy':'Neutral grid preview'}</p></div><span className="tactical-local">Local preview · not saved</span></div>
   <div className="member-performance-tabs" role="group" aria-label="Battlefield"><button type="button" aria-pressed={field==='MAIN'} onClick={()=>switchField('MAIN')}>Main battlefield</button><button type="button" aria-pressed={field==='SUB'} onClick={()=>switchField('SUB')}>Sub battlefield</button></div>
   <div className="tactical-toolbar" role="group" aria-label="Board navigation">
    <button type="button" aria-pressed={board.grid} onClick={()=>update(field,{grid:!board.grid})}>{board.grid?'Grid on':'Grid off'}</button>
    <button type="button" onClick={()=>zoom(.8)} disabled={v.size===1} aria-label="Zoom out">−</button><span className="tactical-zoom">{Math.round(100/v.size)}%</span><button type="button" onClick={()=>zoom(1.25)} disabled={v.size<=.125} aria-label="Zoom in">+</button>
    <button type="button" onClick={()=>pan(-.2,0)} disabled={v.x<=0} aria-label="Pan left">←</button><button type="button" onClick={()=>pan(0,-.2)} disabled={v.y<=0} aria-label="Pan up">↑</button><button type="button" onClick={()=>pan(0,.2)} disabled={v.y>=1-v.size} aria-label="Pan down">↓</button><button type="button" onClick={()=>pan(.2,0)} disabled={v.x>=1-v.size} aria-label="Pan right">→</button>
    <button type="button" onClick={()=>{update(field,{view:fullViewport()});setCursor(null);}}>Reset view</button>
   </div>
   <div className="tactical-layout"><div className="tactical-map-wrap">
    <svg key={field} className={'tactical-map '+(v.size<1?'is-zoomed ':'')+(dragging?'is-panning':'')} viewBox={v.x+' '+v.y+' '+v.size+' '+v.size} tabIndex={0} aria-label={map.label+' interactive map. Arrow keys pan, plus and minus zoom, Home resets.'} role="group" onKeyDown={keyboard} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onPointerLeave={()=>setCursor(null)}>
     <defs><pattern id={patternId} width={1/GRID_SIZE} height={1/GRID_SIZE} patternUnits="userSpaceOnUse"><path d={`M ${1/GRID_SIZE} 0 H 0 V ${1/GRID_SIZE}`} fill="none" stroke="#e2e8f0" strokeOpacity=".75" strokeWidth=".0013"/></pattern></defs>
     <rect width={1} height={1} fill="#162333"/>
     {board.image&&<image href={board.image} x={0} y={0} width={1} height={1} preserveAspectRatio="xMidYMid meet" pointerEvents="none"/>}
     {board.grid&&<g pointerEvents="none"><rect width={1} height={1} fill={`url(#${patternId})`}/>{Array.from({length:GRID_SIZE},(_,i)=><g key={i} fontSize=".017" fontWeight="600" fill="#fff" stroke="#111827" strokeWidth=".003" paintOrder="stroke" textAnchor="middle"><text x={(i+.5)/GRID_SIZE} y=".021">{String.fromCharCode(65+i)}</text><text x=".019" y={(i+.6)/GRID_SIZE}>{i+1}</text></g>)}</g>}
    </svg>
    <div className="tactical-coordinate"><span>Center {gridCell(center)}</span><span>{cursor?'Pointer '+gridCell(cursor)+' · '+(cursor.x*100).toFixed(1)+'%, '+(cursor.y*100).toFixed(1)+'%':'Normalized map coordinates · origin top left'}</span></div>
   </div><aside className="tactical-info"><h3>Map source</h3><p>Choose your supplied map {map.id} WebP copy. The file stays in this browser and is not uploaded or saved.</p><label className="tactical-file-label">Load local map<input ref={input} type="file" accept=".webp,image/webp" disabled={busy!==null} onChange={e=>void load(e.target.files?.[0])}/></label>
   <button type="button" disabled={!board.image||busy!==null} onClick={()=>{update(field,{image:null});setNotice('Local map removed.');}}>Use neutral grid</button>
   {busy&&<p role="status">Verifying local map…</p>}{notice&&<p role="status">{notice}</p>}{error&&<p className="phase-error" role="alert">{error}</p>}
   <h3>Navigation</h3><p>Zoom in and drag to pan, or use the directional controls. Main and Sub remember their view independently while this workspace is open.</p>
   <p>Grid A–P / 1–16 is a planning reference only, not an official game coordinate system. No assumed spawn side, objectives or lanes.</p>
   <p className="roster-note">Drawing, party tokens and saved strategies are subsequent batches. Leaving this workspace clears local previews.</p></aside></div>
  </section>
 </section>;
}
