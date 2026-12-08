import {useMemo,useState} from 'react';
import {LeagueJob} from './LeagueGuildComparison';
import {classPerformance,metricDisplay,performanceMetrics,exportMetricLabel,type ExportRow,type ExportBattlefield,type ExportMetric,type MetricBucket} from './lib/league-export';

export function LeagueClassPerformance({rows,field,opponent,visible,order,reverse}:{
  rows:ExportRow[];field:ExportBattlefield|'ALL';opponent:string;visible:string[];order:string[];reverse:boolean;
}){
  const [metric,setMetric]=useState<ExportMetric>('Player Damage');
  const [average,setAverage]=useState(true);
  const [sort,setSort]=useState('difference');
  const value=(b:MetricBucket)=>b.known?Number(b.total)/(average?b.known:1):null;
  const stats=useMemo(()=>classPerformance(rows,field,opponent,metric),[rows,field,opponent,metric]);
  const classes=stats.filter(r=>visible.includes(r.job)).sort((a,b)=>{
    if(sort==='lineup')return order.indexOf(a.job)-order.indexOf(b.job);
    if(sort==='name')return a.job.localeCompare(b.job);
    const score=(r:typeof a)=>{
      const x=value(r.own),y=value(r.other);
      if(sort==='own')return x??-1;
      if(sort==='other')return y??-1;
      return x===null||y===null?-1:Math.abs(x-y);
    };
    return score(b)-score(a)||a.job.localeCompare(b.job);
  });
  const max=Math.max(1,...classes.flatMap(r=>[value(r.own)??0,value(r.other)??0]));
  function bar(b:MetricBucket,own:boolean,left:boolean){
    const v=value(b);
    return <div className={left?'league-export-left':''}>
      <strong>{metricDisplay(b,average)}</strong>
      <small className="league-export-coverage">{b.known}/{b.entries} known</small>
      <div className="league-export-track"><div className={own?'league-export-own':'league-export-other'} style={{width:(v??0)/max*100+'%'}}/></div>
    </div>;
  }
  return <section className="league-class-performance">
    <h3>Class performance comparison</h3>
    <p className="roster-note">Uses the selected battlefield and visible classes above. Totals and averages include known values only; averages divide by entries with a known metric. Missing values are not zero. Combined averages are per battlefield entry, not unique player.</p>
    <div className="league-export-controls">
      <label>Metric<select value={metric} onChange={e=>setMetric(e.target.value as ExportMetric)}>{performanceMetrics.map(m=><option key={m} value={m}>{exportMetricLabel(m)}</option>)}</select></label>
      <label>Aggregation<select value={average?'average':'total'} onChange={e=>setAverage(e.target.value==='average')}><option value="average">Average per known entry</option><option value="total">Total (known entries)</option></select></label>
      <label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option value="difference">Largest known difference</option><option value="own">Aeternum performance</option><option value="other">Opponent performance</option><option value="lineup">Match lineup order</option><option value="name">Alphabetical</option></select></label>
    </div>
    <div className="league-export-grid league-export-heading"><strong className={reverse?'league-team-opponent':'league-team-home'}>{reverse?opponent:'Aeternum'}</strong><strong>Class</strong><strong className={reverse?'league-team-home':'league-team-opponent'}>{reverse?'Aeternum':opponent}</strong></div>
    {classes.map(r=><div className="league-export-grid" key={r.job}>
      {bar(reverse?r.other:r.own,!reverse,true)}
      <div className="league-export-job"><strong><LeagueJob job={r.job}/></strong></div>
      {bar(reverse?r.own:r.other,reverse,false)}
    </div>)}
    {!classes.length&&<p>No visible classes in this battlefield.</p>}
    <p className="roster-note">Damage Taken is the original Endure column; Monster remains an original export label. Damage values are accumulated totals, not DPS. Differences do not establish causation or a universal class ranking.</p>
  </section>;
}
