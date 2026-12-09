import {useEffect,useMemo,useRef,useState} from 'react';
import {readLeagueExport,workbookAnomalies,resolveAnomalies,type AnomalyAction,lineup,exportHeaders,exportMetricLabel,type ExportRow,type ExportBattlefield} from './lib/league-export';
import './league-export-preview.css';
import { LeagueClassPerformance } from './LeagueClassPerformance';
import {whaleKey,type WhaleIdentity} from './lib/league-whales';
import {LeagueAnomalyReview} from './LeagueAnomalyReview';
import { LeaguePlayerReview } from './LeaguePlayerReview';
import {GuildAffiliation,LeagueJob,LeagueGuildComparison} from './LeagueGuildComparison';
import {guildSide} from './lib/league-guild-comparison';
import {LeagueNotableMentions} from './LeagueNotableMentions';
type Match={id:string;opponentGuild:string;occurredAt:string;stage:string|null;result:string|null};
type Saved={id:string;matchId:string;originalName:string;rowCount:number;createdAt:string;opponentGuild:string;occurredAt:string;stage:string|null;result:string|null;uploader:string|null;sha256:string;bytes:number;notes:string|null};
const root='/api/management/league';
const dateLabel=(value:string)=>new Date(value).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
export function LeagueExportPreview({matches,onExpired,onMatchCreated}:{matches:Match[];onExpired:()=>void;onMatchCreated:(match:Match)=>void}){
  const [source,setSource]=useState<File|null>(null);
  const [saved,setSaved]=useState<Saved|null>(null);
  const [whaleState,setWhaleState]=useState<{id:string;keys:Set<string>;ready:boolean;error:string}>({id:'',keys:new Set(),ready:false,error:''});
  const [whaleReload,setWhaleReload]=useState(0);
  const [excludeWhales,setExcludeWhales]=useState(false);
  const [excludeReviewWhales,setExcludeReviewWhales]=useState(true);
  const savedId=saved?.id??'';
  useEffect(()=>{
    let cancelled=false;
    setWhaleState({id:savedId,keys:new Set(),ready:false,error:''});
    if(!savedId)return;
    void fetch(root+'/workbooks/'+savedId+'/whales',{credentials:'same-origin',cache:'no-store'}).then(async response=>{
      if(response.status===401)onExpired();
      if(!response.ok)throw new Error('Unable to load whale tags');
      const data=await response.json() as {tags:WhaleIdentity[]};
      if(!cancelled)setWhaleState({id:savedId,keys:new Set(data.tags.map(whaleKey)),ready:true,error:''});
    }).catch(e=>{if(!cancelled)setWhaleState({id:savedId,keys:new Set(),ready:false,error:e instanceof Error?e.message:'Unable to load whale tags'});});
    return ()=>{cancelled=true;};
  },[savedId,whaleReload,onExpired]);
  const whaleReady=!!savedId&&whaleState.id===savedId&&whaleState.ready;
  const [history,setHistory]=useState<Saved[]>([]);
  const [historyLoading,setHistoryLoading]=useState(true);
  const [importOpen,setImportOpen]=useState(false),[analysisOpen,setAnalysisOpen]=useState(false);
  const autoOpened=useRef(false),lastSaved=useRef('');
  const [notice,setNotice]=useState('');
  const [offset,setOffset]=useState(0);
  const [more,setMore]=useState(false);
  const [historyError,setHistoryError]=useState('');
  const [matchId,setMatchId]=useState('');
  const [notes,setNotes]=useState('');
  const [matchDate,setMatchDate]=useState('');
  const [matchStage,setMatchStage]=useState('');
  const [matchResult,setMatchResult]=useState('');
  const [reviewed,setReviewed]=useState(false);
  const [anomaliesConfirmed,setAnomaliesConfirmed]=useState(false);
  const [saving,setSaving]=useState(false);
  const [rowPage,setRowPage]=useState(0);
  const [historyVersion,setHistoryVersion]=useState(0);
  const settingsRef=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    function outside(event:PointerEvent){
      const el=settingsRef.current;
      if(el?.open&&event.target instanceof Node&&!el.contains(event.target))el.open=false;
    }
    function escape(event:KeyboardEvent){
      const el=settingsRef.current;
      if(event.key==='Escape'&&el?.open){
        el.open=false;
        el.querySelector('summary')?.focus();
      }
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[]);
  async function request<T>(path:string,init:RequestInit={}):Promise<T>{
    const response=await fetch(root+path,{credentials:'same-origin',cache:'no-store',...init});
    if(response.status===401)onExpired();
    if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error||'Request failed ('+response.status+')');}
    return response.json() as Promise<T>;
  }
  useEffect(()=>{
    let cancelled=false;setHistoryError('');setHistoryLoading(true);
    void fetch(root+'/workbooks?offset='+offset,{credentials:'same-origin',cache:'no-store'}).then(async response=>{
      if(response.status===401)onExpired();
      if(!response.ok)throw new Error('Unable to load saved workbook history');
      const data=await response.json() as {workbooks:Saved[];hasMore:boolean};
      if(!cancelled){setHistory(data.workbooks);setMore(data.hasMore);if(!autoOpened.current&&data.workbooks.length){autoOpened.current=true;void openSaved(data.workbooks[0].id);}}
    }).catch(e=>{if(!cancelled)setHistoryError(e instanceof Error?e.message:'History unavailable');}).finally(()=>{if(!cancelled)setHistoryLoading(false);});
    return ()=>{cancelled=true;};
  },[offset,historyVersion,onExpired]);
  async function openSaved(id:string){
    autoOpened.current=true;setAnalysisOpen(false);setAnalysisTab('lineup');
    setBusy(true);setError('');setRows([]);setSource(null);setSaved(null);setFileName('');setReviewed(false);setAnomaliesConfirmed(false);setRowPage(0);
    try{
      const {workbook}=await request<{workbook:Saved&{rows:ExportRow[]}}>('/workbooks/'+id);
      const {rows:data,...record}=workbook;
      setRows(data);setSaved(record);lastSaved.current=record.id;setFileName(record.originalName);setHidden([]);setCustom([...new Set(data.map(r=>r.job))].sort());
    }catch(e){setError(e instanceof Error?e.message:'Unable to open workbook');}finally{setBusy(false);}
  }
  async function save(){
    if(!source||!reviewed||saving||busy||(!matchId&&!matchDate)||(anomalyCount>0&&!anomaliesConfirmed))return;
    setSaving(true);setError('');
    try{
      const context=matchId?{mode:'existing',matchId,notes}:{
        mode:'new',opponentGuild:opponent,occurredAt:new Date(matchDate+':00+08:00').toISOString(),
        stage:matchStage||null,result:matchResult||null,notes
      };
      const form=new FormData();form.append('workbook',source);form.append('reviewed','true');form.append('context',JSON.stringify({...context,decisions:Object.fromEntries(workbookAnomalies(rows).map(({key,anomaly})=>[key,anomaly.action]))}));
      const {workbook,match,opponentIntelligence}=await request<{workbook:Saved;match:Match;opponentIntelligence?:{status:'LINKED'|'ALREADY_LINKED'|'REVIEW_REQUIRED'}}>('/workbooks',{method:'POST',body:form});
      onMatchCreated(match);setNotes('');setMatchId('');setMatchDate('');setMatchStage('');setMatchResult('');
      setHistoryVersion(v=>v+1);setOffset(0);setImportOpen(false);setNotice(opponentIntelligence?.status==='REVIEW_REQUIRED'?'Match saved. Opponent guild identity needs review; no registry link was created.':'Match saved. Highlights and battle analysis are ready to review.');await openSaved(workbook.id);
    }catch(e){setError(e instanceof Error?e.message:'Unable to save workbook');}finally{setSaving(false);}
  }

  const [rows,setRows]=useState<ExportRow[]>([]);
  const anomalyCount=useMemo(()=>workbookAnomalies(rows).length,[rows]);
  function chooseAnomaly(key:string,action:AnomalyAction){
    setRows(old=>resolveAnomalies(old,{...Object.fromEntries(workbookAnomalies(old).map(item=>[item.key,item.anomaly.action])),[key]:action}));
    setAnomaliesConfirmed(false);setReviewed(false);
  }
  const [fileName,setFileName]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [pinned,setPinned]=useState(true);
  const [field,setField]=useState<ExportBattlefield|'ALL'>('MAIN');
  const [analysisTab,setAnalysisTab]=useState<'lineup'|'class'|'players'>('lineup');
  function chooseField(value:ExportBattlefield|'ALL'){setField(value);}
  const [mode,setMode]=useState<'count'|'share'>('count');
  const [sort,setSort]=useState('difference');
  const [hidden,setHidden]=useState<string[]>([]);
  const [custom,setCustom]=useState<string[]>([]);
  const [reverse,setReverse]=useState(false);
  const opponent=rows.find(r=>r.guild!=='Aeternum')?.guild??'Opponent';
  const result=useMemo(()=>lineup(rows,field,opponent),[rows,field,opponent]);
  const allClasses=useMemo(()=>[...new Set(rows.map(r=>r.job))].sort(),[rows]);
  function val(n:number,i:number){return mode==='count'?n:result.totals[i]?n/result.totals[i]*100:0;}
  function fmt(n:number,i:number){return mode==='count'?String(n):result.totals[i]?val(n,i).toFixed(1)+'%':'—';}
  const classes=result.classes.filter(r=>!hidden.includes(r.job)).sort((a,b)=>{
    const diff=(r:typeof a)=>Math.abs(val(r.own,0)-val(r.other,1));
    if(sort==='custom')return custom.indexOf(a.job)-custom.indexOf(b.job);
    if(sort==='own')return b.own-a.own||a.job.localeCompare(b.job);
    if(sort==='other')return b.other-a.other||a.job.localeCompare(b.job);
    if(sort==='name')return a.job.localeCompare(b.job);
    return diff(b)-diff(a)||a.job.localeCompare(b.job);
  });
  const max=Math.max(1,...classes.flatMap(r=>[val(r.own,0),val(r.other,1)]));
  async function load(file:File){
    if(source&&!window.confirm('Replace this unsaved match preview?'))return;
    autoOpened.current=true;setImportOpen(true);setAnalysisOpen(false);setNotice('');
    setBusy(true);setError('');setRows([]);setFileName('');setSource(null);setSaved(null);setReviewed(false);setAnomaliesConfirmed(false);setMatchId('');setNotes('');setMatchDate('');setMatchStage('');setMatchResult('');setRowPage(0);
    try{const data=await readLeagueExport(file);setRows(data);setSource(file);setFileName(file.name);setHidden([]);setCustom([...new Set(data.map(r=>r.job))].sort());}
    catch(e){setError(e instanceof Error?e.message:'Unable to read workbook');}
    finally{setBusy(false);}
  }
  function move(job:string,step:number){
    setSort('custom');setCustom(old=>{const a=[...old],i=a.indexOf(job),j=i+step;if(i>=0&&j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];return a;});
  }
  return <div className="league-export-preview league-dashboard">
    <section className="league-dashboard-history" aria-label="Choose a saved match">
      <div className="roster-card-title"><div><h2>Choose a battle</h2></div><button type="button" disabled={busy||saving||historyLoading} onClick={()=>setHistoryVersion(v=>v+1)}>Refresh</button></div>
      {historyError&&<p role="alert" className="phase-error">{historyError}</p>}
      {historyLoading&&<p role="status" className="roster-note">Loading match history…</p>}
      <div className="league-dashboard-match-controls">
        <label className="roster-field">Selected battle<select value={saved?.id??''} disabled={busy||saving||historyLoading||(!history.length&&!saved)} onChange={e=>{if(!e.target.value)return;if(source&&!window.confirm('Discard the unsaved match preview and open this saved battle?'))return;setImportOpen(false);setNotice('');void openSaved(e.target.value);}}>
          {!saved&&<option value="">{source?'Unsaved match preview':'Choose a saved battle'}</option>}
          {saved&&!history.some(m=>m.id===saved.id)&&<option value={saved.id}>vs {saved.opponentGuild} · {dateLabel(saved.occurredAt)}</option>}
          {history.map(m=><option key={m.id} value={m.id}>vs {m.opponentGuild} · {dateLabel(m.occurredAt)} · {m.result==='WIN'?'Victory':m.result==='LOSS'?'Defeat':m.result==='DRAW'?'Draw':'Result unknown'}</option>)}
        </select></label>
        <div className="league-dashboard-pages"><button type="button" disabled={offset===0||busy||saving||historyLoading} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Newer</button><button type="button" disabled={!more||busy||saving||historyLoading} onClick={()=>setOffset(v=>v+50)}>Older</button></div>
      </div>
      {!historyLoading&&!history.length&&!historyError&&<p className="roster-note">No saved matches on this page. Add match results below.</p>}
    </section>
    {busy&&<p role="status" className="roster-note">Loading battle data…</p>}
    {error&&!importOpen&&<p role="alert" className="roster-error">{error}</p>}
    {notice&&<p role="status" className="roster-success">{notice}</p>}
    {!!rows.length&&<div className="league-analysis-region" key={saved?.id??fileName}>
      <section className="league-analysis-toolbar" aria-label="Match summary">
        <div className="league-analysis-heading">
          <div className="league-analysis-identity">
            <span className="roster-eyebrow">MATCH ANALYSIS</span>
            <h2><span className="league-team-home">Aeternum</span> <span>vs</span> <span className="league-team-opponent">{opponent}</span></h2>
            <p className="league-analysis-meta">{saved?dateLabel(saved.occurredAt)+' (Manila)':'Unsaved match preview'} · {rows.length} battlefield entries{anomalyCount>0?' · '+anomalyCount+' unusual values':''}{saved?.stage&&saved.stage!=='OTHER'?' · '+saved.stage.toLowerCase().replace(/^./,s=>s.toUpperCase()):''}</p>
          </div>
          <div className="league-analysis-actions">
            <span className="league-match-result" data-result={saved?.result??'UNKNOWN'}>{saved?({WIN:'Victory',LOSS:'Defeat',DRAW:'Draw'}[saved.result as 'WIN'|'LOSS'|'DRAW']??'Result unknown'):'Local preview'}</span>
            {source&&<button type="button" disabled={saving||busy} onClick={()=>{if(!window.confirm('Discard this unsaved match preview?'))return;setRows([]);setFileName('');setHidden([]);setSource(null);setSaved(null);setReviewed(false);setImportOpen(false);if(lastSaved.current)void openSaved(lastSaved.current);else if(history[0])void openSaved(history[0].id);}}>Discard preview</button>}
          </div>
        </div>
        <div className="league-analysis-disclosures league-source-only">
          <details className="league-analysis-disclosure league-source-details">
            <summary>Match details & source{saved?.notes?' · Comments':''}</summary>
            <p className="roster-note">Workbook: {fileName} · {saved?'Saved/shared':'Local preview only'}.</p>
            {saved&&<>
              <p className="roster-note">Stage: {saved.stage||'Not specified'} · Uploaded by {saved.uploader||'Unknown'} on {dateLabel(saved.createdAt)}.</p>
              <a className="league-source-download" href={root+'/workbooks/'+saved.id+'/file'}>Download original file</a>
              <LeagueAnomalyReview key={saved.id} rows={rows} editable={false}/>
              {saved.notes&&<div className="league-saved-notes"><strong>Match comments</strong><p>{saved.notes}</p></div>}
      <details><summary>View original data rows ({rows.length})</summary>
        <p className="roster-note">Damage Taken corresponds to the original Endure column. Source workbook is unchanged.</p>
        <div className="league-merged-table"><table><thead><tr><th>Field</th>{exportHeaders.map(h=><th key={h}>{exportMetricLabel(h)}</th>)}</tr></thead><tbody>
        {rows.slice(rowPage*50,rowPage*50+50).map(r=><tr key={r.field+':'+r.row} data-guild-side={guildSide(r.guild,opponent)}><td>{r.field}</td><td><GuildAffiliation guild={r.guild} opponent={opponent}/></td><td>{r.player}</td><td><LeagueJob job={r.job}/></td>{exportHeaders.slice(3).map(h=><td key={h}>{r.metrics[h]===null?'—':r.metrics[h]?.toLocaleString('en-US')??'—'}{r.anomalies?.find(a=>a.metric===h)&&<small className="league-anomaly-marker">{r.anomalies.find(a=>a.metric===h)?.action==='recover'?'Estimate':'Excluded'}</small>}</td>)}</tr>)}
        </tbody></table></div>
        <div className="league-export-controls"><button type="button" disabled={rowPage===0} onClick={()=>setRowPage(v=>v-1)}>Previous rows</button><span>{rowPage*50+1}–{Math.min(rows.length,(rowPage+1)*50)} of {rows.length}</span><button type="button" disabled={(rowPage+1)*50>=rows.length} onClick={()=>setRowPage(v=>v+1)}>Next rows</button></div>
      </details>
            </>}
            {!saved&&<p className="roster-note">Review source rows in the import panel below before saving.</p>}
          </details>
        </div>
      </section>
      {saved&&<div className="league-dashboard-counts">{(['MAIN','SUB'] as const).map(f=>{const counts=lineup(rows,f,opponent).totals;return <div key={f}><small>{f==='MAIN'?'Main battlefield':'Sub battlefield'}</small><strong><span className="league-team-home">{counts[0]}</span> <span>vs</span> <span className="league-team-opponent">{counts[1]}</span></strong><small>Aeternum / {opponent}</small></div>;})}</div>}
      <div className="league-sticky-controls" data-pinned={pinned} aria-label="Battlefield and display filters">
        <div className="league-sticky-main">
        <div className="league-analysis-navigation">
          <div className="league-field-switch" role="group" aria-label="Battlefield">
            {([['MAIN','Main'],['SUB','Sub'],['ALL','Combined']] as const).map(([value,label])=><button key={value} type="button" aria-pressed={field===value} onClick={()=>chooseField(value)}>{label}</button>)}
          </div>
          <div className="league-analysis-quick-stats" aria-live="polite"><strong className="league-team-home">Aeternum {result.totals[0]}</strong><span>·</span><strong className="league-team-opponent">{opponent} {result.totals[1]}</strong><small>battlefield entries</small></div>
        </div>

          <button type="button" className="league-pin-toggle" aria-pressed={pinned} onClick={()=>setPinned(v=>!v)}>{pinned?'Pinned':'Unpinned'}</button>
          <details className="league-analysis-disclosure league-sticky-settings" ref={settingsRef}>
            <summary>Class display settings{hidden.length>0?' · '+hidden.length+' hidden':''}</summary>
            <div className="league-sticky-settings-body">
            <div className="league-export-controls">
              <label>Values<select value={mode} onChange={e=>setMode(e.target.value as 'count'|'share')}><option value="count">Player count</option><option value="share">Share of guild entries</option></select></label>
              <label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option value="difference">Largest difference</option><option value="own">Aeternum count</option><option value="other">Opponent count</option><option value="name">Alphabetical</option><option value="custom">Custom order</option></select></label>
              <button type="button" aria-pressed={reverse} onClick={()=>setReverse(v=>!v)}>Swap sides</button>
              <button type="button" onClick={()=>{setMode('count');setSort('difference');setHidden([]);setCustom([...allClasses]);setReverse(false);}}>Reset display</button>
            </div>
      <details><summary>Customize visible classes & order</summary>
        <div className="league-export-controls"><button type="button" onClick={()=>setHidden([])}>Show all</button><button type="button" onClick={()=>setHidden(allClasses)}>Hide all</button></div>
        {custom.map((job,i)=><div className="league-export-class" key={job}>
          <label><input type="checkbox" checked={!hidden.includes(job)} onChange={e=>setHidden(old=>e.target.checked?old.filter(v=>v!==job):[...old,job])}/>{job}</label>
          <button type="button" disabled={i===0} aria-label={'Move '+job+' up'} onClick={()=>move(job,-1)}>↑</button><button type="button" disabled={i===custom.length-1} aria-label={'Move '+job+' down'} onClick={()=>move(job,1)}>↓</button>
        </div>)}
      </details>
            <p className="roster-note">Shares use all entries, not just visible classes.</p>
            <button type="button" onClick={()=>{if(settingsRef.current){settingsRef.current.open=false;settingsRef.current.querySelector('summary')?.focus();}}}>Done</button>
          </div>
          </details>
        </div>
        {field==='ALL'&&<small className="league-sticky-combined">Combined counts are battlefield entries, not unique players.</small>}
      </div>
      {saved&&<LeagueGuildComparison rows={rows} field={field} opponent={opponent} onField={chooseField}/>}
      {saved&&<LeagueNotableMentions key={saved.id} rows={rows} opponent={opponent} field={field} onField={chooseField} whaleKeys={whaleReady?whaleState.keys:new Set<string>()} whaleReady={whaleReady} whaleError={whaleState.id===savedId?whaleState.error:''} onReloadWhales={()=>setWhaleReload(v=>v+1)}/>}
      <div className="league-dashboard-detail-toggle"><div><strong>Detailed battle analysis</strong><small>Compare class lineups, contribution metrics and individual players.</small></div><button type="button" aria-expanded={analysisOpen} aria-controls="league-detailed-analysis" onClick={()=>setAnalysisOpen(v=>!v)}>{analysisOpen?'Hide battle analysis':'View battle analysis'}</button></div>
      <div id="league-detailed-analysis" hidden={!analysisOpen}>
      <div className="member-performance-tabs league-analysis-tabs" role="group" aria-label="Battle analysis sections">{([["lineup","Class lineup"],["class","Class performance"],["players","Player performance"]] as const).map(([key,label])=><button type="button" key={key} aria-pressed={analysisTab===key} onClick={()=>setAnalysisTab(key)}>{label}</button>)}</div>
      <div hidden={analysisTab!=='lineup'}>
      <h3 className="league-lineup-title">Class lineup comparison</h3>
      <div className="league-export-grid league-export-heading"><strong className={reverse?"league-team-opponent":"league-team-home"}>{reverse?opponent:'Aeternum'} · {result.totals[reverse?1:0]}</strong><strong>Class</strong><strong className={reverse?"league-team-home":"league-team-opponent"}>{reverse?'Aeternum':opponent} · {result.totals[reverse?0:1]}</strong></div>
      {classes.map(r=>{
        const left=reverse?r.other:r.own,right=reverse?r.own:r.other,li=reverse?1:0,ri=reverse?0:1;
        return <div key={r.job} className="league-export-grid">
          <div className="league-export-left"><span>{fmt(left,li)}</span><div className="league-export-track"><div className={li===0?'league-export-own':'league-export-other'} style={{width:val(left,li)/max*100+'%'}}/></div></div>
          <div className="league-export-job"><strong><LeagueJob job={r.job}/></strong><small>{r.own===r.other?'Equal count':Math.abs(r.own-r.other)+' more '+(r.own>r.other?'Aeternum':opponent)}</small></div>
          <div><span>{fmt(right,ri)}</span><div className="league-export-track"><div className={ri===0?'league-export-own':'league-export-other'} style={{width:val(right,ri)/max*100+'%'}}/></div></div>
        </div>;
      })}
      {!classes.length&&<p>No visible classes in this battlefield.</p>}
      </div>
      <div hidden={analysisTab!=='class'}><LeagueClassPerformance rows={rows} field={field} opponent={opponent} visible={allClasses.filter(job=>!hidden.includes(job))} order={classes.map(r=>r.job)} reverse={reverse}/></div>
      <div hidden={analysisTab!=='players'}><LeaguePlayerReview key={(saved?.id??fileName)+':'+field} rows={rows} field={field} opponent={opponent} whaleKeys={whaleReady?whaleState.keys:new Set<string>()} whaleReady={whaleReady} whalePending={false} whaleError={whaleState.id===savedId?whaleState.error:''} savedWorkbook={!!saved} excludeWhales={excludeWhales&&whaleReady} onExcludeWhales={setExcludeWhales} excludeReviewWhales={excludeReviewWhales} onExcludeReviewWhales={setExcludeReviewWhales} onReloadWhales={()=>setWhaleReload(v=>v+1)}/></div>
      </div>
    </div>}
    <section className="roster-card league-dashboard-import">
      <div className="roster-card-title"><div><h2>Record a new battle</h2><p>Upload the Main and Sub game export when results are ready.</p></div><button type="button" className="roster-primary" disabled={busy||saving} aria-expanded={importOpen} aria-controls="league-import-form" onClick={()=>{if(importOpen&&source){if(!window.confirm('Discard this unsaved match preview?'))return;setRows([]);setSaved(null);setFileName('');setSource(null);setReviewed(false);if(lastSaved.current)void openSaved(lastSaved.current);else if(history[0])void openSaved(history[0].id);}setImportOpen(v=>!v);}}>{importOpen?'Close import':'+ Import match results'}</button></div>
      {importOpen&&<section className="league-upload-panel" id="league-import-form" aria-labelledby="league-upload-heading">
      <div className="league-upload-head"><div><h2 id="league-upload-heading">Add match results</h2><p className="roster-note">Choose your game export, confirm the match, then review and save.</p></div><span className="league-upload-format">CSV / XLSX · 2 MiB max</span></div>
      <div className="league-intake-steps" aria-label="Import progress">
        {['Upload workbook','Match details','Review & save'].map((label,i)=><span key={label} data-current={i===(source?(reviewed?2:1):0)}><b>{i+1}</b>{label}</span>)}
      </div>
      <div className="league-upload-file">
        <label htmlFor="league-xlsx">1 · Choose the game export (Main & Sub)</label>
        <details><summary>File format help</summary><p className="roster-note">XLSX: Main and Sub sheets. CSV: first column Battlefield (MAIN or SUB), followed by the original 15 columns. Both guilds and battlefields are required.</p></details>
        <input id="league-xlsx" type="file" accept=".csv,.xlsx" disabled={busy||saving} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void load(file);}}/>
        <p className="roster-note">{source?fileName+' · '+rows.length+' validated battlefield entries':'Both guilds and all 12 statistics are extracted automatically.'}</p>
      </div>
      {busy&&<p role="status">Reading results…</p>}
      {error&&<p role="alert" className="phase-error">{error}</p>}
      {source&&<>
        <div className="league-intake-grid">
          <label>2 · Opponent guild<input value={opponent} readOnly aria-label="Opponent guild detected from workbook"/></label>
          <label>Match record<select disabled={saving} value={matchId} onChange={e=>{setMatchId(e.target.value);setReviewed(false);}}><option value="">Create new match</option>{matches.filter(m=>m.opponentGuild.normalize('NFC')===opponent).map(m=><option key={m.id} value={m.id}>{dateLabel(m.occurredAt)} · {m.result||'Result unknown'}</option>)}</select></label>
          {!matchId?<><label>Match date and time (Manila)<input type="datetime-local" required value={matchDate} disabled={saving} onChange={e=>{setMatchDate(e.target.value);setReviewed(false);}}/></label>
          <label>Stage<select value={matchStage} disabled={saving} onChange={e=>{setMatchStage(e.target.value);setReviewed(false);}}><option value="">Not specified</option><option value="PRELIMINARY">Preliminary</option><option value="SEMIFINAL">Semifinal</option><option value="FINAL">Final</option><option value="OTHER">Other</option></select></label>
          <label>Result<select value={matchResult} disabled={saving} onChange={e=>{setMatchResult(e.target.value);setReviewed(false);}}><option value="">Not verified</option><option value="WIN">Win</option><option value="LOSS">Loss</option><option value="DRAW">Draw</option></select></label></>:<p className="roster-note">Using the selected match's recorded date, stage and result.</p>}
          <label className="league-intake-notes">Comments / match context (optional)<textarea maxLength={2000} rows={3} disabled={saving} value={notes} placeholder="Strategy, assignments, unusual circumstances…" onChange={e=>setNotes(e.target.value)}/><small>{notes.length}/2000 · shared with authorized guild staff</small></label>
        </div>
        <LeagueAnomalyReview key={fileName} rows={rows} editable disabled={saving} confirmed={anomaliesConfirmed} onConfirm={v=>{setAnomaliesConfirmed(v);setReviewed(false);}} onChoice={chooseAnomaly}/>
        <div className="league-intake-summary">
          <div><small>MAIN entries</small><strong>{rows.filter(r=>r.field==='MAIN').length}</strong></div>
          <div><small>SUB entries</small><strong>{rows.filter(r=>r.field==='SUB').length}</strong></div>
          <div><small>Total entries</small><strong>{rows.length}</strong></div>
        </div>
      <details><summary>Review extracted player rows ({rows.length})</summary>
        <p className="roster-note">Damage Taken corresponds to the original Endure column. Source workbook is unchanged.</p>
        <div className="league-merged-table"><table><thead><tr><th>Field</th>{exportHeaders.map(h=><th key={h}>{exportMetricLabel(h)}</th>)}</tr></thead><tbody>
        {rows.slice(rowPage*50,rowPage*50+50).map(r=><tr key={r.field+':'+r.row} data-guild-side={guildSide(r.guild,opponent)}><td>{r.field}</td><td><GuildAffiliation guild={r.guild} opponent={opponent}/></td><td>{r.player}</td><td><LeagueJob job={r.job}/></td>{exportHeaders.slice(3).map(h=><td key={h}>{r.metrics[h]===null?'—':r.metrics[h]?.toLocaleString('en-US')??'—'}{r.anomalies?.find(a=>a.metric===h)&&<small className="league-anomaly-marker">{r.anomalies.find(a=>a.metric===h)?.action==='recover'?'Estimate':'Excluded'}</small>}</td>)}</tr>)}
        </tbody></table></div>
        <div className="league-export-controls"><button type="button" disabled={rowPage===0} onClick={()=>setRowPage(v=>v-1)}>Previous rows</button><span>{rowPage*50+1}–{Math.min(rows.length,(rowPage+1)*50)} of {rows.length}</span><button type="button" disabled={(rowPage+1)*50>=rows.length} onClick={()=>setRowPage(v=>v+1)}>Next rows</button></div>
      </details>
        <div className="league-intake-footer">
          <label className="league-intake-confirm"><input type="checkbox" disabled={saving||(!matchId&&!matchDate)||(anomalyCount>0&&!anomaliesConfirmed)} checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/>I verified the source workbook, both guilds and match details.</label>
          <button type="button" className="roster-primary" disabled={!reviewed||saving||busy||(!matchId&&!matchDate)||(anomalyCount>0&&!anomaliesConfirmed)} onClick={()=>void save()}>{saving?'Saving match…':'3 · Save match & workbook'}</button>
        </div>
      </>}
    </section>}
    </section>
  </div>;
}
