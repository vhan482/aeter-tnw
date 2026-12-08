import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {type RosterIdentity,readScreenshotWithNativeOcr,matchRosterIdentity} from './lib/mirror-ocr';
import {proposedRows,rowIssues,MAX_MIRROR_PAGES,MAX_MIRROR_BYTES,MAX_MIRROR_ROWS,type ReviewRow,type SavedRow} from './lib/mirror-batch';
import {MirrorMemberPicker} from './MirrorMemberPicker';
import {classifyReview,addEligibleSelection,reviewMatches,reviewScopes,type ReviewScope} from './lib/mirror-review-filters';
import {isFormer,membershipLabel,membershipAllowed,requestMembershipChange} from './lib/member-membership';
import {uploadMirrorEvidence} from './lib/mirror-evidence';
import {readMirrorSheet,downloadMirrorSheet,type MirrorSheetRow} from './lib/mirror-sheet';
import {readMirrorScreenshotWithTesseract,verifyMirrorScreenshot} from './lib/tesseract-reader';
type Source={id:number;file:File|null;hash:string;source:string;text:string;rows:ReviewRow[];status:string;sheet?:boolean};
type Props={sessionId:string;role:'GUILD_LEADER'|'OFFICER'|'CLERK';existing:SavedRow[];onExpired:()=>void;onSaved:()=>Promise<void>|void;onBusyChange?:(busy:boolean)=>void};
const base='/api/management/mirror-world';
const msg=(e:unknown)=>e instanceof Error?e.message:'Unable to process screenshot';
const title=(p:Source)=>p.file?.name??(p.source||'Manual transcription');
const PAGE_SIZE=25;
function cleanReference(s:string){return s.replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,255);}
async function fingerprint(file:File){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');}
export function MirrorOcrReview({sessionId,role,existing,onExpired,onSaved,onBusyChange}:Props){
 const [roster,setRoster]=useState<RosterIdentity[]>([]),[rosterReady,setRosterReady]=useState(false),[rosterReload,setRosterReload]=useState(0);
 const [sources,setSources]=useState<Source[]>([]),[activeId,setActiveId]=useState<number|null>(null),[url,setUrl]=useState('');
 const [ack,setAck]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[progress,setProgress]=useState(''),[enhance,setEnhance]=useState(true),[sourceFilter,setSourceFilter]=useState('all'),[page,setPage]=useState(0);
 const [hideFormer,setHideFormer]=useState(false),[hideSaved,setHideSaved]=useState(false),[scope,setScope]=useState<ReviewScope>('attention'),[query,setQuery]=useState(''),[pinned,setPinned]=useState(true);
 const nextId=useRef(1),nextManual=useRef(1),locked=useRef(false),alive=useRef(true),uploaded=useRef(new Map<number,{id:string;originalName:string}>());
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
   let current=true;setRosterReady(false);
   void fetch(base+'/roster-index?sessionId='+encodeURIComponent(sessionId),{credentials:'same-origin',cache:'no-store'}).then(async res=>{
     if(res.status===401)onExpired();if(!res.ok)throw Error('Could not load member and alias index');
     return res.json() as Promise<{members:RosterIdentity[];truncated?:boolean}>;
   }).then(data=>{if(current){setRoster(data.members);setRosterReady(true);if(data.truncated)setError('Member index is incomplete; only loaded identities can be selected.');}}).catch(e=>{if(current)setError(msg(e));});
   return()=>{current=false;};
 },[onExpired,rosterReload,sessionId]);
 const active=sources.find(p=>p.id===activeId)??null;
 useEffect(()=>{if(!active?.file){setUrl('');return;}const u=URL.createObjectURL(active.file);setUrl(u);return()=>URL.revokeObjectURL(u);},[active?.file]);
 const rows=useMemo(()=>sources.flatMap(p=>p.rows),[sources]);
 const byId=new Map(roster.map(m=>[m.id,m]));
 const eligible=(r:ReviewRow)=>membershipAllowed(byId.get(r.memberId),r.membershipReviewed);
 const formerCount=rows.filter(r=>isFormer(byId.get(r.memberId)?.memberStatus)).length;
 const approved=rows.filter(r=>r.selected);
 const flags=useMemo(()=>rowIssues(rows,existing),[rows,existing]);
 const selectedFlags=rowIssues(approved,existing);
 const issues=approved.filter(r=>!eligible(r)||(selectedFlags.get(r.key)?.length??0)>0||!sources.some(p=>p.id===r.pageId&&(p.file||cleanReference(p.source).length>=3)));
 const canSave=rosterReady&&!busy&&ack&&approved.length>0&&approved.length<=MAX_MIRROR_ROWS&&!issues.length;
 const sourceReady=(r:ReviewRow)=>sources.some(p=>p.id===r.pageId&&(p.file||cleanReference(p.source).length>=3));
 const states=classifyReview(rows,existing,byId,sourceReady);
 const scopeLabels:Record<ReviewScope,string>={attention:'Needs attention',all:'All candidates',ready:'Ready to review',unmatched:'Unmatched',ambiguous:'Ambiguous',membership:'Membership review',conflict:'Conflicts / overlaps',invalid:'Invalid / missing source',saved:'Already saved',selected:'Selected',unselected:'Unselected'};
 const counts=Object.fromEntries(reviewScopes.map(k=>[k,rows.filter(r=>states.get(r.key)?.[k]).length]));
 const visible=rows.filter(r=>states.get(r.key)?.[scope]&&(sourceFilter==='all'||String(r.pageId)===sourceFilter)&&(!hideFormer||!isFormer(byId.get(r.memberId)?.memberStatus))&&(!hideSaved||!states.get(r.key)?.saved)&&reviewMatches(r,byId.get(r.memberId),query));
 const hiddenSelected=approved.length-visible.filter(r=>r.selected).length;
 function chooseScope(value:ReviewScope){setScope(value);setPage(0);if(value==='saved')setHideSaved(false);if(value==='membership')setHideFormer(false);}

 const current=Math.min(page,Math.max(0,Math.ceil(visible.length/PAGE_SIZE)-1));
 const patch=(id:number,changes:Partial<Source>)=>{setSources(old=>old.map(p=>p.id===id?{...p,...changes}:p));setAck(false);};
 function patchRow(key:string,changes:Partial<ReviewRow>){setSources(old=>old.map(p=>({...p,rows:p.rows.map(r=>r.key===key?{...r,...changes}:r)})));setAck(false);}
 async function run(fn:()=>Promise<void>){
   if(locked.current)return;locked.current=true;setBusy(true);onBusyChange?.(true);setError('');setNotice('');
   try{await fn();}catch(e){if(alive.current)setError(msg(e));}finally{locked.current=false;if(alive.current){setBusy(false);setProgress('');onBusyChange?.(false);}}
 }
 async function markLeft(member:RosterIdentity){
   await run(async()=>{
     if(!await requestMembershipChange(member,'LEFT',onExpired))return;
     setSources(old=>old.map(p=>({...p,rows:p.rows.map(r=>r.memberId===member.id?{...r,selected:false,membershipReviewed:false}:r)})));
     setAck(false);setRosterReady(false);setRosterReload(v=>v+1);setNotice(member.characterName+' marked left; historical records are unchanged.');
   });
 }
 async function recheckMembership(){
   const res=await fetch(base+'/roster-index?sessionId='+encodeURIComponent(sessionId),{credentials:'same-origin',cache:'no-store'});
   if(res.status===401)onExpired();
   if(!res.ok)throw Error('Could not refresh membership before completing review');
   const data=await res.json() as {members:RosterIdentity[]};
   const latest=new Map(data.members.map(m=>[m.id,m]));
   setRoster(data.members);
   if(approved.some(r=>!membershipAllowed(latest.get(r.memberId),r.membershipReviewed)||latest.get(r.memberId)?.version!==byId.get(r.memberId)?.version)){
     setAck(false);
     setSources(old=>old.map(p=>({...p,rows:p.rows.map(r=>latest.get(r.memberId)?.version!==byId.get(r.memberId)?.version?{...r,selected:false,membershipReviewed:false}:r)})));
     throw Error('Membership changed during review. Review the updated member status and selections.');
   }
 }
 async function addFiles(files:File[]){
   await run(async()=>{
     const seen=new Set(sources.map(p=>p.hash).filter(Boolean)),added:Source[]=[];
     let bytes=sources.reduce((sum,p)=>sum+(p.file?.size??0),0),duplicate=0;const rejected:string[]=[];
     for(const file of files){
       if(!alive.current)return;
       try{verifyMirrorScreenshot(file);const hash=await fingerprint(file);
         if(seen.has(hash)){duplicate++;continue;}
         if(sources.length+added.length>=MAX_MIRROR_PAGES||bytes+file.size>MAX_MIRROR_BYTES)throw Error('Batch source limit reached');
         seen.add(hash);bytes+=file.size;added.push({id:nextId.current++,file,hash,source:'',text:'',rows:[],status:'Ready'});
       }catch(e){rejected.push(file.name+': '+msg(e));}
     }
     if(!alive.current)return;
     setSources(old=>[...old,...added]);setActiveId(old=>old??added[0]?.id??null);setAck(false);
     setNotice(added.length+' screenshot(s) added. '+duplicate+' exact duplicate(s) skipped.');
     if(rejected.length)setError(rejected.slice(0,5).join(' · ')+(rejected.length>5?' · More files rejected':''));
   });
 }
 async function addSheet(file:File){
   await run(async()=>{
     if(!rosterReady)throw Error('Load member index first');
     if(sources.length>=MAX_MIRROR_PAGES)throw Error('Batch source limit reached');
     const hash=await fingerprint(file);
     if(sources.some(p=>p.hash===hash))throw Error('Exact duplicate source already loaded');
     const imported=await readMirrorSheet(file,sessionId),id=nextId.current++;
     const candidates=imported.map((r,i):ReviewRow=>{
       const match=matchRosterIdentity(r.player,roster);
       const reference=r.sourceReference?r.sourceReference+' [via '+cleanReference(file.name)+' row '+(i+2)+']':cleanReference(file.name)+' row '+(i+2);
       if(reference.length>255)throw Error('Source reference too long in row '+(i+2)+'; shorten the source reference or file name');
       return {key:id+':'+i,pageId:id,name:r.player,memberId:match.memberId??'',rank:r.rank,damageRaw:r.damageRaw,selected:false,warnings:['Verify against original source; spreadsheet is not screenshot evidence'],matchStatus:match.status,sourceReference:reference};
     });
     if(!alive.current)return;
     setSources(old=>[...old,{id,file:null,hash,source:cleanReference(file.name),text:'',rows:candidates,status:candidates.length+' spreadsheet candidates',sheet:true}]);setActiveId(id);setScope('attention');setSourceFilter('all');setQuery('');setHideFormer(false);setHideSaved(false);setPage(0);setAck(false);setNotice('Imported '+candidates.length+' candidates. Review every selected value before saving.');
   });
 }
 async function exportSheet(format:'csv'|'xlsx'){
   if(!canSave)return;
   await run(async()=>{
     await recheckMembership();
     const data:MirrorSheetRow[]=approved.map(r=>{
       const p=sources.find(s=>s.id===r.pageId),m=roster.find(m=>m.id===r.memberId);
       const sourceReference=cleanReference(r.sourceReference??p?.file?.name??p?.source??'');
       if(!m||sourceReference.length<3)throw Error('Resolve member and source references before exporting');
       return {sessionId,player:m.characterName,rank:r.rank.trim(),damageRaw:r.damageRaw.trim(),sourceReference};
     });
     await downloadMirrorSheet(data,sessionId,format);setNotice('Exported '+data.length+' reviewed candidates. No server records were created.');
   });
 }
 function addText(){
   if(busy||sources.length>=MAX_MIRROR_PAGES)return;
   const id=nextId.current++;setSources(old=>[...old,{id,file:null,hash:'',source:'',text:'',rows:[],status:'Manual source'}]);setActiveId(id);setAck(false);
 }
 function remove(id:number){
   if(busy)return;const left=sources.filter(p=>p.id!==id);setSources(left);if(activeId===id)setActiveId(left[0]?.id??null);if(sourceFilter===String(id))setSourceFilter('all');uploaded.current.delete(id);setAck(false);setPage(0);
 }
 async function recognize(pages:Source[],native=false){
   await run(async()=>{
     if(!rosterReady)throw Error('Load the member index first');
     let success=0,failed=0;
     for(let i=0;i<pages.length;i++){
       const p=pages[i];if(!p.file||!alive.current)continue;
       setProgress('Reading screenshot '+(i+1)+' of '+pages.length+' · '+title(p));patch(p.id,{status:'Reading locally…'});
       try{
         const result=native?{text:await readScreenshotWithNativeOcr(p.file),candidates:undefined}:await readMirrorScreenshotWithTesseract(p.file,{enhanceContrast:enhance,onProgress:v=>{if(alive.current)setProgress('Screenshot '+(i+1)+'/'+pages.length+' · '+v+'%');}});
         if(!alive.current)return;
         const {text}=result;
         if(!text.trim()&&!result.candidates?.length)throw Error('No readable text');
         const candidates=proposedRows(p.id,text,roster,result.candidates);
         patch(p.id,{text,rows:candidates,status:candidates.length?candidates.length+' candidate rows':'No parsed rows — edit text or add manually'});success++;
       }catch(e){if(alive.current)patch(p.id,{status:'OCR failed: '+msg(e)});failed++;}
     }
     if(alive.current)setNotice(success+' screenshot(s) read; '+failed+' failed. Review candidate values against each source.');
   });
 }
 function parse(p:Source){
   const candidates=proposedRows(p.id,p.text,roster);patch(p.id,{rows:candidates,status:candidates.length+' candidate rows'});setNotice('Reparsed this source; selections for this page were cleared.');
 }
 function addManual(p:Source){patch(p.id,{rows:[...p.rows,{key:p.id+':manual:'+nextManual.current++,pageId:p.id,name:'Manual entry',memberId:'',rank:'',damageRaw:'',selected:false,warnings:['Verify against source'],matchStatus:'MANUAL'}]});setSourceFilter(String(p.id));setPage(Math.floor(p.rows.length/PAGE_SIZE));}
 function selectClean(filtered=false){
   if(!rosterReady||busy)return;
   const keys=addEligibleSelection(rows,existing,byId,sourceReady,filtered?new Set(visible.map(r=>r.key)):undefined);
   setSources(old=>old.map(p=>({...p,rows:p.rows.map(r=>({...r,selected:keys.has(r.key)}))})));
   setAck(false);setNotice('Added '+(keys.size-approved.length)+' eligible candidates; '+keys.size+' selected across the batch. Existing selections preserved. Identical overlaps can be included once, and unresolved conflicts still require review.');
 }
 async function commit(e:FormEvent){
   e.preventDefault();if(!canSave)return;
   await run(async()=>{
     await recheckMembership();
     const pages=sources.filter(p=>approved.some(r=>r.pageId===p.id));
     for(let i=0;i<pages.length;i++){
       const p=pages[i];if(!alive.current)return;
       if(p.file&&!uploaded.current.has(p.id)){setProgress('Uploading approved source '+(i+1)+'/'+pages.length);uploaded.current.set(p.id,await uploadMirrorEvidence(p.file,onExpired));}
     }
     if(!alive.current)return;
     const body={reviewed:true,rows:approved.map(r=>{
       const p=pages.find(s=>s.id===r.pageId)!;const evidence=uploaded.current.get(p.id);
       return {memberId:r.memberId,rank:r.rank.trim()?Number(r.rank):null,damageRaw:r.damageRaw.trim(),sourceReference:cleanReference(r.sourceReference??evidence?.originalName??p.source),evidenceUploadId:evidence?.id??null,reviewed:true,...(r.membershipReviewed?{membershipReviewed:true}:{})};
     })};
     setProgress('Saving reviewed rows atomically…');
     const res=await fetch(base+'/sessions/'+sessionId+'/results/batch',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
     if(res.status===401)onExpired();const result=await res.json().catch(()=>({})) as {created?:number;error?:string};
     if(!res.ok||typeof result.created!=='number')throw Error(result.error||'Reviewed batch was not saved');
     if(!alive.current)return;
     setSources([]);setActiveId(null);setSourceFilter('all');setPage(0);setAck(false);uploaded.current.clear();
     setNotice('Saved '+result.created+' reviewed results. Original image bytes remain private for 7 days.');
     try{await onSaved();}catch{setError('Results were saved, but leaderboard refresh failed. Reopen this session before further imports.');}
   });
 }
 const unread=sources.filter(p=>p.file&&!p.rows.length&&!p.text.trim());
 return <section className="roster-card mirror-ocr">
   <header className="mirror-ocr-header"><div><h2>Screenshot Extraction Studio</h2><p className="roster-note">Add all pages for this session, extract locally, reconcile overlaps and approve a single reviewed leaderboard. Structured English OCR is a proposal, not verification. Missing fields stay available for review.</p></div><span className="mirror-ocr-label">HUMAN REVIEW REQUIRED</span></header>
   {error&&<p role="alert" className="phase-error">{error}</p>}{notice&&<p role="status" className="phase-success">{notice}</p>}
   {!rosterReady&&<button type="button" disabled={busy} onClick={()=>setRosterReload(v=>v+1)}>Reload member index</button>}
   <div className="mirror-batch-controls"><label className="roster-field">Add leaderboard screenshots (PNG/JPEG/WebP, 5 MB each)<input type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const list=Array.from(e.target.files??[]);e.target.value='';if(list.length)void addFiles(list);}}/></label>
     <div className="mirror-actions"><button type="button" disabled={busy||sources.length>=MAX_MIRROR_PAGES} onClick={addText}>Add manual source</button><button type="button" className="roster-primary" disabled={busy||!rosterReady||!unread.length} onClick={()=>void recognize(unread)}>Read all unread screenshots ({unread.length})</button></div>
     <details><summary>Import reviewed CSV / XLSX</summary><p className="roster-note">Required: Player, Rank, Displayed Damage. Session ID and Source Reference are optional. Blank or omitted session IDs use the selected encounter; conflicting IDs are rejected. Confirm the encounter before saving. Original screenshots are not attached automatically.</p><label className="roster-field">Choose a spreadsheet (2 MiB max)<input type="file" accept=".csv,.xlsx" disabled={busy||!rosterReady} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void addSheet(f);}}/></label><button type="button" disabled={busy} onClick={()=>void run(()=>downloadMirrorSheet([],sessionId,'xlsx'))}>Download XLSX template</button></details>
     <label className="roster-check"><input type="checkbox" disabled={busy} checked={enhance} onChange={e=>setEnhance(e.target.checked)}/>Enhance contrast</label>
     <p className="roster-note">{sources.length}/{MAX_MIRROR_PAGES} sources · {(sources.reduce((s,p)=>s+(p.file?.size??0),0)/1024/1024).toFixed(1)} / 75 MiB · OCR runs sequentially in this browser. Only approved sources are uploaded.</p>
     {busy&&<p role="status" aria-live="polite">{progress||'Processing…'}</p>}
   </div>
   {!!sources.length&&<div className="mirror-batch-source-list">{sources.map(p=><div key={p.id} className="mirror-batch-source"><button type="button" aria-pressed={activeId===p.id} onClick={()=>setActiveId(p.id)}><strong>Page {p.id} · {title(p)}</strong><small>{p.status} · {p.rows.filter(r=>r.selected).length} selected</small></button><button type="button" disabled={busy} aria-label={'Remove page '+p.id} onClick={()=>remove(p.id)}>Remove</button></div>)}</div>}
   {active&&<div className="mirror-ocr-layout">
     <div className="mirror-ocr-input"><h3>Page {active.id} · source</h3>{url&&<a href={url} target="_blank" rel="noopener noreferrer"><img className="mirror-ocr-preview" src={url} alt={'Leaderboard source page '+active.id}/></a>}
       {active.sheet?<p className="roster-note">Spreadsheet source: {active.source}. Original source references appear beside each row. Verify against the original screenshots.</p>:active.file?<><button type="button" disabled={busy||!rosterReady||!!active.rows.length} onClick={()=>void recognize([active])}>Read this screenshot</button><button type="button" disabled={busy||!rosterReady||!!active.rows.length} onClick={()=>void recognize([active],true)}>Try native OCR</button></>:<label>Source reference<input maxLength={255} disabled={busy} value={active.source} onChange={e=>patch(active.id,{source:e.target.value})} placeholder="Original screenshot filename"/></label>}
       <p className="roster-note">Click the source image for a larger view. Match ranks, names and displayed units exactly.</p>
     </div>
     {!active.sheet&&<div className="mirror-ocr-input"><label>Detected / pasted text<textarea rows={8} maxLength={20000} disabled={busy} value={active.text} onChange={e=>patch(active.id,{text:e.target.value})} placeholder={'1 ExamplePlayer 18.8B\n2 AnotherPlayer 14.3B'}/></label>
       <button type="button" disabled={busy||!rosterReady||!active.text.trim()} onClick={()=>parse(active)}>Parse / replace this page's candidates</button><button type="button" disabled={busy||!rosterReady||active.rows.length>=MAX_MIRROR_ROWS} onClick={()=>addManual(active)}>Add manual row</button><button type="button" disabled={busy||!active.rows.length} onClick={()=>patch(active.id,{rows:[],status:'Candidates cleared'})}>Clear this page's candidates</button>
     </div>}
   </div>}
   {!!rows.length&&<form className="mirror-ocr-review" onSubmit={e=>void commit(e)}>
     <div className="mirror-review-toolbar" data-pinned={pinned}>
       <div className="roster-card-title"><div><h3>Resolve imported characters</h3><p>{rows.length} candidates · {approved.length} selected · {existing.length} saved in session</p></div><button type="button" aria-pressed={pinned} onClick={()=>setPinned(v=>!v)}>{pinned?'Pinned':'Unpinned'}</button></div>
       <div className="mirror-review-summary">{(['attention','ready','unmatched','conflict','membership','saved'] as const).map(k=><button type="button" key={k} disabled={busy} aria-pressed={scope===k} data-scope={k} onClick={()=>chooseScope(k)}><small>{scopeLabels[k]}</small><strong>{counts[k]}</strong></button>)}</div>
       <div className="mirror-review-fields"><label className="roster-field">Search character<input maxLength={128} value={query} disabled={busy} onChange={e=>{setQuery(e.target.value);setPage(0);}} placeholder="Imported name or matched member"/></label><label className="roster-field">Resolution status<select value={scope} disabled={busy} onChange={e=>chooseScope(e.target.value as ReviewScope)}>{reviewScopes.map(k=><option key={k} value={k}>{scopeLabels[k]} ({counts[k]})</option>)}</select></label><label className="roster-field">Source page<select value={sourceFilter} disabled={busy} onChange={e=>{setSourceFilter(e.target.value);setPage(0);}}><option value="all">All pages</option>{sources.map(p=><option key={p.id} value={p.id}>Page {p.id}</option>)}</select></label></div>
       <div className="mirror-actions mirror-review-toggles"><label className="roster-check"><input type="checkbox" checked={hideFormer} disabled={busy} onChange={e=>{setHideFormer(e.target.checked);setPage(0);}}/>Hide former members</label><label className="roster-check"><input type="checkbox" checked={hideSaved} disabled={busy} onChange={e=>{setHideSaved(e.target.checked);setPage(0);}}/>Hide already saved</label><button type="button" disabled={busy} onClick={()=>{setScope('all');setQuery('');setSourceFilter('all');setHideFormer(false);setHideSaved(false);setPage(0);}}>Reset filters</button></div>
       <div className="mirror-actions"><button type="button" disabled={busy||!rosterReady} onClick={()=>selectClean()}>Select all eligible</button><button type="button" disabled={busy||!rosterReady||!visible.length} onClick={()=>selectClean(true)}>Select eligible in filter</button><button type="button" disabled={busy||!approved.length} onClick={()=>{setSources(old=>old.map(p=>({...p,rows:p.rows.map(r=>({...r,selected:false}))})));setAck(false);}}>Clear all selections</button></div>
       <p className="mirror-review-count" aria-live="polite">Showing {visible.length}/{rows.length} · {approved.length} selected{hiddenSelected>0?' · '+hiddenSelected+' selected outside filter':''}{issues.length>0?' · '+issues.length+' selected need correction':''}</p>
     </div>
     <p className="roster-note">Counts can overlap. Ready means eligible for value review, not verified or saved. {formerCount} former-member observations require individual review before selection. Missing ranks stay unknown. Identical overlaps can be selected once; conflicting values require review.</p>
     {!visible.length&&<p className="roster-note">No candidates in this filter. Choose All candidates or Ready to review to inspect values before saving.</p>}
     <div className="mirror-ocr-scroll"><table><thead><tr><th>Include</th><th>Source</th><th>Read name</th><th>Match member</th><th>Rank</th><th>Displayed damage</th><th>Review flags</th></tr></thead><tbody>
       {visible.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE).map(r=><tr key={r.key} className={flags.get(r.key)?.length?'mirror-overlap-row':''}>
         <td><input type="checkbox" aria-label={'Include '+r.key} disabled={busy||!rosterReady||(!eligible(r)&&!r.selected)} checked={r.selected} onChange={e=>patchRow(r.key,{selected:e.target.checked})}/></td><td><button type="button" onClick={()=>setActiveId(r.pageId)}>Page {r.pageId}</button>{r.sourceReference&&<small>{r.sourceReference}</small>}</td>
         <td><strong>{r.name}</strong><small>{r.matchStatus==='MANUAL'?'Officer-selected / manual':r.matchStatus}</small><small className="mirror-resolution-state" data-ready={states.get(r.key)?.ready}>{states.get(r.key)?.saved?'Already saved':states.get(r.key)?.ready?'Ready to review':states.get(r.key)?.ambiguous?'Ambiguous identity':states.get(r.key)?.unmatched?'Unmatched':states.get(r.key)?.membership?'Membership review':states.get(r.key)?.conflict?'Conflict / overlap':'Invalid or missing source'}</small></td>
         <td><MirrorMemberPicker name={r.name} memberId={r.memberId} roster={roster} disabled={busy||!rosterReady} onChoose={id=>{if(id!==r.memberId)patchRow(r.key,{memberId:id,selected:false,membershipReviewed:false,matchStatus:id?'MANUAL':matchRosterIdentity(r.name,roster).status});}}/>{r.memberId&&<><small>{membershipLabel(byId.get(r.memberId)?.memberStatus)} · {byId.get(r.memberId)?.membershipEligibility==='excluded'?'Not eligible for this encounter':byId.get(r.memberId)?.membershipEligibility==='review'?'Historical membership needs confirmation':'Eligible for this encounter'}</small>{byId.get(r.memberId)?.membershipEligibility==='review'&&<label className="roster-check"><input type="checkbox" checked={!!r.membershipReviewed} disabled={busy||!rosterReady} onChange={e=>patchRow(r.key,{membershipReviewed:e.target.checked,selected:false})}/>Confirmed member at encounter from source</label>}{role!=='CLERK'&&byId.get(r.memberId)&&!isFormer(byId.get(r.memberId)?.memberStatus)&&<button type="button" disabled={busy||!rosterReady} onClick={()=>void markLeft(byId.get(r.memberId)!)}>Mark left guild</button>}</>}</td>
         <td><input aria-label={'Rank '+r.key} type="number" min={1} max={500} disabled={busy} value={r.rank} onChange={e=>patchRow(r.key,{rank:e.target.value})}/></td>
         <td><input aria-label={'Damage '+r.key} maxLength={32} disabled={busy} value={r.damageRaw} onChange={e=>patchRow(r.key,{damageRaw:e.target.value})}/></td>
         <td><small>{[...(flags.get(r.key)??[]),...r.warnings].join('; ')||'Review required'}</small></td>
       </tr>)}
     </tbody></table></div>
     <div className="mirror-actions"><button type="button" disabled={busy||current===0} onClick={()=>setPage(current-1)}>Previous</button><span>{visible.length?current*PAGE_SIZE+1:0}–{Math.min((current+1)*PAGE_SIZE,visible.length)} of {visible.length}</span><button type="button" disabled={busy||(current+1)*PAGE_SIZE>=visible.length} onClick={()=>setPage(current+1)}>Next</button></div>
     {!!issues.length&&<p role="alert" className="phase-error">{issues.length} selected row(s) have unresolved membership, identity, rank, damage or source conflicts. Correct or deselect them.</p>}
     {approved.length>MAX_MIRROR_ROWS&&<p className="phase-error">Select at most {MAX_MIRROR_ROWS} rows per save.</p>}
     <label className="mirror-review"><input type="checkbox" checked={ack} disabled={busy} onChange={e=>setAck(e.target.checked)}/>I reviewed all selected rows against their original source screenshots, confirmed this session and resolved overlaps.</label>
     <div className="mirror-actions"><button type="button" disabled={!canSave} onClick={()=>void exportSheet('csv')}>Export reviewed CSV</button><button type="button" disabled={!canSave} onClick={()=>void exportSheet('xlsx')}>Export reviewed XLSX</button></div>
     <button className="roster-primary" type="submit" disabled={!canSave}>{busy?'Processing…':'Save '+approved.length+' reviewed results'}</button>
     <p className="roster-note">Saved results are atomic; uploads are separate private evidence records (7-day retention). If an upload or save fails, keep this screen open and retry; successfully uploaded sources are reused.</p>
   </form>}
 </section>;
}
