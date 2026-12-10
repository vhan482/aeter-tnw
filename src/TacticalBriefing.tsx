import {useEffect,useId,useRef,useState} from 'react';
import {TacticalAnnotation} from './TacticalAnnotations';
import {TacticalPartyToken} from './TacticalPartyToken';
import {fieldParties,type Formation} from './lib/tactical-parties';
import {MAPS,GRID_SIZE,type Battlefield} from './lib/tactical-viewport';
import type {StrategyDraft} from './lib/tactical-strategies';
import {visibleObjects,revisionLabel,canExportBriefing,exportFilename,layerLabel,type BriefingLayers} from './lib/tactical-briefing';

type Props={draft:StrategyDraft;images:Record<Battlefield,string|null>;formation:Formation|null;initialField:Battlefield;saved:{version:number;latestVersion:number}|null;dirty:boolean;sourceCurrent:boolean;canEdit:boolean;onClose:()=>void};
const NS='http://www.w3.org/2000/svg';
/** Only locally rendered vector nodes are serialized. Artwork is never exported. */
async function exportNeutralPng(diagram:SVGSVGElement,lines:string[],filename:string,stillActive:()=>boolean){
 const copy=diagram.cloneNode(true) as SVGSVGElement;
 copy.querySelectorAll('image').forEach(n=>n.remove());
 // Fail closed if a future renderer introduces executable or linked content.
 const allowed=new Set(['svg','g','defs','pattern','path','rect','line','polygon','ellipse','circle','text','title']);
 for(const node of [copy,...Array.from(copy.querySelectorAll('*'))]){
  if(!allowed.has(node.localName))throw Error('Unsupported diagram content; export stopped.');
  for(const attr of Array.from(node.attributes)){
   if(/^on/i.test(attr.name)||/href|src|style/i.test(attr.name)||(/url\(/i.test(attr.value)&&!/^url\(#[a-zA-Z0-9_-]+\)$/.test(attr.value)))throw Error('Linked diagram content; export stopped.');
  }
 }
 const root=document.createElementNS(NS,'svg');root.setAttribute('width','1240');root.setAttribute('height','1420');root.setAttribute('viewBox','0 0 1240 1420');root.setAttribute('font-family','sans-serif');
 const bg=document.createElementNS(NS,'rect');bg.setAttribute('width','1240');bg.setAttribute('height','1420');bg.setAttribute('fill','#111a29');root.append(bg);
 lines.forEach((line,i)=>{
  const text=document.createElementNS(NS,'text');text.setAttribute('x','20');text.setAttribute('y',String(30+i*27));text.setAttribute('font-size',i===0?'24':'18');text.setAttribute('fill',i===0?'#e5c27c':'#e2e8f0');text.textContent=Array.from(line).slice(0,105).join('');root.append(text);
 });
 copy.removeAttribute('class');copy.removeAttribute('aria-label');copy.setAttribute('x','20');copy.setAttribute('y','148');copy.setAttribute('width','1200');copy.setAttribute('height','1200');root.append(copy);
 const footer=document.createElementNS(NS,'text');footer.setAttribute('x','20');footer.setAttribute('y','1380');footer.setAttribute('fill','#e5c27c');footer.setAttribute('font-size','18');footer.textContent='PRIVATE GUILD BRIEFING | Neutral diagram — game artwork omitted';root.append(footer);
 const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(root));await img.decode();
 const canvas=document.createElement('canvas');canvas.width=1240;canvas.height=1420;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image export is unavailable in this browser.');
 ctx.drawImage(img,0,0);
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG generation failed')),'image/png'));
 if(!stillActive())return;
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function TacticalBriefing(p:Props){
 const dialog=useRef<HTMLDialogElement>(null),diagram=useRef<SVGSVGElement>(null),closeButton=useRef<HTMLButtonElement>(null),active=useRef(false);
 const [field,setField]=useState(p.initialField),[layers,setLayers]=useState<BriefingLayers>({grid:p.draft.boards[p.initialField].grid,drawings:true,parties:true,artwork:true});
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[exporting,setExporting]=useState(false);
 const pattern='briefing-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
 useEffect(()=>{const d=dialog.current;if(!d)return;active.current=true;d.showModal();closeButton.current?.focus();return()=>{active.current=false;if(document.fullscreenElement===d)void document.exitFullscreen().catch(()=>undefined);if(d.open)d.close();};},[]);
 const board=p.draft.boards[field],map=MAPS[field],items=visibleObjects(board.objects,layers),parties=fieldParties(p.formation,field),byId=new Map(parties.map(t=>[t.id,t]));
 const placed=board.objects.filter(a=>a.kind==='party').length,annotationCount=board.objects.length-placed;
 const revision=revisionLabel(p.saved,p.dirty);
 function switchField(next:Battlefield){setField(next);setLayers(old=>({...old,grid:p.draft.boards[next].grid}));setError('');setNotice('');}
 function toggle(key:keyof BriefingLayers){setLayers(old=>({...old,[key]:!old[key]}));setNotice('');}
 async function fullscreen(){
  try{if(document.fullscreenElement===dialog.current)await document.exitFullscreen();else if(dialog.current?.requestFullscreen)await dialog.current.requestFullscreen();else throw Error('Browser fullscreen is unavailable. The briefing already fills the viewport.');}
  catch{setError('Browser fullscreen unavailable. The briefing already fills the viewport.');}
 }
 async function download(){
  if(exporting||!canExportBriefing(p.canEdit,p.saved,p.dirty)||!p.saved||!diagram.current)return;
  if(!window.confirm('Export the visible layers as a neutral PNG? Game artwork will be omitted. Review annotations and share only with authorized guild recipients.'))return;
  setExporting(true);setError('');setNotice('');
  try{
   await exportNeutralPng(diagram.current,[p.draft.name||'Untitled strategy',map.label+' / '+map.id+' | '+revision,p.formation?'Formation '+p.formation.name+' v'+p.formation.version:'Drawing-only strategy',p.sourceCurrent?'Source not flagged stale at load':'Historical / stale formation source',layerLabel(layers)],exportFilename(p.draft.name,field,p.saved.version),()=>active.current);
   if(active.current)setNotice('Neutral PNG generated. No game artwork or member list included.');
  }catch(e){if(active.current)setError(e instanceof Error?e.message:'Unable to export briefing');}
  finally{if(active.current)setExporting(false);}
 }
 return <dialog ref={dialog} className="tactical-briefing" aria-labelledby="tactical-briefing-title" onCancel={e=>{e.preventDefault();if(!exporting)p.onClose();}}>
  <div className="tactical-briefing-shell">
   <header><div><span className="roster-eyebrow">AETERNUM / PRIVATE COMMANDER BRIEFING</span><h2 id="tactical-briefing-title">{p.draft.name||'Untitled strategy'}</h2><p>{revision} · Read-only presentation</p></div><button ref={closeButton} type="button" disabled={exporting} onClick={p.onClose}>Close briefing</button></header>
   <div className="tactical-toolbar" role="group" aria-label="Briefing battlefield"><button type="button" disabled={exporting} aria-pressed={field==='MAIN'} onClick={()=>switchField('MAIN')}>Main battlefield</button><button type="button" disabled={exporting} aria-pressed={field==='SUB'} onClick={()=>switchField('SUB')}>Sub battlefield</button><button type="button" onClick={()=>void fullscreen()}>Toggle fullscreen</button></div>
   <div className="tactical-toolbar" role="group" aria-label="Visible briefing layers">{(['grid','drawings','parties','artwork'] as const).map(key=><button key={key} type="button" disabled={exporting} aria-pressed={layers[key]} onClick={()=>toggle(key)}>{key==='artwork'?'Local map':key==='grid'?'Grid':key==='drawings'?'Drawings':'Party tokens'}: {layers[key]?'on':'off'}</button>)}</div>
   <p className="tactical-briefing-status">{map.label} · {placed}/{parties.length} parties placed · {annotationCount} annotations · {layers.artwork&&p.images[field]?'Local verified map':(layers.grid?'Neutral planning grid':'Neutral background')}</p>
   {!p.sourceCurrent&&<p className="phase-error" role="status">Formation source changed or was archived. Historical assignments are shown; do not treat them as the current roster.</p>}
   {p.saved&&p.saved.version<p.saved.latestVersion&&<p role="status">Historical revision: a newer revision was known when this strategy was opened.</p>}
   <div className="tactical-briefing-layout">
    <svg ref={diagram} className="tactical-briefing-map" viewBox="0 0 1 1" role="img" aria-label={map.label+' tactical briefing diagram'} fontFamily="sans-serif">
     <defs><pattern id={pattern} width={1/GRID_SIZE} height={1/GRID_SIZE} patternUnits="userSpaceOnUse"><path d={`M ${1/GRID_SIZE} 0 H 0 V ${1/GRID_SIZE}`} fill="none" stroke="#e2e8f0" strokeOpacity=".6" strokeWidth=".0013"/></pattern></defs>
     <rect width={1} height={1} fill="#162333"/>
     {layers.artwork&&p.images[field]&&<image href={p.images[field]!} width={1} height={1} preserveAspectRatio="xMidYMid meet"/>}
     {layers.grid&&<g><rect width={1} height={1} fill={`url(#${pattern})`}/>{Array.from({length:GRID_SIZE},(_,i)=><g key={i} fontSize=".017" fontWeight="600" fill="#fff" stroke="#111827" strokeWidth=".003" paintOrder="stroke" textAnchor="middle"><text x={(i+.5)/GRID_SIZE} y=".021">{String.fromCharCode(65+i)}</text><text x=".019" y={(i+.6)/GRID_SIZE}>{i+1}</text></g>)}</g>}
     {items.filter(a=>a.kind!=='party').map(a=><TacticalAnnotation key={a.id} a={a}/>)}
     {items.map(a=>a.kind==='party'?<TacticalPartyToken key={a.id} token={a} party={byId.get(a.partyId)} selected={false} interactive={false}/>:null)}
    </svg>
    <aside><h3>Briefing context</h3><p>{p.formation?p.formation.name+' · roster v'+p.formation.version:'No formation attached'}</p>{p.formation&&<p>Formation event: {p.formation.eventOn}</p>}{p.draft.context&&<p className="tactical-context">{p.draft.context}</p>}
     <h3>Deployment coverage</h3><p>{placed} of {parties.length} parties positioned. Placements are plans, not actual attendance.</p>
     <p>Layer toggles affect presentation only. All edits and saved revisions remain unchanged. Grid references are not official game coordinates.</p>
     {p.canEdit&&<><button type="button" disabled={exporting||!canExportBriefing(p.canEdit,p.saved,p.dirty)} onClick={()=>void download()}>{exporting?'Generating PNG…':'Export neutral PNG'}</button><p>Export requires a saved, unchanged revision. It includes visible drawings and party tokens on a neutral background, never game artwork or the separate member list. User-authored labels may contain private details.</p></>}
     {error&&<p className="phase-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    </aside>
   </div>
  </div>
 </dialog>;
}
