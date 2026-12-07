import {Fragment,useId,useMemo,useState} from 'react';
import {exportMetricLabel,performanceMetrics,playerPeerMetrics,comparePlayerMetric,metricDisplay,type ExportRow,type ExportMetric,type ExportBattlefield} from './lib/league-export';

import {playerContributionInsights,scopedPlayerReviewFlag,reviewContributionMetrics,REVIEW_BELOW_PERCENT,INSIGHT_MIN_PEERS,INSIGHT_MIN_COVERAGE,type PlayerReviewFlag} from './lib/league-player-insights';

const fmt=(value:number|null|undefined)=>value==null?'—':value.toLocaleString('en-US');
const key=(row:ExportRow)=>row.field+':'+row.row;
const PAGE_SIZE=25;

function PlayerDetail({player,rows,id,flag}:{player:ExportRow;rows:ExportRow[];id:string;flag:PlayerReviewFlag|null}){
  const [cohort,setCohort]=useState<'own'|'other'>('own');
  const insights=useMemo(()=>playerContributionInsights(rows,player,cohort),[rows,player,cohort]);
  return <section className="league-player-detail" id={id} aria-label={player.player+' performance details'}>
      <h4>{player.player} · {player.job}</h4>
      <p className="roster-note">{player.guild} · {player.field} · Source row {player.row}. Compare the same class and battlefield; own-guild peers exclude this entry. Coverage shows known/recorded entries. No average is inferred for an empty cohort.</p>
      {flag&&<div className="league-review-flag-detail">
        <strong>⚑ Flagged for review · {flag.label}</strong>
        <p className="roster-note">Recorded value: {fmt(flag.value)} · Own guild class peer average: {metricDisplay({entries:flag.entries,known:flag.known,total:flag.peerTotal},true)} · {flag.known}/{flag.entries} peers known. Check role, assignments, fight time and other contributions before drawing conclusions. This is a metric-level review prompt, not a disciplinary finding.</p>
      </div>}
      <div className="league-player-insights">
        <div className="league-insight-heading">
          <h5>Contribution highlights</h5>
          <label>Compare with <select value={cohort} onChange={e=>setCohort(e.target.value as 'own'|'other')}>
            <option value="own">Own guild class peers</option>
            <option value="other">Opponent guild class peers</option>
          </select></label>
        </div>
        <p className="roster-note">Same class, same battlefield, same match. Tags require {INSIGHT_MIN_PEERS}+ known peers and {INSIGHT_MIN_COVERAGE}%+ metric coverage. Above average: +20%; Standout: +50%; Exceptional: 2× or more. These are contribution comparisons, not overall player grades.</p>
        {insights.length>0?<div className="league-insight-grid">{insights.map(tag=><div className="league-insight-tag" key={tag.metric} data-tier={tag.tier}>
          <strong>{tag.label}</strong>
          <small>{tag.tier} · {tag.known}/{tag.entries} peers known</small>
        </div>)}</div>:<p className="roster-note">No qualifying highlights for this peer group. See all recorded values below.</p>}
        <p className="roster-note">Zero-peer baselines show raw values, not multipliers. Damage Taken, Deaths and unverified Monster are shown in the detailed table without achievement tiers.</p>
      </div>
      <div className="league-merged-table"><table><thead><tr><th>Metric</th><th>Player</th><th>Own guild peer average</th><th>Other guild class average</th></tr></thead>
      <tbody>{performanceMetrics.map(m=>{
        const peers=playerPeerMetrics(rows,player,m);
        return <tr key={m}><td>{exportMetricLabel(m)}</td><td>{fmt(player.metrics[m])}</td><td>{metricDisplay(peers.own,true)}<small className="league-export-coverage">{peers.own.known}/{peers.own.entries} known</small></td><td>{metricDisplay(peers.other,true)}<small className="league-export-coverage">{peers.other.known}/{peers.other.entries} known</small></td></tr>;
      })}</tbody></table></div>
      <p className="roster-note">Damage is accumulated, not DPS. Death counts, support and objectives require role and match context; no automated disciplinary or individual score is produced.</p>
    </section>;
}


