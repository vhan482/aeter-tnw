import {useState} from 'react';
import {workbookAnomalies,exportMetricLabel,type ExportRow,type AnomalyAction} from './lib/league-export';
export function LeagueAnomalyReview({rows,editable,disabled,confirmed,onConfirm,onChoice}:{rows:ExportRow[];editable:boolean;disabled?:boolean;confirmed?:boolean;onConfirm?:(v:boolean)=>void;onChoice?:(key:string,action:AnomalyAction)=>void}){
  const [page,setPage]=useState(0);
  const items=workbookAnomalies(rows);
  if(!items.length)return null;
  const current=Math.min(page,Math.floor((items.length-1)/5));
  const fmt=(n:number)=>n.toLocaleString('en-US');
  return <section className="league-anomaly-review" aria-label="Unusual game values">
    <h3>{editable?'Check unusual game values':'Reviewed game values'} · {items.length}</h3>
    <p>{editable?'The game exported negative statistics. This can happen when a damage counter runs out of space. We recommend leaving uncertain values out. The rest of the workbook can still be saved.':'These values were reviewed when the workbook was saved. The original file has not been changed.'}</p>
    <div className="league-anomaly-list">{items.slice(current*5,current*5+5).map(({row,anomaly:a,key})=><div className="league-anomaly-item" key={key}>
      <strong>{row.player} · {exportMetricLabel(a.metric)}</strong>
      <small>{row.guild} · {row.field} · Row {row.row}</small>
      <div className="league-anomaly-values"><div><small>Game reported</small><strong>{fmt(a.raw)}</strong></div>
        <div><small>Possible corrected value</small><strong>{a.suggested===null?'Not available':fmt(a.suggested)}</strong></div></div>
      {a.suggested!==null&&<small>Possible counter overflow, not confirmed. The actual total may differ.</small>}
      {editable?<label>How should we handle this value?<select disabled={disabled} value={a.action} onChange={e=>onChoice?.(key,e.target.value as AnomalyAction)}>
        <option value="exclude">Leave out of analytics (recommended)</option>
        {a.suggested!==null&&<option value="recover">Use possible corrected value</option>}
      </select></label>:<strong>{a.action==='recover'?'Estimated correction accepted':'Left out of analytics'}</strong>}
      <small>Used in analytics: {a.action==='recover'&&a.suggested!==null?fmt(a.suggested)+' (estimate)':'Unknown — not counted as zero'}</small>
    </div>)}</div>
    {items.length>5&&<div className="league-export-controls"><button type="button" disabled={current===0} onClick={()=>setPage(current-1)}>Previous</button><span>{current*5+1}–{Math.min(items.length,(current+1)*5)} of {items.length}</span><button type="button" disabled={(current+1)*5>=items.length} onClick={()=>setPage(current+1)}>Next</button></div>}
    {editable&&<label className="league-intake-confirm"><input type="checkbox" disabled={disabled} checked={!!confirmed} onChange={e=>onConfirm?.(e.target.checked)}/>I reviewed these unusual values and agree with the selected choices, including any estimates.</label>}
    <small>Original XLSX preserved. Excluded values never count as zero or cause a low-contribution flag.</small>
  </section>;
}
