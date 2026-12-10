import {useEffect,useId,useMemo,useRef,useState,type PointerEvent,type KeyboardEvent,type DragEvent} from 'react';
import {MAPS,GRID_SIZE,fullViewport,zoomViewport,panViewport,boardPoint,gridCell,type Battlefield,type Viewport,type Point} from './lib/tactical-viewport';
import './tactical-board.css';
import {TacticalAnnotation} from './TacticalAnnotations';
import {TacticalPartyToken} from './TacticalPartyToken';
import {TacticalFormationPanel} from './TacticalFormationPanel';
import {TacticalStrategyPanel} from './TacticalStrategyPanel';
import {TacticalBriefing} from './TacticalBriefing';
import {blankStrategy,strategyKey,draftFromSaved,saveDraft,pointCount,type StrategyDraft,type StrategySummary,type OpenStrategy} from './lib/tactical-strategies';
import {fieldParties,placeParty,hasTokenHistory,withoutPartyHistory,sameFormation,type Formation,type FormationSummary,type TacticalMember} from './lib/tactical-parties';
import {COLORS,WIDTHS,MAX_ANNOTATIONS,MAX_LABEL,emptyHistory,commit,undo,redo,addPoint,translate,useful,labelText,annotationName,type Annotation,type DrawingTool,type History,type Ink,type InkWidth} from './lib/tactical-drawing';

