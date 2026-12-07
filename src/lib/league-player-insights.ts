import {playerPeerMetrics,exportMetricLabel,type ExportRow,type ExportMetric,type MetricBucket} from './league-export';

export const INSIGHT_MIN_PEERS=3;
export const INSIGHT_MIN_COVERAGE=75;
export type InsightTier='Above average'|'Standout'|'Exceptional'|'Zero-peer baseline';
export type PlayerInsight={
  metric:ExportMetric;
  label:string;
  tier:InsightTier;
  known:number;
  entries:number;
  value:number;
  peerTotal:bigint;
};
const contributionMetrics:readonly ExportMetric[]=['Kill','Assist','Player Damage','Building Damage','Heal','Revive','Flag Repair','Boss Kill','Boss Damage'];
const metricLabels:Partial<Record<ExportMetric,string>>={
  Kill:'Kills',Assist:'Assists',Heal:'Healing',Revive:'Revives','Flag Repair':'Flag repairs','Boss Kill':'Boss kills'
};

/** Match-local, descriptive contribution tags, never a universal player score.
 * Exact integer arithmetic handles large damage values without floating point
 * threshold errors. Unknown, low-coverage and tiny cohorts yield no tag.
 */
export function contributionInsight(metric:ExportMetric,value:number|null|undefined,peer:MetricBucket):PlayerInsight|null{
  if(!contributionMetrics.includes(metric)||value==null||!Number.isSafeInteger(value)||value<=0||
    peer.known<INSIGHT_MIN_PEERS||peer.known>peer.entries||
    peer.known*100<peer.entries*INSIGHT_MIN_COVERAGE||peer.total<0n)return null;
  const label=metricLabels[metric]??exportMetricLabel(metric);
  const scaled=BigInt(value)*BigInt(peer.known);
  const common={metric,known:peer.known,entries:peer.entries,value,peerTotal:peer.total};
  if(peer.total===0n)return {...common,label:label+': '+value.toLocaleString('en-US')+' vs 0 peer average',tier:'Zero-peer baseline'};
  if(scaled*100n<peer.total*120n)return null;
  const tier:InsightTier=scaled>=peer.total*2n?'Exceptional':scaled*100n>=peer.total*150n?'Standout':'Above average';
  // Round down for display, so a tag never overstates the comparison.
  const multiple=scaled>=peer.total*2n;
  const tenths=scaled*10n/peer.total;
  const multipleLabel=(tenths/10n).toLocaleString('en-US')+(tenths%10n===0n?'':'.'+String(tenths%10n));
  const percent=(scaled-peer.total)*100n/peer.total;
  return {...common,tier,label:label+': '+(multiple?multipleLabel+'× peer average':'+'+percent.toLocaleString('en-US')+'% vs peers')};
}
export function playerContributionInsights(rows:ExportRow[],player:ExportRow,cohort:'own'|'other'):PlayerInsight[]{
  return contributionMetrics.flatMap(metric=>{
    const peer=playerPeerMetrics(rows,player,metric)[cohort];
    const insight=contributionInsight(metric,player.metrics[metric],peer);
    return insight?[insight]:[];
  });
}

export const REVIEW_BELOW_PERCENT=30;
export type PlayerReviewFlag={metric:ExportMetric;label:string;known:number;entries:number;value:number;peerTotal:bigint};
/** Only the officer's selected contribution metric is assessed. This is
 * an invitation to review match context, never an automatic player grade. */
export function lowContributionFlag(metric:ExportMetric,value:number|null|undefined,peer:MetricBucket):PlayerReviewFlag|null{
  if(!contributionMetrics.includes(metric)||value==null||!Number.isSafeInteger(value)||value<0||
    peer.known<INSIGHT_MIN_PEERS||peer.known>peer.entries||
    peer.known*100<peer.entries*INSIGHT_MIN_COVERAGE||peer.total<=0n)return null;
  const scaled=BigInt(value)*BigInt(peer.known);
  if(scaled*100n>peer.total*BigInt(100-REVIEW_BELOW_PERCENT))return null;
  const percent=(peer.total-scaled)*100n/peer.total;
  return {metric,label:(metricLabels[metric]??exportMetricLabel(metric))+': '+percent.toLocaleString('en-US')+'% below peer average',
    value,known:peer.known,entries:peer.entries,peerTotal:peer.total};
}
export function playerReviewFlag(rows:ExportRow[],player:ExportRow,metric:ExportMetric):PlayerReviewFlag|null{
  return lowContributionFlag(metric,player.metrics[metric],playerPeerMetrics(rows,player,metric).own);
}

/** Explicit class and contribution metric are required before review flags
 * are produced. Display/sort metrics never implicitly enable review mode. */
export const reviewContributionMetrics=contributionMetrics;
export function scopedPlayerReviewFlag(rows:ExportRow[],player:ExportRow,job:string,metric:ExportMetric|''):PlayerReviewFlag|null{
  if(!job||!metric||player.job!==job||!reviewContributionMetrics.includes(metric))return null;
  return playerReviewFlag(rows,player,metric);
}
