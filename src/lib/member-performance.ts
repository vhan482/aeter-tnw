import {performanceMetrics,type ExportMetric,type ExportRow,type ExportBattlefield,metricDisplay} from './league-export';
export type PeerBucket={entries:number;known:number;total:string};
export type Peers=Record<string,{own:PeerBucket;other:PeerBucket}>;
export type RankBucket={rank:number|null;known:number;entries:number};
export type MetricRanks=Record<string,{guild:RankBucket;class:RankBucket}>;
export type PerformanceEntry={id:string;matchId:string;occurredAt:string;opponentGuild:string;result:string|null;player:ExportRow;marked:boolean;allPeers:Peers;nonWhalePeers:Peers;allRanks?:MetricRanks;nonWhaleRanks?:MetricRanks;guildTotals?:Record<string,PeerBucket>};
export type PerformanceHistory={name:string;truncated:boolean;matchCount:number;entries:PerformanceEntry[]};
export const performanceGroups:{label:string;metrics:ExportMetric[]}[]=[
 {label:'Combat & support',metrics:['Player Damage','Endure','Heal','Kill','Deaths','Assist','Revive']},
 {label:'Objectives',metrics:['Building Damage','Boss Damage','Boss Kill','Flag Repair','Monster']}
];
export function summarizePerformance(entries:PerformanceEntry[],field:ExportBattlefield){
 const rows=entries.filter(e=>e.player.field===field);
 const metrics=Object.fromEntries(performanceMetrics.map(m=>{
   const known=rows.filter(e=>e.player.metrics[m]!=null);
   const bucket={entries:rows.length,known:known.length,total:known.reduce((s,e)=>s+BigInt(e.player.metrics[m]!),0n)};
   return [m,{known:bucket.known,entries:bucket.entries,total:metricDisplay(bucket,false),average:metricDisplay(bucket,true),estimated:known.filter(e=>e.player.anomalies?.some(a=>a.metric===m&&a.action==='recover')).length}];
 }));
 return {rows,metrics};
}
export function peerBucket(entry:PerformanceEntry,metric:ExportMetric,exclude:boolean,cohort:'own'|'other'){
 return (exclude?entry.nonWhalePeers:entry.allPeers)[metric][cohort];
}
export function peerText(bucket:PeerBucket){return metricDisplay({...bucket,total:BigInt(bucket.total)},true);}
export function peerNumber(bucket:PeerBucket){return bucket.known?Number(BigInt(bucket.total))/bucket.known:null;}
export function chronologicalEntries(rows:PerformanceEntry[]){
 return [...rows].sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt)||a.id.localeCompare(b.id));
}

export function rankBucket(entry:PerformanceEntry,metric:ExportMetric,exclude:boolean){return (exclude?entry.nonWhaleRanks:entry.allRanks)?.[metric];}

/** Contextual ratios only: known inputs and positive denominator, exact decimal text. */
export function contributionRatios(entry:PerformanceEntry){
 const m=entry.player.metrics;
 const ratio=(n:bigint|null,d:bigint|null,scale=1n)=>{if(n===null||d===null||d<=0n)return null;const v=(n*scale*100n+d/2n)/d;return (v/100n).toString()+'.'+(v%100n).toString().padStart(2,'0');};
 const val=(key:ExportMetric)=>m[key]==null?null:BigInt(m[key]!);
 const kills=val('Kill'),assists=val('Assist'),deaths=val('Deaths');
 const share=(metric:ExportMetric)=>{const b=entry.guildTotals?.[metric];return {value:b?ratio(val(metric),BigInt(b.total),100n):null,coverage:b?b.known+'/'+b.entries:null};};
 return {kda:ratio(kills===null||assists===null?null:kills+assists,deaths),damagePerKill:ratio(val('Player Damage'),kills),damageTakenPerDeath:ratio(val('Endure'),deaths),damageShare:share('Player Damage'),healingShare:share('Heal'),buildingShare:share('Building Damage'),reviveShare:share('Revive')};
}
