import {useMemo} from 'react';
import {ClassBadge,classAccent} from './ClassBadge';
import {guildSide,guildComparison,comparisonWidths} from './lib/league-guild-comparison';
import {metricDisplay,exportMetricLabel,type ExportRow,type ExportBattlefield} from './lib/league-export';
export function GuildAffiliation({guild,opponent}:{guild:string;opponent:string}){
 const side=guildSide(guild,opponent);
 return <span className="league-affiliation" data-guild-side={side}><span className="league-affiliation-symbol" aria-hidden="true">{side==='home'?'◆':side==='opponent'?'◇':'?'}</span><span>{guild} <small>· {side==='home'?'Home':side==='opponent'?'Opponent':'Unknown affiliation'}</small></span></span>;
}
export function LeagueJob({job}:{job:string}){
 return <span className="league-job-label" style={classAccent(job)}><ClassBadge job={job}/><span>{job}</span></span>;
}
export function LeagueGuildComparison({rows,field,opponent,onField}:{rows:ExportRow[];field:ExportBattlefield|'ALL';opponent:string;onField:(v:ExportBattlefield|'ALL')=>void}){
 const summary=useMemo(()=>guildComparison(rows,field,opponent),[rows,field,opponent]);
 return <section className="roster-card league-guild-comparison" aria-label="Guild performance comparison">
  <div className="roster-card-title"><div><span className="roster-eyebrow">BATTLE INTELLIGENCE</span><h2>Guild performance comparison</h2><p>Recorded totals · all players, including marked whales</p></div><div className="league-field-switch" role="group" aria-label="Guild comparison battlefield">{(['MAIN','SUB','ALL'] as const).map(f=><button key={f} type="button" aria-pressed={field===f} onClick={()=>onField(f)}>{f==='MAIN'?'Main':f==='SUB'?'Sub':'Combined'}</button>)}</div></div>
  <div className="league-duel-heading"><div data-guild-side="home"><GuildAffiliation guild="Aeternum" opponent={opponent}/><strong>{summary.entries[0]}</strong><small>Recorded battlefield entries</small></div><span>VS</span><div data-guild-side="opponent"><GuildAffiliation guild={opponent} opponent={opponent}/><strong>{summary.entries[1]}</strong><small>Recorded battlefield entries</small></div></div>
  {summary.metrics.map(({metric,home,opponent:rival})=>{
   const [left,right]=comparisonWidths(home,rival);
   return <div key={metric} className="league-duel-metric"><h3>{exportMetricLabel(metric)}</h3><div className="league-duel-values">
    <div data-guild-side="home"><strong>{home.estimated?'≈ ':''}{metricDisplay(home,false)}</strong><small>{home.known}/{home.entries} known{home.estimated?' · '+home.estimated+' estimated':''}</small><div className="league-duel-track"><i style={{width:left+'%'}}/></div></div>
    <div data-guild-side="opponent"><strong>{rival.estimated?'≈ ':''}{metricDisplay(rival,false)}</strong><small>{rival.known}/{rival.entries} known{rival.estimated?' · '+rival.estimated+' estimated':''}</small><div className="league-duel-track"><i style={{width:right+'%'}}/></div></div>
   </div></div>;
  })}
  <p className="roster-note">Combined sums recorded Main and Sub entries, not unique players. Unknown values are not zero; totals with incomplete coverage may not be comparable. Bars use the same scale for both guilds in each metric. Damage is cumulative, not DPS; damage taken is context, not a score.</p>
 </section>;
}
