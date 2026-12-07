import {useMemo,useState} from 'react';
import {readLeagueExport,lineup,type ExportRow,type ExportBattlefield} from './lib/league-export';
import './league-export-preview.css';
import { LeagueClassPerformance } from './LeagueClassPerformance';
export function LeagueExportPreview(){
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
    setBusy(true);setError('');setRows([]);setFileName('');
    try{const data=await readLeagueExport(file);setRows(data);setFileName(file.name);setHidden([]);setCustom([...new Set(data.map(r=>r.job))].sort());}
    catch(e){setError(e instanceof Error?e.message:'Unable to read workbook');}
    finally{setBusy(false);}
  }
  function move(job:string,step:number){
    setSort('custom');setCustom(old=>{const a=[...old],i=a.indexOf(job),j=i+step;if(i>=0&&j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];return a;});
  }
  return <section className="roster-card league-export-preview">
    <h2>Lineup comparison · export preview</h2>
    <p className="roster-note">Load the native Guild League workbook with Main and Sub worksheets. Preview only: the file stays in this browser; no match or player data is saved.</p>
    <label>Guild League XLSX <input type="file" accept=".xlsx" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void load(file);}}/></label>
    {busy&&<p role="status">Reading workbook…</p>}
    {error&&<p role="alert" className="phase-error">{error}</p>}
    {!!rows.length&&<>
      <p role="status">{fileName} · {rows.length} validated battlefield entries</p>
      <div className="league-export-controls">
        <label>Battlefield<select value={field} onChange={e=>setField(e.target.value as ExportBattlefield|'ALL')}><option value="MAIN">Main</option><option value="SUB">Sub</option><option value="ALL">Combined</option></select></label>
        <label>Values<select value={mode} onChange={e=>setMode(e.target.value as 'count'|'share')}><option value="count">Player count</option><option value="share">Share of guild entries</option></select></label>
        <label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option value="difference">Largest difference</option><option value="own">Aeternum count</option><option value="other">Opponent count</option><option value="name">Alphabetical</option><option value="custom">Custom order</option></select></label>
        <button type="button" onClick={()=>setReverse(v=>!v)}>Swap sides</button>
        <button type="button" onClick={()=>{setRows([]);setFileName('');setHidden([]);}}>Clear preview</button>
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
    </>}
  </section>;
}
