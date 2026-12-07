import {useMemo,useState} from 'react';
import {exportMetricLabel,performanceMetrics,playerPeerMetrics,comparePlayerMetric,metricDisplay,type ExportRow,type ExportMetric,type ExportBattlefield} from './lib/league-export';

const fmt=(value:number|null|undefined)=>value==null?'—':value.toLocaleString('en-US');
const key=(row:ExportRow)=>row.field+':'+row.row;
const PAGE_SIZE=25;

export function LeaguePlayerReview({rows,field,opponent}:{rows:ExportRow[];field:ExportBattlefield|'ALL';opponent:string}){
  const [guild,setGuild]=useState('Aeternum');
  const [job,setJob]=useState('');
  const [query,setQuery]=useState('');
  const [metric,setMetric]=useState<ExportMetric>('Player Damage');
  const [ascending,setAscending]=useState(false);
  const [page,setPage]=useState(0);
  const [selected,setSelected]=useState('');
  const jobs=useMemo(()=>[...new Set(rows.filter(r=>field==='ALL'||r.field===field).map(r=>r.job))].sort(),[rows,field]);
  const filtered=useMemo(()=>rows.filter(r=>(field==='ALL'||r.field===field)&&(!guild||r.guild===guild)&&(!job||r.job===job)&&(!query.trim()||r.player.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
    .sort((a,b)=>comparePlayerMetric(a,b,metric,ascending)),[rows,field,guild,job,query,metric,ascending]);
  const current=Math.min(page,Math.max(0,Math.ceil(filtered.length/PAGE_SIZE)-1));
  const player=filtered.find(r=>key(r)===selected);
  function reset(){setPage(0);setSelected('');}
  return <section className="league-class-performance">
    <h3>Individual player performance reviewer</h3>
    <p className="roster-note">Review recorded contributions by guild, class and player. Uses the battlefield selected above. Combined mode keeps Main and Sub entries separate. Sorting is numeric, not a performance verdict.</p>
    <div className="league-export-controls">
      <label>Guild<select value={guild} onChange={e=>{setGuild(e.target.value);reset();}}><option value="Aeternum">Aeternum</option><option value={opponent}>{opponent}</option><option value="">Both guilds</option></select></label>
      <label>Class<select value={job} onChange={e=>{setJob(e.target.value);reset();}}><option value="">All classes</option>{(job&&!jobs.includes(job)?[job,...jobs]:jobs).map(j=><option key={j}>{j}</option>)}</select></label>
      <label>Player search<input type="search" maxLength={128} value={query} placeholder="Character name" onChange={e=>{setQuery(e.target.value);reset();}}/></label>
      <label>Metric<select value={metric} onChange={e=>{setMetric(e.target.value as ExportMetric);setPage(0);}}>{performanceMetrics.map(m=><option key={m} value={m}>{exportMetricLabel(m)}</option>)}</select></label>
      <label>Sort<select value={ascending?'asc':'desc'} onChange={e=>{setAscending(e.target.value==='asc');setPage(0);}}><option value="desc">Highest first</option><option value="asc">Lowest first</option></select></label>
    </div>
    <p role="status">{filtered.length} matching battlefield entries</p>
    <div className="league-merged-table">
      <table><thead><tr><th>Player</th><th>Guild</th><th>Class</th><th>Field</th><th>{exportMetricLabel(metric)}</th><th>Review</th></tr></thead>
      <tbody>{filtered.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE).map(r=><tr key={key(r)}>
        <td>{r.player}</td><td>{r.guild}</td><td>{r.job}</td><td>{r.field}</td><td>{fmt(r.metrics[metric])}</td>
        <td><button type="button" aria-pressed={selected===key(r)} onClick={()=>setSelected(old=>old===key(r)?'':key(r))}>{selected===key(r)?'Close':'Review'}</button></td>
      </tr>)}</tbody></table>
    </div>
    <div className="league-export-controls"><button type="button" disabled={current===0} onClick={()=>setPage(current-1)}>Previous</button><span>{filtered.length?current*PAGE_SIZE+1:0}–{Math.min(filtered.length,(current+1)*PAGE_SIZE)} of {filtered.length}</span><button type="button" disabled={(current+1)*PAGE_SIZE>=filtered.length} onClick={()=>setPage(current+1)}>Next</button></div>
    {player&&<section className="league-player-detail">
      <h4>{player.player} · {player.job}</h4>
      <p className="roster-note">{player.guild} · {player.field} · Source row {player.row}. Compare the same class and battlefield; own-guild peers exclude this entry. Coverage shows known/recorded entries. No average is inferred for an empty cohort.</p>
      <div className="league-merged-table"><table><thead><tr><th>Metric</th><th>Player</th><th>Own guild peer average</th><th>Other guild class average</th></tr></thead>
      <tbody>{performanceMetrics.map(m=>{
        const peers=playerPeerMetrics(rows,player,m);
        return <tr key={m}><td>{exportMetricLabel(m)}</td><td>{fmt(player.metrics[m])}</td><td>{metricDisplay(peers.own,true)}<small className="league-export-coverage">{peers.own.known}/{peers.own.entries} known</small></td><td>{metricDisplay(peers.other,true)}<small className="league-export-coverage">{peers.other.known}/{peers.other.entries} known</small></td></tr>;
      })}</tbody></table></div>
      <p className="roster-note">Damage is accumulated, not DPS. Death counts, support and objectives require role and match context; no automated disciplinary or individual score is produced.</p>
    </section>}
  </section>;
}
