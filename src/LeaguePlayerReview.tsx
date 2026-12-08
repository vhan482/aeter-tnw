import {Fragment,useId,useMemo,useState} from 'react';
import {GuildAffiliation,LeagueJob} from './LeagueGuildComparison';
import {guildSide,matchesGuild,type GuildFilter} from './lib/league-guild-comparison';
import {exportMetricLabel,performanceMetrics,playerPeerMetrics,comparePlayerMetric,metricDisplay,type ExportRow,type ExportMetric,type ExportBattlefield} from './lib/league-export';

import {playerContributionInsights,scopedPlayerReviewFlag,reviewContributionMetrics,REVIEW_BELOW_PERCENT,INSIGHT_MIN_PEERS,INSIGHT_MIN_COVERAGE,type PlayerReviewFlag} from './lib/league-player-insights';

import {filterWhaleListing,whaleKey} from './lib/league-whales';

const fmt=(value:number|null|undefined)=>value==null?'—':value.toLocaleString('en-US');
const key=(row:ExportRow)=>row.field+':'+row.row;
const PAGE_SIZE=25;

const metricGroups:{label:string;metrics:ExportMetric[]}[]=[
  {label:'Combat & support',metrics:['Player Damage','Kill','Assist','Heal','Revive','Endure','Deaths']},
  {label:'Objectives',metrics:['Building Damage','Flag Repair','Boss Damage','Boss Kill','Monster']}
];
function PlayerDetail({player,rows,id,flag,peerScope,reviewEligible}:{player:ExportRow;rows:ExportRow[];id:string;flag:PlayerReviewFlag|null;peerScope:string;reviewEligible:boolean}){
  const [cohort,setCohort]=useState<'own'|'other'>('own');
  const insights=useMemo(()=>reviewEligible?playerContributionInsights(rows,player,cohort):[],[rows,player,cohort,reviewEligible]);
  return <section className="league-player-detail league-player-compact" id={id} aria-label={player.player+' performance details'}>
    <div className="league-compact-player-heading">
      <div><h4>{player.player} · <LeagueJob job={player.job}/></h4><small>{player.guild} · {player.field} · {peerScope}</small></div>
      <label>Highlights vs <select value={cohort} onChange={e=>setCohort(e.target.value as 'own'|'other')}>
        <option value="own">Own guild class</option><option value="other">Opponent class</option>
      </select></label>
    </div>
    {flag&&<div className="league-review-flag-detail">
      <strong>⚑ Flagged for review · {flag.label}</strong>
      <p className="roster-note">Player {fmt(flag.value)} · Own peers {metricDisplay({entries:flag.entries,known:flag.known,total:flag.peerTotal},true)} · {flag.known}/{flag.entries} known. Check assignment and context.</p>
    </div>}
    {!reviewEligible?<p className="league-compact-empty">{peerScope==='Waiting for whale tags'?'Review comparisons unavailable until tags load.':'Marked whale · excluded from review flags and contribution highlights in this benchmark.'}</p>:insights.length>0?<div className="league-compact-highlights" aria-label="Contribution highlights">{insights.map(tag=><div className="league-compact-tag" key={tag.metric} data-tier={tag.tier}>
      <strong>{tag.label}</strong><small>{tag.tier} · {tag.known}/{tag.entries} known</small>
    </div>)}</div>:<p className="league-compact-empty">No qualifying highlights against this peer group.</p>}
    <div className="league-compact-metrics">
      {metricGroups.map(group=><section key={group.label} className="league-compact-metric-group">
        <h5>{group.label}</h5>
        <div className="league-compact-metric-scroll"><table>
          <thead><tr><th scope="col">Metric</th><th scope="col">Player</th><th scope="col">Own avg.</th><th scope="col">Rival avg.</th></tr></thead>
          <tbody>{group.metrics.map(m=>{
            const peers=playerPeerMetrics(rows,player,m);
            return <tr key={m}><th scope="row">{exportMetricLabel(m)}</th><td className="league-compact-player-value">{fmt(player.metrics[m])}{player.anomalies?.find(a=>a.metric===m)&&<small className="league-anomaly-marker">{player.anomalies.find(a=>a.metric===m)?.action==='recover'?'Estimate':'Excluded'}</small>}</td>
              <td>{metricDisplay(peers.own,true)}<small className="league-compact-coverage" aria-label={peers.own.known+' of '+peers.own.entries+' known'}>{peers.own.known}/{peers.own.entries}</small></td>
              <td>{metricDisplay(peers.other,true)}<small className="league-compact-coverage" aria-label={peers.other.known+' of '+peers.other.entries+' known'}>{peers.other.known}/{peers.other.entries}</small></td></tr>;
          })}</tbody>
        </table></div>
      </section>)}
    </div>
    <div className="league-compact-review-footer">
      <small>{peerScope} · Same class & battlefield · known/recorded peers · — = unknown</small>
      <details><summary>How comparisons work</summary>
        <p className="roster-note">Source row {player.row}. Own-guild average excludes this player. When whale exclusion is enabled for peer review, marked players are removed from both guilds' comparison groups before coverage and thresholds are calculated. Full-match totals are unchanged. Tags require {INSIGHT_MIN_PEERS}+ known peers and {INSIGHT_MIN_COVERAGE}%+ coverage. Above average: +20%; Standout: +50%; Exceptional: 2× or more. Zero baselines show raw values. Damage is cumulative, not DPS; Deaths, Damage Taken and Monster are contextual, not graded. Check role, assignments, fight time and other contributions before drawing conclusions. No overall score or automated discipline.</p>
      </details>
    </div>
  </section>;
}


