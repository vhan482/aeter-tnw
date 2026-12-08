import type {ExportRow,ExportMetric,ExportBattlefield,MetricBucket} from './league-export';
export const HOME_GUILD='Aeternum';
export type GuildSide='home'|'opponent'|'unknown';
export type GuildFilter='all'|'home'|'opponent';
export function guildSide(guild:string,opponent:string):GuildSide{
 return guild===HOME_GUILD?'home':guild===opponent?'opponent':'unknown';
}
export function matchesGuild(guild:string,opponent:string,filter:GuildFilter){
 const side=guildSide(guild,opponent);
 return side!=='unknown'&&(filter==='all'||side===filter);
}
export const comparisonMetrics=['Player Damage','Building Damage','Kill','Heal','Revive','Assist','Endure'] as const satisfies readonly ExportMetric[];
export type ComparisonBucket=MetricBucket&{estimated:number};
export function guildComparison(rows:ExportRow[],field:ExportBattlefield|'ALL',opponent:string){
 const scoped=rows.filter(r=>(field==='ALL'||r.field===field)&&matchesGuild(r.guild,opponent,'all'));
 const home=scoped.filter(r=>guildSide(r.guild,opponent)==='home'),rival=scoped.filter(r=>guildSide(r.guild,opponent)==='opponent');
 function bucket(entries:ExportRow[],metric:ExportMetric):ComparisonBucket{
  let total=0n,known=0,estimated=0;
  for(const r of entries){const n=r.metrics[metric];if(n==null)continue;total+=BigInt(n);known++;if(r.anomalies?.some(a=>a.metric===metric&&a.action==='recover'))estimated++;}
  return {total,known,entries:entries.length,estimated};
 }
 return {entries:[home.length,rival.length] as const,metrics:comparisonMetrics.map(metric=>({metric,home:bucket(home,metric),opponent:bucket(rival,metric)}))};
}
// Common scale for both bars; display-only rounding, exact totals remain BigInt.
export function comparisonWidths(a:MetricBucket,b:MetricBucket):[number,number]{
 const max=a.total>b.total?a.total:b.total;
 if(max===0n)return [0,0];
 return [a,b].map(v=>v.known?Number(v.total*10000n/max)/100:0) as [number,number];
}
