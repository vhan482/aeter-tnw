import {useEffect,useRef,useState} from 'react';
import type {Draft,Field,PlannerMember} from './lib/strategic-roster';
import {fieldLabels} from './lib/strategic-roster';
import {publicationPages,publicationFilename,renderPublication} from './lib/roster-publication';
type Props={draft:Draft;version:number;people:Map<string,PlannerMember>;initialField:Field;allowedField?:Field;grSource:string;onClose:()=>void};
export function RosterPublication(p:Props){
 const dialog=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null),active=useRef(false);
 const [field,setField]=useState(p.initialField),[page,setPage]=useState(0),[includeGr,setIncludeGr]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const pages=publicationPages(p.draft,field),selected=pages[Math.min(page,pages.length-1)];
 useEffect(()=>{const d=dialog.current;if(!d)return;active.current=true;d.showModal();return()=>{active.current=false;if(d.open)d.close();};},[]);
 useEffect(()=>{
  setReady(false);setError('');
  try{if(!canvas.current)return;renderPublication(canvas.current,{draft:p.draft,version:p.version,people:p.people,page:selected,includeGr,grSource:p.grSource});setReady(true);}
  catch(e){setError(e instanceof Error?e.message:'Unable to render lineup');}
 },[p.draft,p.version,p.people,p.grSource,field,page,includeGr]);
 async function download(){
  if(!canvas.current||!ready||busy||!window.confirm('Download this reviewed roster page? Share only with intended guild recipients.'))return;
  setBusy(true);setError('');
  try{
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.current!.toBlob(b=>b?resolve(b):reject(Error('PNG generation failed')),'image/png'));
   if(!active.current)return;
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=publicationFilename(p.draft.name,field,p.version,selected.page);document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(e){if(active.current)setError(e instanceof Error?e.message:'Unable to download roster');}
  finally{if(active.current)setBusy(false);}
 }
 return <dialog ref={dialog} className="sr-publication" aria-labelledby="sr-publication-heading" onCancel={e=>{e.preventDefault();if(!busy)p.onClose();}}>
  <header><div><small>AETERNUM / ROSTER PUBLICATION</small><h2 id="sr-publication-heading">Review roster image</h2><p>{p.draft.name} · saved revision {p.version} · {p.draft.eventOn} (Manila)</p></div><button type="button" disabled={busy} onClick={p.onClose}>Close</button></header>
  <div className="sr-view-controls" role="group" aria-label="Publication battlefield">{(['MAIN','SUB','RESERVE'] as const).filter(f=>!p.allowedField||f===p.allowedField).map(f=><button type="button" key={f} disabled={busy} aria-pressed={field===f} onClick={()=>{if(field!==f||page!==0){setField(f);setPage(0);setReady(false);}}}>{fieldLabels[f]}</button>)}<label><input type="checkbox" checked={includeGr} disabled={busy} onChange={e=>{setReady(false);setIncludeGr(e.target.checked);}}/> Include GR</label></div>
  <div className="sr-view-controls"><button type="button" disabled={busy||page===0} onClick={()=>{setReady(false);setPage(n=>n-1);}}>Previous page</button><span>Page {selected.page} / {selected.total}</span><button type="button" disabled={busy||page+1>=pages.length} onClick={()=>{setReady(false);setPage(n=>n+1);}}>Next page</button><button type="button" disabled={busy||!ready} onClick={()=>void download()}>Download PNG</button></div>
  <p>Download each page you need. This is a planned lineup, not attendance confirmation. GR is optional and sourced from the loaded Dossier snapshot. No game icons, private notes or combat metrics are exported. Nothing is posted to Discord automatically.</p>
  {error&&<p role="alert" className="roster-error">{error}</p>}
  <canvas ref={canvas} hidden={!ready} role="img" aria-label={fieldLabels[field]+' roster preview page '+selected.page}/>
 </dialog>;
}