type BoardState={view:Viewport;grid:boolean;image:string|null;mapMode:'default'|'local'|'neutral';history:History};
const blank=():BoardState=>({view:fullViewport(),grid:true,image:null,mapMode:'default',history:emptyHistory()});
type Drag={id:number;x:number;y:number;view:Viewport;width:number;height:number};
type DrawingGesture={id:number;field:Battlefield;origin:Point;view:Viewport;annotation:Annotation;moving:boolean};
const tools:ReadonlyArray<{id:DrawingTool;name:string}>=[{id:'select',name:'Select'},{id:'pan',name:'Pan'},{id:'pen',name:'Pen'},{id:'line',name:'Line'},{id:'arrow',name:'Arrow'},{id:'rectangle',name:'Rectangle'},{id:'ellipse',name:'Circle / zone'},{id:'text',name:'Text'},{id:'marker',name:'Marker'}];
async function verifyImage(field:Battlefield,bytes:ArrayBuffer){
 const expected=MAPS[field];
 if(bytes.byteLength!==expected.bytes)throw Error('Map '+expected.id+' has an unexpected file size.');
 if(!globalThis.crypto?.subtle)throw Error('Map verification requires HTTPS or localhost.');
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==expected.sha256)throw Error('File does not match map '+expected.id+'.');
 let binary='';for(const byte of new Uint8Array(bytes))binary+=String.fromCharCode(byte);
 return 'data:image/webp;base64,'+btoa(binary);
}
export function TacticalBoard({canEdit,onDirtyChange,onExpired,members}:{canEdit:boolean;onDirtyChange?:(dirty:boolean)=>void;onExpired:()=>void;members:ReadonlyArray<TacticalMember>}){
 const [briefing,setBriefing]=useState(false);
 const [strategyName,setStrategyName]=useState(''),[context,setContext]=useState('');
 const [saved,setSaved]=useState<{id:string;version:number;latestVersion:number}|null>(null),[sourceCurrent,setSourceCurrent]=useState(true);
 const [strategyItems,setStrategyItems]=useState<StrategySummary[]>([]),[strategyOffset,setStrategyOffset]=useState(0),[strategyMore,setStrategyMore]=useState(false),[strategyChosen,setStrategyChosen]=useState('');
 const [strategyBusy,setStrategyBusy]=useState(false),[strategyError,setStrategyError]=useState(''),[strategyNotice,setStrategyNotice]=useState('');
 const [baseline,setBaseline]=useState(()=>strategyKey(blankStrategy()));
 const strategyRequest=useRef<AbortController|null>(null);
 const [plans,setPlans]=useState<FormationSummary[]>([]),[plansTruncated,setPlansTruncated]=useState(false),[plan,setPlan]=useState<Formation|null>(null),[requested,setRequested]=useState(''),[planBusy,setPlanBusy]=useState(false),[planError,setPlanError]=useState(''),[armed,setArmed]=useState('');
 const requestRef=useRef<AbortController|null>(null),nativeDrag=useRef<{id:string;field:Battlefield;planId:string;version:number}|null>(null);
 const [field,setField]=useState<Battlefield>('MAIN');
 const [boards,setBoards]=useState<Record<Battlefield,BoardState>>(()=>({MAIN:blank(),SUB:blank()}));
 const [sharedMaps,setSharedMaps]=useState<Record<Battlefield,string|null>>({MAIN:null,SUB:null});
 const [mapStatus,setMapStatus]=useState<Record<Battlefield,string>>({MAIN:'Loading default map…',SUB:'Loading default map…'});
 const [mapReload,setMapReload]=useState(0);
 const [busy,setBusy]=useState<Battlefield|null>(null),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [cursor,setCursor]=useState<Point|null>(null),[dragging,setDragging]=useState(false);
 const drag=useRef<Drag|null>(null),alive=useRef(true),input=useRef<HTMLInputElement>(null);
 const [tool,setTool]=useState<DrawingTool>(canEdit?'pen':'pan'),[color,setColor]=useState<Ink>(COLORS[0]),[width,setWidth]=useState<InkWidth>(WIDTHS[1]),[label,setLabel]=useState('');
 const [selection,setSelection]=useState<string|null>(null),[preview,setPreview]=useState<Annotation|null>(null);
 const gesture=useRef<DrawingGesture|null>(null);
 const draft=useMemo<StrategyDraft>(()=>({name:strategyName,context,source:plan?{id:plan.id,version:plan.version}:null,boards:{MAIN:{grid:boards.MAIN.grid,objects:boards.MAIN.history.present},SUB:{grid:boards.SUB.grid,objects:boards.SUB.history.present}}}),[strategyName,context,plan,boards.MAIN.grid,boards.SUB.grid,boards.MAIN.history.present,boards.SUB.history.present]);
 const payload=useMemo(()=>saveDraft(draft),[draft]);
 const draftKey=useMemo(()=>strategyKey(payload),[payload]);
 const dirty=canEdit&&draftKey!==baseline;
 useEffect(()=>{onDirtyChange?.(dirty);return()=>onDirtyChange?.(false);},[dirty,onDirtyChange]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 const patternId=useId().replace(/:/g,'');
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const board=boards[field],map=MAPS[field],v=board.view;
 const displayImage=(key:Battlefield)=>boards[key].mapMode==='default'?sharedMaps[key]:boards[key].mapMode==='local'?boards[key].image:null;
 const displayedImage=displayImage(field);
 useEffect(()=>{
  const controller=new AbortController();
  for(const key of ['MAIN','SUB'] as const){
   setMapStatus(old=>({...old,[key]:'Loading default map…'}));
   void (async()=>{
    try{
     const response=await fetch('/api/management/battlefield-maps/'+MAPS[key].id,{credentials:'same-origin',cache:'no-store',signal:controller.signal});
     if(response.status===401){if(!controller.signal.aborted)onExpired();return;}
     if(response.status===404)throw Error('Default map not installed or not verified. Neutral grid available.');
     if(!response.ok||response.headers.get('Content-Type')?.split(';')[0]!=='image/webp')throw Error('Default map unavailable.');
     const bytes=await response.arrayBuffer();
     const image=await verifyImage(key,bytes);
     if(!controller.signal.aborted){setSharedMaps(old=>({...old,[key]:image}));setMapStatus(old=>({...old,[key]:'Verified default map'}));}
    }catch(e){if(!controller.signal.aborted){setSharedMaps(old=>({...old,[key]:null}));setMapStatus(old=>({...old,[key]:e instanceof Error?e.message:'Default map unavailable.'}));}}
   })();
  }
  return()=>controller.abort();
 },[onExpired,mapReload]);
 const activeTool=canEdit?tool:'pan',history=board.history,annotations=history.present;
 const selected=annotations.find(a=>a.id===selection);
 const locked=!!preview||dragging||planBusy||strategyBusy;
 const listedSource=plans.find(p=>p.id===plan?.id);
 const usableSource=sourceCurrent&&(!plan||!listedSource||listedSource.version===plan.version);
 const parties=fieldParties(plan,field),partyById=new Map(parties.map(p=>[p.id,p]));
 function beginStrategyRequest(){strategyRequest.current?.abort();const controller=new AbortController();strategyRequest.current=controller;setStrategyBusy(true);setStrategyError('');setStrategyNotice('');return controller;}
 async function strategyApi<T>(suffix:string,controller:AbortController,init:RequestInit={}):Promise<T>{
  const response=await fetch('/api/management/tactical-strategies'+suffix,{...init,credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json'}});
  if(response.status===401&&!controller.signal.aborted)onExpired();
  if(!response.ok){const body=await response.json().catch(()=>({})) as {error?:string};throw Error(body.error||'Strategy request failed ('+response.status+')');}
  return response.json() as Promise<T>;
 }
 async function listStrategies(offset:number,controller:AbortController){
  const r=await strategyApi<{items:StrategySummary[];hasMore:boolean}>('?offset='+offset,controller);
  if(!controller.signal.aborted){setStrategyItems(r.items);setStrategyOffset(offset);setStrategyMore(r.hasMore);setStrategyChosen(old=>r.items.some(s=>s.id===old)?old:'');}
 }
 async function refreshStrategies(offset=0){
  const controller=beginStrategyRequest();
  try{await listStrategies(offset,controller);}
  catch(e){if(!controller.signal.aborted)setStrategyError(e instanceof Error?e.message:'Unable to load strategies');}
  finally{if(!controller.signal.aborted)setStrategyBusy(false);}
 }
 useEffect(()=>{void refreshStrategies();return()=>strategyRequest.current?.abort();},[onExpired]);
 function discardStrategy(){return !dirty||window.confirm('Discard unsaved strategy changes on both battlefields?');}
 function replaceDraft(next:StrategyDraft,formation:Formation|null){
  cancelGesture();setSelection(null);setArmed('');nativeDrag.current=null;setField('MAIN');setCursor(null);setTool(canEdit?'select':'pan');
  setStrategyName(next.name);setContext(next.context);setPlan(formation);setRequested(formation?.id??'');
  setBoards(old=>({MAIN:{...old.MAIN,view:fullViewport(),grid:next.boards.MAIN.grid,history:{...emptyHistory(),present:next.boards.MAIN.objects}},SUB:{...old.SUB,view:fullViewport(),grid:next.boards.SUB.grid,history:{...emptyHistory(),present:next.boards.SUB.objects}}}));
  setBaseline(strategyKey(saveDraft(next)));
 }
 function newStrategy(){
  if(!canEdit||locked||!discardStrategy())return;
  replaceDraft(blankStrategy(),null);setSaved(null);setSourceCurrent(true);setStrategyChosen('');setStrategyError('');setStrategyNotice('New local strategy.');
 }
 async function openStrategy(id:string,version?:number){
  if(locked||!discardStrategy())return;
  const controller=beginStrategyRequest();
  try{
   const r=await strategyApi<OpenStrategy>('/'+encodeURIComponent(id)+(version===undefined?'':'?version='+version),controller);
   if(controller.signal.aborted)return;
   replaceDraft(draftFromSaved(r),r.formation);setSourceCurrent(r.sourceCurrent);
   setSaved({id:r.strategy.id,version:r.strategy.version,latestVersion:r.strategy.latestVersion});setStrategyChosen(r.strategy.id);
   setStrategyNotice('Opened saved revision '+r.strategy.version+'.');
  }catch(e){if(!controller.signal.aborted)setStrategyError(e instanceof Error?e.message:'Unable to open strategy');}
  finally{if(!controller.signal.aborted)setStrategyBusy(false);}
 }
 async function persistStrategy(copy:boolean){
  if(!canEdit||locked||!usableSource||!payload.name||pointCount(payload)>10000)return;
  if(saved&&!copy&&saved.version!==saved.latestVersion)return;
  if(copy&&!window.confirm('Save this board as a separate strategy? The original will remain unchanged.'))return;
  const controller=beginStrategyRequest();
  const target=copy?null:saved;
  try{
   const r=await strategyApi<{strategy:StrategySummary}>(target?'/'+encodeURIComponent(target.id):'',controller,{method:target?'PUT':'POST',body:JSON.stringify(target?{...payload,version:target.version}:payload)});
   if(controller.signal.aborted)return;
   setSaved({id:r.strategy.id,version:r.strategy.version,latestVersion:r.strategy.version});
   setStrategyName(payload.name);setContext(payload.context);setBaseline(strategyKey(payload));setSourceCurrent(true);
   setStrategyNotice('Saved revision '+r.strategy.version+' for both battlefields.');
   try{await listStrategies(0,controller);if(!controller.signal.aborted)setStrategyChosen(r.strategy.id);}
   catch{if(!controller.signal.aborted)setStrategyError('Strategy saved, but the library could not refresh. Use Refresh.');}
  }catch(e){if(!controller.signal.aborted)setStrategyError(e instanceof Error?e.message:'Unable to save strategy');}
  finally{if(!controller.signal.aborted)setStrategyBusy(false);}
 }
 function beginRequest(){requestRef.current?.abort();const controller=new AbortController();requestRef.current=controller;setPlanBusy(true);setPlanError('');return controller;}
 async function fetchPlan<T>(suffix:string,controller:AbortController):Promise<T>{
  const r=await fetch('/api/management/roster-plans'+suffix,{credentials:'same-origin',cache:'no-store',signal:controller.signal});
  if(r.status===401&&!controller.signal.aborted)onExpired();
  if(!r.ok)throw Error(r.status===404?'Formation no longer available; refresh the list.':'Unable to load formation');
  return r.json() as Promise<T>;
 }
 async function refreshPlans(){
  const request=beginRequest();
  try{const r=await fetchPlan<{plans:FormationSummary[];truncated:boolean}>('',request);if(!request.signal.aborted){setPlans(r.plans);setPlansTruncated(r.truncated);}}
  catch(e){if(!request.signal.aborted)setPlanError(e instanceof Error?e.message:'Unable to load formations');}
  finally{if(!request.signal.aborted)setPlanBusy(false);}
 }
 useEffect(()=>{void refreshPlans();return()=>requestRef.current?.abort();},[onExpired]);
 async function loadPlan(){
  if(!requested||locked||(!canEdit&&!!saved))return;
  const request=beginRequest();
  try{
   const {plan:next}=await fetchPlan<{plan:Formation}>('/'+encodeURIComponent(requested),request);
   if(request.signal.aborted)return;
   if(!sameFormation(plan,next)){
    if(Object.values(boards).some(b=>hasTokenHistory(b.history))&&!window.confirm('Change formation or version? Party placements and undo history containing them will be cleared on both battlefields. Drawings remain.'))return;
    setBoards(old=>({MAIN:{...old.MAIN,history:withoutPartyHistory(old.MAIN.history)},SUB:{...old.SUB,history:withoutPartyHistory(old.SUB.history)}}));
    setSelection(null);setArmed('');nativeDrag.current=null;setTool(canEdit?'select':'pan');
   }
   setPlan(next);setSourceCurrent(true);
   setPlans(old=>old.map(p=>p.id===next.id?{...p,name:next.name,eventOn:next.eventOn,version:next.version,updatedAt:next.updatedAt}:p));
  }catch(e){if(!request.signal.aborted)setPlanError(e instanceof Error?e.message:'Unable to load formation');}
  finally{if(!request.signal.aborted)setPlanBusy(false);}
 }
 function arm(id:string){
  if(!partyById.has(id))return;
  setArmed(id);setSelection(null);if(canEdit)setTool('party');setError('');
 }
 function selectToken(id:string){
  const a=annotations.find(a=>a.id===id&&a.kind==='party');if(!a||a.kind!=='party')return;
  setSelection(id);setArmed('');if(canEdit)setTool('select');
 }
 function deploy(id:string,at:Point){
  if(!canEdit||locked||!plan)return;
  try{
   const next=placeParty(history,plan,field,id,at,crypto.randomUUID());
   const token=next.present.find(a=>a.kind==='party'&&a.partyId===id);
   editHistory(()=>next);setSelection(token?.id??null);setArmed('');setTool('select');setError('');
  }catch(e){setError(e instanceof Error?e.message:'Unable to place party');}
 }
 function beginNativeDrag(e:DragEvent<HTMLButtonElement>,id:string){
  if(!canEdit||locked||!plan||!partyById.has(id)){e.preventDefault();return;}
  nativeDrag.current={id,field,planId:plan.id,version:plan.version};e.dataTransfer.setData('text/plain','Aeternum party');e.dataTransfer.effectAllowed='move';
 }
 function dropParty(e:DragEvent<SVGSVGElement>){
  e.preventDefault();const d=nativeDrag.current;nativeDrag.current=null;
  if(!d||!plan||d.field!==field||d.planId!==plan.id||d.version!==plan.version)return;
  const r=e.currentTarget.getBoundingClientRect();
  deploy(d.id,boardPoint(v,{x:(e.clientX-r.left)/Math.max(1,r.width),y:(e.clientY-r.top)/Math.max(1,r.height)}));
 }
 function renderAnnotation(a:Annotation,interactive:boolean){return a.kind==='party'?<TacticalPartyToken key={a.id} token={a} party={partyById.get(a.partyId)} selected={a.id===selection} interactive={interactive}/>:<TacticalAnnotation key={a.id} a={a} selected={a.id===selection} interactive={interactive}/>;}
 function displayName(a:Annotation){return a.kind==='party'?'Party: '+(partyById.get(a.partyId)?.name??'Unknown party'):annotationName(a);}
 function editHistory(change:(h:History)=>History){if(!canEdit||strategyBusy||planBusy)return;setBoards(old=>({...old,[field]:{...old[field],history:change(old[field].history)}}));}
 function add(a:Annotation){if(!useful(a))return;editHistory(h=>commit(h,[...h.present,a]));}
 function remove(){if(!selected||locked)return;editHistory(h=>commit(h,h.present.filter(a=>a.id!==selected.id)));setSelection(null);}
 function historyStep(direction:'undo'|'redo'){if(locked)return;editHistory(direction==='undo'?undo:redo);setSelection(null);setArmed('');if(tool==='party')setTool('select');}
 function clear(){if(locked||!annotations.length||!window.confirm('Clear all annotations and party placements on '+map.label+'? You can undo this action.'))return;editHistory(h=>commit(h,[]));setSelection(null);}
 function nudge(dx:number,dy:number){if(!selected||locked)return;editHistory(h=>commit(h,h.present.map(a=>a.id===selected.id?translate(a,dx,dy):a)));}
 function cancelGesture(){gesture.current=null;drag.current=null;setPreview(null);setDragging(false);}
 function changeTool(next:DrawingTool){cancelGesture();if(next!=='party')setArmed('');setTool(next);if(next!=='select')setSelection(null);setError('');}
 function update(target:Battlefield,change:Partial<BoardState>){setBoards(old=>({...old,[target]:{...old[target],...change}}));}
 function switchField(next:Battlefield){if(next===field)return;cancelGesture();setSelection(null);setArmed('');nativeDrag.current=null;if(tool==='party')setTool('select');setCursor(null);setField(next);setError('');setNotice('');}
 function zoom(factor:number){if(gesture.current||drag.current)return;update(field,{view:zoomViewport(v,factor)});setCursor(null);}
 function pan(dx:number,dy:number){if(gesture.current||drag.current)return;update(field,{view:panViewport(v,dx,dy)});setCursor(null);}
 function relative(e:PointerEvent<SVGSVGElement>){const r=e.currentTarget.getBoundingClientRect();return {x:(e.clientX-r.left)/Math.max(1,r.width),y:(e.clientY-r.top)/Math.max(1,r.height)};}
 function start(e:PointerEvent<SVGSVGElement>){
  if(e.button!==0||drag.current||gesture.current||planBusy||strategyBusy)return;
  if(activeTool==='pan'){
   if(v.size===1)return;
   const r=e.currentTarget.getBoundingClientRect();e.currentTarget.setPointerCapture(e.pointerId);
   drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,view:v,width:r.width,height:r.height};setDragging(true);return;
  }
  if(!canEdit)return;
  const point=boardPoint(v,relative(e));setError('');
  if(activeTool==='party'){if(armed)deploy(armed,point);return;}
  if(activeTool==='select'){
   const id=(e.target as Element).closest('[data-annotation-id]')?.getAttribute('data-annotation-id');
   const existing=annotations.find(a=>a.id===id);setSelection(existing?.id??null);setArmed('');
   if(!existing)return;
   e.currentTarget.setPointerCapture(e.pointerId);
   gesture.current={id:e.pointerId,field,origin:point,view:v,annotation:existing,moving:true};setPreview(existing);return;
  }
  if(annotations.length>=MAX_ANNOTATIONS){setError('Annotation limit reached. Delete an annotation before adding another.');return;}
  const base={id:crypto.randomUUID(),color,width};
  if(activeTool==='text'||activeTool==='marker'){
   const text=labelText(label)||(activeTool==='marker'?'Marker':'');
   if(!text){setError('Enter label text before placing it.');return;}
   add({...base,kind:activeTool,at:point,text});return;
  }
  const annotation:Annotation=activeTool==='pen'?{...base,kind:'pen',points:[point]}:{...base,kind:activeTool,start:point,end:point};
  e.currentTarget.setPointerCapture(e.pointerId);
  gesture.current={id:e.pointerId,field,origin:point,view:v,annotation,moving:false};setPreview(annotation);
 }
 function evolve(g:DrawingGesture,p:Point):Annotation{
  if(g.moving)return translate(g.annotation,p.x-g.origin.x,p.y-g.origin.y);
  const a=g.annotation;
  if(a.kind==='pen'){const next={...a,points:addPoint(a.points,p)};g.annotation=next;return next;}
  return 'end' in a?{...a,end:p}:a;
 }
 function move(e:PointerEvent<SVGSVGElement>){
  const d=drag.current,g=gesture.current;
  if(g?.id===e.pointerId&&g.field===field){setPreview(evolve(g,boardPoint(g.view,relative(e))));setCursor(null);}
  else if(d?.id===e.pointerId){update(field,{view:panViewport(d.view,(d.x-e.clientX)/Math.max(1,d.width),(d.y-e.clientY)/Math.max(1,d.height))});setCursor(null);}
  else if(!d&&!g)setCursor(boardPoint(v,relative(e)));
 }
 function finish(e:PointerEvent<SVGSVGElement>,apply:boolean){
  const g=gesture.current,d=drag.current;
  if(g?.id===e.pointerId){
   if(apply&&canEdit&&g.field===field){
    const p=boardPoint(g.view,relative(e)),a=evolve(g,p);
    if(g.moving){if(Math.hypot(p.x-g.origin.x,p.y-g.origin.y)>.0008)editHistory(h=>commit(h,h.present.map(old=>old.id===a.id?a:old)));}
    else add(a);
   }
   gesture.current=null;setPreview(null);
  }else if(d?.id===e.pointerId){drag.current=null;setDragging(false);}
  else return;
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 }
 function keyboard(e:KeyboardEvent<SVGSVGElement>){
  if(e.key==='Escape'){e.preventDefault();cancelGesture();setSelection(null);setArmed('');if(tool==='party')setTool('select');return;}
  if(locked)return;
  if(canEdit&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();historyStep(e.shiftKey?'redo':'undo');return;}
  if(canEdit&&(e.key==='Delete'||e.key==='Backspace')&&selected){e.preventDefault();remove();return;}
  const moves:Record<string,[number,number]>={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,-.15],ArrowDown:[0,.15]};
  if(moves[e.key]){e.preventDefault();if(activeTool==='select'&&selected)nudge(moves[e.key][0]/10,moves[e.key][1]/10);else pan(...moves[e.key]);}
  else if(e.key==='+'||e.key==='='){e.preventDefault();zoom(1.25);}
  else if(e.key==='-'){e.preventDefault();zoom(.8);}
  else if(e.key==='Home'){e.preventDefault();update(field,{view:fullViewport()});setCursor(null);}
 }
 async function load(file:File|undefined){
  if(!file||busy)return;
  const target=field,expected=MAPS[target];setBusy(target);setError('');setNotice('');
  try{
   if(file.size!==expected.bytes)throw Error('Choose the supplied map '+expected.id+' WebP copy (exact file).');
   const image=await verifyImage(target,await file.arrayBuffer());
   if(alive.current){update(target,{image,mapMode:'local'});setNotice(expected.label+' loaded locally.');}
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:'Unable to load map.');}
  finally{if(alive.current){setBusy(null);if(input.current)input.current.value='';}}
 }
 const center=boardPoint(v,{x:.5,y:.5});
 return <section className="tactical-board" aria-label="Battlefield tactical whiteboard">
  <header className="phase-header"><span className="roster-eyebrow">GUILD COMMAND CENTER / STRATEGIC COMMAND</span><h1>Tactical Whiteboard</h1><p>Draw and annotate Main and Sub battlefield strategies.</p><div className="tactical-toolbar"><button type="button" disabled={locked||busy!==null} onClick={()=>{cancelGesture();setBriefing(true);}}>Open commander briefing</button></div></header>
  <section className="roster-card"><TacticalStrategyPanel items={strategyItems} offset={strategyOffset} hasMore={strategyMore} chosen={strategyChosen} onChoose={setStrategyChosen} onList={offset=>void refreshStrategies(offset)} onOpen={(id,version)=>void openStrategy(id,version)} saved={saved} name={strategyName} context={context} onName={setStrategyName} onContext={setContext} onSave={copy=>void persistStrategy(copy)} onNew={newStrategy} dirty={dirty} busy={strategyBusy} locked={locked} canEdit={canEdit} sourceCurrent={usableSource} points={pointCount(payload)} error={strategyError} notice={strategyNotice}/></section>
  {briefing&&<TacticalBriefing draft={payload} images={{MAIN:displayImage('MAIN'),SUB:displayImage('SUB')}} formation={plan} initialField={field} saved={saved} dirty={dirty} sourceCurrent={usableSource} canEdit={canEdit} onClose={()=>setBriefing(false)}/>}
  <section className="roster-card tactical-panel">
   <div className="roster-card-title"><div><h2>{map.label}</h2><p>Map {map.id} · {displayedImage?(board.mapMode==='default'?'Verified default map':'Verified local map copy'):'Neutral grid preview'}</p></div><span className="tactical-local">{dirty?'Unsaved changes':saved?'Saved revision '+saved.version:'Local draft'}</span></div>
   <div className="member-performance-tabs" role="group" aria-label="Battlefield"><button type="button" aria-pressed={field==='MAIN'} onClick={()=>switchField('MAIN')}>Main battlefield</button><button type="button" aria-pressed={field==='SUB'} onClick={()=>switchField('SUB')}>Sub battlefield</button></div>
   {canEdit&&<><div className="tactical-toolbar tactical-drawing-tools" role="group" aria-label="Drawing tools">{tools.map(t=><button key={t.id} type="button" disabled={locked} aria-pressed={activeTool===t.id} onClick={()=>changeTool(t.id)}>{t.name}</button>)}</div>
   <div className="tactical-toolbar" role="group" aria-label="Drawing options">
    <label>Color <select value={color} disabled={locked} onChange={e=>setColor(e.target.value as Ink)}>{COLORS.map((c,i)=><option key={c} value={c}>{['Gold','Red','Blue','Green','White'][i]}</option>)}</select></label>
    <span className="tactical-swatch" aria-hidden="true" style={{background:color}}/>
    <label>Stroke <select value={width} disabled={locked} onChange={e=>setWidth(Number(e.target.value) as InkWidth)}>{WIDTHS.map((w,i)=><option key={w} value={w}>{['Thin','Medium','Thick'][i]}</option>)}</select></label>
    {(activeTool==='text'||activeTool==='marker')&&<label>Label <input value={label} maxLength={MAX_LABEL} disabled={locked} onChange={e=>setLabel(e.target.value)} placeholder={activeTool==='marker'?'Marker':'Enter text'}/></label>}
    <button type="button" disabled={locked||!history.past.length} onClick={()=>historyStep('undo')}>Undo</button><button type="button" disabled={locked||!history.future.length} onClick={()=>historyStep('redo')}>Redo</button><button type="button" disabled={locked||!selected} onClick={remove}>Delete selected</button><button type="button" disabled={locked||!annotations.length} onClick={clear}>Clear board</button>
   </div><p className="roster-note">{activeTool==='party'?'Click the battlefield to place your selected party.':activeTool==='pan'?'Zoom in, then drag the board.':activeTool==='select'?'Select an annotation and drag to move it. Arrow keys nudge the selected annotation.':activeTool==='text'||activeTool==='marker'?'Enter a label and click its location.':'Drag on the battlefield to draw.'} · {annotations.length}/{MAX_ANNOTATIONS} board objects</p></>}
   {!canEdit&&<p className="roster-note">Clerk view: formation and map exploration only. Drawing and deployment are reserved for officers.</p>}
   <div className="tactical-toolbar" role="group" aria-label="Board navigation">
    <button type="button" aria-pressed={board.grid} disabled={strategyBusy} onClick={()=>update(field,{grid:!board.grid})}>{board.grid?'Grid on':'Grid off'}</button>
    <button type="button" onClick={()=>zoom(.8)} disabled={v.size===1} aria-label="Zoom out">−</button><span className="tactical-zoom">{Math.round(100/v.size)}%</span><button type="button" onClick={()=>zoom(1.25)} disabled={v.size<=.125} aria-label="Zoom in">+</button>
    <button type="button" onClick={()=>pan(-.2,0)} disabled={v.x<=0} aria-label="Pan left">←</button><button type="button" onClick={()=>pan(0,-.2)} disabled={v.y<=0} aria-label="Pan up">↑</button><button type="button" onClick={()=>pan(0,.2)} disabled={v.y>=1-v.size} aria-label="Pan down">↓</button><button type="button" onClick={()=>pan(.2,0)} disabled={v.x>=1-v.size} aria-label="Pan right">→</button>
    <button type="button" disabled={locked} onClick={()=>{update(field,{view:fullViewport()});setCursor(null);}}>Reset view</button>
   </div>
   <div className="tactical-layout"><div className="tactical-map-wrap">
    <svg key={field} className={'tactical-map '+(v.size<1?'is-zoomed ':'')+(dragging?'is-panning ':'')+(activeTool!=='pan'?'is-drawing':'')} viewBox={v.x+' '+v.y+' '+v.size+' '+v.size} tabIndex={0} aria-label={map.label+' interactive map. Arrow keys pan or nudge selected annotation, plus and minus zoom, Home resets, Escape cancels.'} role="group" onKeyDown={keyboard} onPointerDown={start} onPointerMove={move} onPointerUp={e=>finish(e,true)} onPointerCancel={e=>finish(e,false)} onLostPointerCapture={e=>finish(e,false)} onPointerLeave={()=>setCursor(null)} onDragOver={e=>{if(nativeDrag.current&&canEdit&&!locked){e.preventDefault();e.dataTransfer.dropEffect='move';}}} onDrop={dropParty}>
     <defs><pattern id={patternId} width={1/GRID_SIZE} height={1/GRID_SIZE} patternUnits="userSpaceOnUse"><path d={`M ${1/GRID_SIZE} 0 H 0 V ${1/GRID_SIZE}`} fill="none" stroke="#e2e8f0" strokeOpacity=".75" strokeWidth=".0013"/></pattern></defs>
     <rect width={1} height={1} fill="#162333"/>
     {displayedImage&&<image href={displayedImage} x={0} y={0} width={1} height={1} preserveAspectRatio="xMidYMid meet" pointerEvents="none"/>}
     {board.grid&&<g pointerEvents="none"><rect width={1} height={1} fill={`url(#${patternId})`}/>{Array.from({length:GRID_SIZE},(_,i)=><g key={i} fontSize=".017" fontWeight="600" fill="#fff" stroke="#111827" strokeWidth=".003" paintOrder="stroke" textAnchor="middle"><text x={(i+.5)/GRID_SIZE} y=".021">{String.fromCharCode(65+i)}</text><text x=".019" y={(i+.6)/GRID_SIZE}>{i+1}</text></g>)}</g>}
     {annotations.filter(a=>a.kind!=='party'&&preview?.id!==a.id).map(a=>renderAnnotation(a,activeTool==='select'))}
     {annotations.filter(a=>a.kind==='party'&&preview?.id!==a.id).map(a=>renderAnnotation(a,activeTool==='select'))}
     {preview&&renderAnnotation(preview,false)}
    </svg>
    <div className="tactical-coordinate"><span>Center {gridCell(center)}</span><span>{cursor?'Pointer '+gridCell(cursor)+' · '+(cursor.x*100).toFixed(1)+'%, '+(cursor.y*100).toFixed(1)+'%':'Normalized map coordinates · origin top left'}</span></div>
   </div><aside className="tactical-info"><TacticalFormationPanel plans={plans} truncated={plansTruncated} plan={plan} requested={requested} sourceLocked={!canEdit&&!!saved} onRequest={setRequested} onLoad={()=>void loadPlan()} onRefresh={()=>void refreshPlans()} busy={planBusy} error={planError} field={field} items={annotations} members={members} armed={armed} selected={selected?.kind==='party'?selected.partyId:null} canEdit={canEdit} locked={locked} onArm={arm} onDrag={beginNativeDrag} onDragEnd={()=>{nativeDrag.current=null;}} onCenter={id=>deploy(id,center)} onSelect={selectToken}/>{canEdit&&<><h3>Annotations</h3><label className="tactical-file-label">Select annotation<select value={selected?.id??''} disabled={locked} onChange={e=>{changeTool('select');setSelection(e.target.value||null);}}><option value="">None selected</option>{annotations.map(a=><option key={a.id} value={a.id}>{displayName(a)}</option>)}</select></label>{selected&&<div className="tactical-toolbar" aria-label="Move selected annotation"><button type="button" disabled={locked} onClick={()=>nudge(-.01,0)} aria-label="Move annotation left">←</button><button type="button" disabled={locked} onClick={()=>nudge(0,-.01)} aria-label="Move annotation up">↑</button><button type="button" disabled={locked} onClick={()=>nudge(0,.01)} aria-label="Move annotation down">↓</button><button type="button" disabled={locked} onClick={()=>nudge(.01,0)} aria-label="Move annotation right">→</button></div>}</>}<h3>Map source</h3><p>Default map {map.id} loads automatically when installed by the operator. Local verified copies remain available as a fallback.</p><p role="status">{mapStatus[field]}</p><button type="button" disabled={busy!==null} onClick={()=>{update(field,{mapMode:'default'});setMapReload(n=>n+1);setNotice('');}}>Use / retry default map</button><label className="tactical-file-label">Load local map<input ref={input} type="file" accept=".webp,image/webp" disabled={busy!==null} onChange={e=>void load(e.target.files?.[0])}/></label>
   <button type="button" disabled={board.mapMode==='neutral'||busy!==null} onClick={()=>{update(field,{image:null,mapMode:'neutral'});setNotice('Neutral background selected.');}}>Use neutral grid</button>
   {busy&&<p role="status">Verifying local map…</p>}{notice&&<p role="status">{notice}</p>}{error&&<p className="phase-error" role="alert">{error}</p>}
   <h3>Navigation</h3><p>Choose Pan, zoom in and drag, or use the directional controls. Main and Sub retain independent viewports and annotation histories while this workspace is open.</p>
   <p>Grid A–P / 1–16 is a planning reference only, not an official game coordinate system. No assumed spawn side, objectives or lanes.</p>
   <p className="roster-note">Party placements reference the loaded formation version. Save explicitly to retain both boards; map artwork is not stored in strategy revisions. Unsaved changes are discarded when leaving.</p></aside></div>
  </section>
 </section>;
}