export function LeaguePlayerReview({rows,field,opponent,whaleKeys,whaleReady,whalePending,whaleError,savedWorkbook,excludeWhales,onExcludeWhales,excludeReviewWhales,onExcludeReviewWhales,onReloadWhales}:{rows:ExportRow[];field:ExportBattlefield|'ALL';opponent:string;whaleKeys:ReadonlySet<string>;whaleReady:boolean;whalePending:boolean;whaleError:string;savedWorkbook:boolean;excludeWhales:boolean;onExcludeWhales:(v:boolean)=>void;excludeReviewWhales:boolean;onExcludeReviewWhales:(v:boolean)=>void;onReloadWhales:()=>void}){
  const [guild,setGuild]=useState<GuildFilter>('all');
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
  // Review cohorts must be built from the full workbook, never the filtered/paged listing.
  const reviewBlocked=savedWorkbook&&excludeReviewWhales&&!whaleReady;
  const reviewExclusionActive=excludeReviewWhales&&whaleReady;
  const peerRows=useMemo(()=>reviewBlocked?[]:filterWhaleListing(rows,whaleKeys,reviewExclusionActive),[rows,whaleKeys,reviewExclusionActive,reviewBlocked]);
  const peerScope=reviewBlocked?'Waiting for whale tags':reviewExclusionActive?'Non-whale peers':'All-player peers';
  const flags=useMemo(()=>{
    const map=new Map<string,PlayerReviewFlag>();
    if(!reviewActive)return map;
    for(const r of peerRows){
      if((field!=='ALL'&&r.field!==field)||!matchesGuild(r.guild,opponent,guild)||r.job!==job)continue;
      const flag=scopedPlayerReviewFlag(peerRows,r,job,reviewMetric);
      if(flag)map.set(key(r),flag);
    }
    return map;
  },[peerRows,field,guild,job,reviewMetric,reviewActive,opponent]);
  const matched=useMemo(()=>rows.filter(r=>(field==='ALL'||r.field===field)&&matchesGuild(r.guild,opponent,guild)&&(!job||r.job===job)&&(!query.trim()||r.player.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))&&(!flaggedOnly||flags.has(key(r))))
    .sort((a,b)=>comparePlayerMetric(a,b,metric,ascending)),[rows,field,guild,job,query,metric,ascending,flaggedOnly,flags,opponent]);
  const filtered=useMemo(()=>filterWhaleListing(matched,whaleKeys,excludeWhales),[matched,whaleKeys,excludeWhales]);
  const hiddenWhaleCount=matched.length-filtered.length;
  const current=Math.min(page,Math.max(0,Math.ceil(filtered.length/PAGE_SIZE)-1));
  const detailPrefix=useId();
  function reset(){setPage(0);setSelected('');}
  return <section className="league-class-performance">
    <h3>Individual player performance reviewer</h3>
    <p className="roster-note">Review recorded contributions by guild, class and player. Uses the battlefield selected above. Combined mode keeps Main and Sub entries separate. Sorting is numeric, not a performance verdict. Review flags are off by default; select a class and a relevant review metric to enable them.</p>
    <div className="league-export-controls">
      <div className="league-guild-filter"><span>Guild affiliation</span><div className="league-field-switch" role="group" aria-label="Guild affiliation">{([["all","All players"],["home","Aeternum"],["opponent",opponent]] as const).map(([value,label])=><button type="button" key={value} aria-pressed={guild===value} data-guild-side={value} onClick={()=>{setGuild(value);reset();}}>{label}</button>)}</div></div>
      <label>Class<select value={job} onChange={e=>{setJob(e.target.value);setReviewMetric('');setFlaggedOnly(false);reset();}}><option value="">All classes</option>{(job&&!jobs.includes(job)?[job,...jobs]:jobs).map(j=><option key={j}>{j}</option>)}</select></label>
      <label>Player search<input type="search" maxLength={128} value={query} placeholder="Character name" onChange={e=>{setQuery(e.target.value);reset();}}/></label>
      <label>Metric<select value={metric} onChange={e=>{setMetric(e.target.value as ExportMetric);reset();}}>{performanceMetrics.map(m=><option key={m} value={m}>{exportMetricLabel(m)}</option>)}</select></label>
      <label>Sort<select value={ascending?'asc':'desc'} onChange={e=>{setAscending(e.target.value==='asc');reset();}}><option value="desc">Highest first</option><option value="asc">Lowest first</option></select></label>
      <label>Review metric<select disabled={!job} value={reviewMetric} onChange={e=>{setReviewMetric(e.target.value as ExportMetric|'');setFlaggedOnly(false);reset();}}><option value="">{job?'Review flags off':'Choose a class first'}</option>{reviewContributionMetrics.map(m=><option key={m} value={m}>{exportMetricLabel(m)}</option>)}</select></label>
      {reviewActive&&<label>Review filter<select value={flaggedOnly?'flagged':'all'} onChange={e=>{setFlaggedOnly(e.target.value==='flagged');reset();}}><option value="all">All players</option><option value="flagged">Flagged for review only</option></select></label>}
    </div>
    <div className="league-whale-controls">
      <label><input type="checkbox" checked={excludeWhales} disabled={!whaleReady||whalePending} onChange={e=>{onExcludeWhales(e.target.checked);reset();}}/> Exclude whales from listing</label>
      <label><input type="checkbox" checked={excludeReviewWhales} disabled={whalePending||!savedWorkbook} onChange={e=>{onExcludeReviewWhales(e.target.checked);reset();}}/> Exclude whales from peer review</label>
      {savedWorkbook&&<button type="button" disabled={whalePending} onClick={onReloadWhales}>Refresh tags</button>}
      <small>Manage whale designations in Members → Member Registry. </small>
      <small>{!savedWorkbook?'Preview uses all players. Manage saved whale tags in Member Registry.':reviewBlocked?'Waiting for whale tags; review flags and peer averages are paused.':!whaleReady?'Whale tags unavailable. All-player benchmark selected.':reviewExclusionActive?'Marked whales are not flagged and do not count toward peer averages. Full-match class totals are unchanged.':'All-player benchmark selected. Marked whales can be assessed even if hidden from the listing.'}</small>
    </div>
    {whaleError&&<p className="phase-error" role="alert">{whaleError}. Use Refresh tags to retry.</p>}
    {reviewActive?<p className="roster-note">Reviewing {job} · {exportMetricLabel(reviewMetric)} · {peerScope}. Flags require at least {REVIEW_BELOW_PERCENT}% below own-guild class peers, {INSIGHT_MIN_PEERS}+ known peers and {INSIGHT_MIN_COVERAGE}%+ coverage. Check assignments before concluding.</p>:<p className="roster-note">Review flags off. Choose a class, then a relevant contribution (e.g. healing or revives for support assignments). Sorting by damage alone never flags players.</p>}
    <p role="status">{filtered.length} matching battlefield entries{hiddenWhaleCount>0&&' · '+hiddenWhaleCount+' whale entries hidden'}{reviewActive&&` · ${filtered.filter(r=>flags.has(key(r))).length} flagged for ${exportMetricLabel(reviewMetric)}`}</p>
    <div className="league-merged-table league-player-table">
      <table><thead><tr><th>Player</th><th>Guild</th><th>Class</th><th>Field</th><th>{exportMetricLabel(metric)}</th><th>Review</th></tr></thead>
      <tbody>{filtered.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE).map(r=>{
        const expanded=selected===key(r);
        const flag=flags.get(key(r))??null;
        const id=detailPrefix+'-'+r.field+'-'+r.row;
        return <Fragment key={key(r)}>
          <tr data-guild-side={guildSide(r.guild,opponent)} className={expanded?'league-player-expanded':''}>
            <td><div className="league-player-name"><span>{r.player}</span>{whaleReady&&whaleKeys.has(whaleKey(r))&&<span className="registry-whale-label">🐋 Whale</span>}</div>{flag&&<small className="league-review-flag">⚑ Flagged: {exportMetricLabel(flag.metric)}</small>}{reviewExclusionActive&&whaleKeys.has(whaleKey(r))&&<small className="roster-note">Excluded from peer review</small>}</td><td><GuildAffiliation guild={r.guild} opponent={opponent}/></td><td><LeagueJob job={r.job}/></td><td>{r.field}</td><td>{fmt(r.metrics[metric])}</td>
            <td><button type="button" aria-label={(expanded?'Close review for ':'Review ')+r.player+' ('+r.field+')'} aria-expanded={expanded} aria-controls={expanded?id:undefined} onClick={()=>setSelected(old=>old===key(r)?'':key(r))}>
              {expanded?'Close ▴':'Review ▾'}
            </button></td>
          </tr>
          {expanded&&<tr className="league-player-detail-row" data-guild-side={guildSide(r.guild,opponent)}><td colSpan={6}>
            <PlayerDetail player={r} rows={peerRows} id={id} flag={flag} peerScope={peerScope} reviewEligible={!reviewBlocked&&(!reviewExclusionActive||!whaleKeys.has(whaleKey(r)))}/>
          </td></tr>}
        </Fragment>;
      })}{!filtered.length&&<tr><td colSpan={6}>{reviewBlocked&&flaggedOnly?'Review flags are paused until whale tags load.':'No matching players. Adjust your filters to see more entries.'}</td></tr>}</tbody></table>
    </div>
    <div className="league-export-controls"><button type="button" disabled={current===0} onClick={()=>{setPage(current-1);setSelected('');}}>Previous</button><span>{filtered.length?current*PAGE_SIZE+1:0}–{Math.min(filtered.length,(current+1)*PAGE_SIZE)} of {filtered.length}</span><button type="button" disabled={(current+1)*PAGE_SIZE>=filtered.length} onClick={()=>{setPage(current+1);setSelected('');}}>Next</button></div>

  </section>;
}
