import {useEffect,useMemo,useState} from 'react';
import {readLeagueExport,lineup,exportHeaders,exportMetricLabel,type ExportRow,type ExportBattlefield} from './lib/league-export';
import './league-export-preview.css';
import { LeagueClassPerformance } from './LeagueClassPerformance';
import { LeaguePlayerReview } from './LeaguePlayerReview';
type Match={id:string;opponentGuild:string;occurredAt:string;stage:string|null;result:string|null};
type Saved={id:string;matchId:string;originalName:string;rowCount:number;createdAt:string;opponentGuild:string;occurredAt:string;stage:string|null;result:string|null;uploader:string|null;sha256:string;bytes:number};
const root='/api/management/league';
const dateLabel=(value:string)=>new Date(value).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
export function LeagueExportPreview({matches,onExpired,onMatchCreated}:{matches:Match[];onExpired:()=>void;onMatchCreated:(match:Match)=>void}){
  const [source,setSource]=useState<File|null>(null);
  const [saved,setSaved]=useState<Saved|null>(null);
  const [history,setHistory]=useState<Saved[]>([]);
  const [offset,setOffset]=useState(0);
  const [more,setMore]=useState(false);
  const [historyError,setHistoryError]=useState('');
  const [matchId,setMatchId]=useState('');
  const [creatingMatch,setCreatingMatch]=useState(false);
  const [matchDate,setMatchDate]=useState('');
  const [matchStage,setMatchStage]=useState('');
  const [matchResult,setMatchResult]=useState('');
  const [matchBusy,setMatchBusy]=useState(false);
  const [reviewed,setReviewed]=useState(false);
  const [saving,setSaving]=useState(false);
  const [rowPage,setRowPage]=useState(0);
  const [historyVersion,setHistoryVersion]=useState(0);
  async function request<T>(path:string,init:RequestInit={}):Promise<T>{
    const response=await fetch(root+path,{credentials:'same-origin',cache:'no-store',...init});
    if(response.status===401)onExpired();
    if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error||'Request failed ('+response.status+')');}
    return response.json() as Promise<T>;
  }
  useEffect(()=>{
    let cancelled=false;setHistoryError('');
    void fetch(root+'/workbooks?offset='+offset,{credentials:'same-origin',cache:'no-store'}).then(async response=>{
      if(response.status===401)onExpired();
      if(!response.ok)throw new Error('Unable to load saved workbook history');
      const data=await response.json() as {workbooks:Saved[];hasMore:boolean};
      if(!cancelled){setHistory(data.workbooks);setMore(data.hasMore);}
    }).catch(e=>{if(!cancelled)setHistoryError(e instanceof Error?e.message:'History unavailable');});
    return ()=>{cancelled=true;};
  },[offset,historyVersion,onExpired]);
  async function openSaved(id:string){
    setBusy(true);setError('');setRows([]);setSource(null);setSaved(null);setFileName('');setReviewed(false);setRowPage(0);
    try{
      const {workbook}=await request<{workbook:Saved&{rows:ExportRow[]}}>('/workbooks/'+id);
      const {rows:data,...record}=workbook;
      setRows(data);setSaved(record);setFileName(record.originalName);setHidden([]);setCustom([...new Set(data.map(r=>r.job))].sort());
    }catch(e){setError(e instanceof Error?e.message:'Unable to open workbook');}finally{setBusy(false);}
  }
  async function createMatch(){
    if(!source||!matchDate||matchBusy||saving||busy)return;
    setMatchBusy(true);setError('');
    try{
      // An explicit Manila time: the native workbook has no event timestamp.
      const date=new Date(matchDate+':00+08:00');
      if(!Number.isFinite(date.getTime()))throw new Error('Choose the verified match date and time');
      const {match}=await request<{match:Match}>('/matches',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({opponentGuild:opponent,occurredAt:date.toISOString(),stage:matchStage||null,result:matchResult||null})
      });
      onMatchCreated(match);setMatchId(match.id);setCreatingMatch(false);setReviewed(false);
    }catch(e){setError(e instanceof Error?e.message:'Unable to create match');}
    finally{setMatchBusy(false);}
  }
  async function save(){
    if(!source||!matchId||!reviewed||saving||busy||matchBusy||creatingMatch)return;
    setSaving(true);setError('');
    try{
      const form=new FormData();form.append('workbook',source);form.append('reviewed','true');
      const {workbook}=await request<{workbook:Saved}>('/matches/'+matchId+'/workbook',{method:'POST',body:form});
      setHistoryVersion(v=>v+1);setOffset(0);await openSaved(workbook.id);
    }catch(e){setError(e instanceof Error?e.message:'Unable to save workbook');}finally{setSaving(false);}
  }

  const [rows,setRows]=useState<ExportRow[]>([]);
  const [fileName,setFileName]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [field,setField]=useState<ExportBattlefield|'ALL'>('SUB');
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
    setBusy(true);setError('');setRows([]);setFileName('');setSource(null);setSaved(null);setReviewed(false);setMatchId('');setCreatingMatch(false);setMatchDate('');setMatchStage('');setMatchResult('');setRowPage(0);
    try{const data=await readLeagueExport(file);setRows(data);setSource(file);setFileName(file.name);setHidden([]);setCustom([...new Set(data.map(r=>r.job))].sort());}
    catch(e){setError(e instanceof Error?e.message:'Unable to read workbook');}
    finally{setBusy(false);}
  }
  function move(job:string,step:number){
    setSort('custom');setCustom(old=>{const a=[...old],i=a.indexOf(job),j=i+step;if(i>=0&&j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];return a;});
  }
  return <section className="roster-card league-export-preview">
    <h2>Guild League · shared workbook analysis</h2>
    <p className="roster-note">Upload a native Main/Sub XLSX to preview locally, then attach it to a recorded match after review. Saved workbooks and results are shared with authorized officers. Screenshot records remain separate and are never added to export totals.</p>
    <h3>Saved match workbooks</h3>
    {historyError&&<p className="phase-error" role="alert">{historyError}</p>}
    {!history.length&&!historyError&&<p className="roster-note">No saved workbooks on this page.</p>}
    <div className="league-matches">{history.map(item=><button key={item.id} type="button" disabled={busy||saving||matchBusy} onClick={()=>void openSaved(item.id)} className={saved?.id===item.id?'league-selected':''}>
      <strong>vs {item.opponentGuild}</strong><small>{dateLabel(item.occurredAt)} · {item.rowCount} entries · {item.result||'Result unknown'} · {item.uploader||'Unknown uploader'}</small>
    </button>)}</div>
    <div className="league-export-controls"><button type="button" disabled={offset===0||busy||saving||matchBusy} onClick={()=>setOffset(v=>Math.max(0,v-50))}>Previous</button><button type="button" disabled={!more||busy||saving||matchBusy} onClick={()=>setOffset(v=>v+50)}>Next</button><button type="button" disabled={busy||saving||matchBusy} onClick={()=>setHistoryVersion(v=>v+1)}>Refresh saved matches</button></div>
    <label>Guild League XLSX <input type="file" accept=".xlsx" disabled={busy||saving||matchBusy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void load(file);}}/></label>
    {busy&&<p role="status">Reading workbook…</p>}
    {error&&<p role="alert" className="phase-error">{error}</p>}
    {!!rows.length&&<>
      <p role="status">{fileName} · {rows.length} validated battlefield entries · {saved?'Saved/shared':'Local preview'}</p>
      {saved&&<p className="roster-note">Match: {dateLabel(saved.occurredAt)} · {saved.stage||'Stage unknown'} · {saved.result||'Result unknown'} · Uploaded by {saved.uploader||'Unknown'} on {dateLabel(saved.createdAt)}. <a href={root+'/workbooks/'+saved.id+'/file'}>Download original XLSX</a></p>}
      <details><summary>Review extracted player rows ({rows.length})</summary>
        <p className="roster-note">Damage Taken corresponds to the original Endure column. Source workbook is unchanged.</p>
        <div className="league-merged-table"><table><thead><tr><th>Field</th>{exportHeaders.map(h=><th key={h}>{exportMetricLabel(h)}</th>)}</tr></thead><tbody>
        {rows.slice(rowPage*50,rowPage*50+50).map(r=><tr key={r.field+':'+r.row}><td>{r.field}</td><td>{r.guild}</td><td>{r.player}</td><td>{r.job}</td>{exportHeaders.slice(3).map(h=><td key={h}>{r.metrics[h]===null?'—':r.metrics[h]?.toLocaleString('en-US')??'—'}</td>)}</tr>)}
        </tbody></table></div>
        <div className="league-export-controls"><button type="button" disabled={rowPage===0} onClick={()=>setRowPage(v=>v-1)}>Previous rows</button><span>{rowPage*50+1}–{Math.min(rows.length,(rowPage+1)*50)} of {rows.length}</span><button type="button" disabled={(rowPage+1)*50>=rows.length} onClick={()=>setRowPage(v=>v+1)}>Next rows</button></div>
      </details>
      {source&&<section className="league-workbook-context">
        <h3>Save match workbook</h3>
        <p className="roster-note">Opponent detected: <strong>{opponent}</strong>. Confirm the actual event date, stage and result; these are not present in the file.</p>
        <div className="league-export-controls">
          <label>Recorded match<select disabled={saving||matchBusy||creatingMatch} value={matchId} onChange={e=>{setMatchId(e.target.value);setReviewed(false);}}><option value="">Choose matching event</option>{matches.filter(m=>m.opponentGuild.normalize('NFC')===opponent).map(m=><option key={m.id} value={m.id}>{dateLabel(m.occurredAt)} · vs {m.opponentGuild} · {m.result||'Result unknown'}</option>)}</select></label>
          <button type="button" disabled={saving||matchBusy} onClick={()=>{setCreatingMatch(v=>!v);setMatchId('');setReviewed(false);}}>{creatingMatch?'Cancel new match':'Create new match'}</button>
        </div>
        {creatingMatch&&<div className="league-export-controls">
          <label>Match date and time (Manila)<input type="datetime-local" required value={matchDate} disabled={matchBusy} onChange={e=>setMatchDate(e.target.value)}/></label>
          <label>Stage<select value={matchStage} disabled={matchBusy} onChange={e=>setMatchStage(e.target.value)}><option value="">Not specified</option><option value="PRELIMINARY">Preliminary</option><option value="SEMIFINAL">Semifinal</option><option value="FINAL">Final</option><option value="OTHER">Other</option></select></label>
          <label>Result<select value={matchResult} disabled={matchBusy} onChange={e=>setMatchResult(e.target.value)}><option value="">Not verified</option><option value="WIN">Win</option><option value="LOSS">Loss</option><option value="DRAW">Draw</option></select></label>
          <button type="button" className="roster-primary" disabled={!matchDate||matchBusy} onClick={()=>void createMatch()}>{matchBusy?'Creating…':'Confirm new match'}</button>
        </div>}
        <div className="league-export-controls">
          <label><input type="checkbox" disabled={saving||matchBusy||!matchId||creatingMatch} checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/>I reviewed the source, both guilds, metrics and selected match.</label>
          <button type="button" className="roster-primary" disabled={!matchId||!reviewed||saving||busy||matchBusy||creatingMatch} onClick={()=>void save()}>{saving?'Saving…':'Save shared workbook'}</button>
        </div>
      </section>}
      <div className="league-export-controls">
        <label>Battlefield<select value={field} onChange={e=>setField(e.target.value as ExportBattlefield|'ALL')}><option value="MAIN">Main</option><option value="SUB">Sub</option><option value="ALL">Combined</option></select></label>
        <label>Values<select value={mode} onChange={e=>setMode(e.target.value as 'count'|'share')}><option value="count">Player count</option><option value="share">Share of guild entries</option></select></label>
        <label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option value="difference">Largest difference</option><option value="own">Aeternum count</option><option value="other">Opponent count</option><option value="name">Alphabetical</option><option value="custom">Custom order</option></select></label>
        <button type="button" onClick={()=>setReverse(v=>!v)}>Swap sides</button>
        <button type="button" disabled={saving||busy||matchBusy} onClick={()=>{setRows([]);setFileName('');setHidden([]);setSource(null);setSaved(null);setReviewed(false);}}>Close analysis</button>
      </div>
      <details><summary>Visible classes and custom order</summary>
        <div className="league-export-controls"><button type="button" onClick={()=>setHidden([])}>Show all</button><button type="button" onClick={()=>setHidden(allClasses)}>Hide all</button></div>
        {custom.map((job,i)=><div className="league-export-class" key={job}>
          <label><input type="checkbox" checked={!hidden.includes(job)} onChange={e=>setHidden(old=>e.target.checked?old.filter(v=>v!==job):[...old,job])}/>{job}</label>
          <button type="button" disabled={i===0} aria-label={'Move '+job+' up'} onClick={()=>move(job,-1)}>↑</button><button type="button" disabled={i===custom.length-1} aria-label={'Move '+job+' down'} onClick={()=>move(job,1)}>↓</button>
        </div>)}
      </details>
      <p className="roster-note">{field==='ALL'?'Combined counts are battlefield entries, not unique players.':'Counts are recorded battlefield entries.'} Shares use all entries, not just visible classes.</p>
      <div className="league-export-grid league-export-heading"><strong>{reverse?opponent:'Aeternum'} · {result.totals[reverse?1:0]}</strong><strong>Class</strong><strong>{reverse?'Aeternum':opponent} · {result.totals[reverse?0:1]}</strong></div>
      {classes.map(r=>{
        const left=reverse?r.other:r.own,right=reverse?r.own:r.other,li=reverse?1:0,ri=reverse?0:1;
        return <div key={r.job} className="league-export-grid">
          <div className="league-export-left"><span>{fmt(left,li)}</span><div className="league-export-track"><div className={li===0?'league-export-own':'league-export-other'} style={{width:val(left,li)/max*100+'%'}}/></div></div>
          <div className="league-export-job"><strong>{r.job}</strong><small>{r.own===r.other?'Equal count':Math.abs(r.own-r.other)+' more '+(r.own>r.other?'Aeternum':opponent)}</small></div>
          <div><span>{fmt(right,ri)}</span><div className="league-export-track"><div className={ri===0?'league-export-own':'league-export-other'} style={{width:val(right,ri)/max*100+'%'}}/></div></div>
        </div>;
      })}
      {!classes.length&&<p>No visible classes in this battlefield.</p>}
      <LeagueClassPerformance rows={rows} field={field} opponent={opponent} visible={allClasses.filter(job=>!hidden.includes(job))} order={classes.map(r=>r.job)} reverse={reverse}/>
      <LeaguePlayerReview key={(saved?.id??fileName)+':'+field} rows={rows} field={field} opponent={opponent}/>
    </>}
  </section>;
}