export function LeaguePlayerReview({rows,field,opponent}:{rows:ExportRow[];field:ExportBattlefield|'ALL';opponent:string}){
  const [guild,setGuild]=useState('Aeternum');
  const [job,setJob]=useState('');
  const [query,setQuery]=useState('');
  const [metric,setMetric]=useState<ExportMetric>('Player Damage');
  const [ascending,setAscending]=useState(false);
  const [flaggedOnly,setFlaggedOnly]=useState(false);
  const [reviewMetric,setReviewMetric]=useState<ExportMetric|''>('');
  const reviewActive=!!job&&!!reviewMetric;
  const [page,setPage]=useState(0);
  const [selected,setSelected]=useState('');
  const jobs=useMemo(()=>[...new Set(rows.filter(r=>field==='ALL'||r.field===field).map(r=>r.job))].sort(),[rows,field]);
  const flags=useMemo(()=>{
    const map=new Map<string,PlayerReviewFlag>();
    if(!reviewActive)return map;
    for(const r of rows){
      if((field!=='ALL'&&r.field!==field)||(guild&&r.guild!==guild)||r.job!==job)continue;
      const flag=scopedPlayerReviewFlag(rows,r,job,reviewMetric);
      if(flag)map.set(key(r),flag);
    }
    return map;
  },[rows,field,guild,job,reviewMetric,reviewActive]);
  const filtered=useMemo(()=>rows.filter(r=>(field==='ALL'||r.field===field)&&(!guild||r.guild===guild)&&(!job||r.job===job)&&(!query.trim()||r.player.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))&&(!flaggedOnly||flags.has(key(r))))
    .sort((a,b)=>comparePlayerMetric(a,b,metric,ascending)),[rows,field,guild,job,query,metric,ascending,flaggedOnly,flags]);
  const current=Math.min(page,Math.max(0,Math.ceil(filtered.length/PAGE_SIZE)-1));
  const detailPrefix=useId();
  function reset(){setPage(0);setSelected('');}
  return <section className="league-class-performance">
    <h3>Individual player performance reviewer</h3>
    <p className="roster-note">Review recorded contributions by guild, class and player. Uses the battlefield selected above. Combined mode keeps Main and Sub entries separate. Sorting is numeric, not a performance verdict. Review flags are off by default; select a class and a relevant review metric to enable them.</p>
    <div className="league-export-controls">
      <label>Guild<select value={guild} onChange={e=>{setGuild(e.target.value);reset();}}><option value="Aeternum">Aeternum</option><option value={opponent}>{opponent}</option><option value="">Both guilds</option></select></label>
      <label>Class<select value={job} onChange={e=>{setJob(e.target.value);setReviewMetric('');setFlaggedOnly(false);reset();}}><option value="">All classes</option>{(job&&!jobs.includes(job)?[job,...jobs]:jobs).map(j=><option key={j}>{j}</option>)}</select></label>
      <label>Player search<input type="search" maxLength={128} value={query} placeholder="Character name" onChange={e=>{setQuery(e.target.value);reset();}}/></label>
      <label>Metric<select value={metric} onChange={e=>{setMetric(e.target.value as ExportMetric);reset();}}>{performanceMetrics.map(m=><option key={m} value={m}>{exportMetricLabel(m)}</option>)}</select></label>
      <label>Sort<select value={ascending?'asc':'desc'} onChange={e=>{setAscending(e.target.value==='asc');reset();}}><option value="desc">Highest first</option><option value="asc">Lowest first</option></select></label>
      <label>Review metric<select disabled={!job} value={reviewMetric} onChange={e=>{setReviewMetric(e.target.value as ExportMetric|'');setFlaggedOnly(false);reset();}}><option value="">{job?'Review flags off':'Choose a class first'}</option>{reviewContributionMetrics.map(m=><option key={m} value={m}>{exportMetricLabel(m)}</option>)}</select></label>
      {reviewActive&&<label>Review filter<select value={flaggedOnly?'flagged':'all'} onChange={e=>{setFlaggedOnly(e.target.value==='flagged');reset();}}><option value="all">All players</option><option value="flagged">Flagged for review only</option></select></label>}
    </div>
    {reviewActive?<p className="roster-note">Reviewing {job} · {exportMetricLabel(reviewMetric)}. Flags require at least {REVIEW_BELOW_PERCENT}% below own-guild class peers, {INSIGHT_MIN_PEERS}+ known peers and {INSIGHT_MIN_COVERAGE}%+ coverage. Check assignments before concluding.</p>:<p className="roster-note">Review flags off. Choose a class, then a relevant contribution (e.g. healing or revives for support assignments). Sorting by damage alone never flags players.</p>}
    <p role="status">{filtered.length} matching battlefield entries{reviewActive&&` · ${filtered.filter(r=>flags.has(key(r))).length} flagged for ${exportMetricLabel(reviewMetric)}`}</p>
    <div className="league-merged-table league-player-table">
      <table><thead><tr><th>Player</th><th>Guild</th><th>Class</th><th>Field</th><th>{exportMetricLabel(metric)}</th><th>Review</th></tr></thead>
      <tbody>{filtered.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE).map(r=>{
        const expanded=selected===key(r);
        const flag=flags.get(key(r))??null;
        const id=detailPrefix+'-'+r.field+'-'+r.row;
        return <Fragment key={key(r)}>
          <tr className={expanded?'league-player-expanded':''}>
            <td>{r.player}{flag&&<small className="league-review-flag">⚑ Flagged: {exportMetricLabel(flag.metric)}</small>}</td><td>{r.guild}</td><td>{r.job}</td><td>{r.field}</td><td>{fmt(r.metrics[metric])}</td>
            <td><button type="button" aria-label={(expanded?'Close review for ':'Review ')+r.player+' ('+r.field+')'} aria-expanded={expanded} aria-controls={expanded?id:undefined} onClick={()=>setSelected(old=>old===key(r)?'':key(r))}>
              {expanded?'Close ▴':'Review ▾'}
            </button></td>
          </tr>
          {expanded&&<tr className="league-player-detail-row"><td colSpan={6}>
            <PlayerDetail player={r} rows={rows} id={id} flag={flag}/>
          </td></tr>}
        </Fragment>;
      })}</tbody></table>
    </div>
    <div className="league-export-controls"><button type="button" disabled={current===0} onClick={()=>{setPage(current-1);setSelected('');}}>Previous</button><span>{filtered.length?current*PAGE_SIZE+1:0}–{Math.min(filtered.length,(current+1)*PAGE_SIZE)} of {filtered.length}</span><button type="button" disabled={(current+1)*PAGE_SIZE>=filtered.length} onClick={()=>{setPage(current+1);setSelected('');}}>Next</button></div>

  </section>;
}
