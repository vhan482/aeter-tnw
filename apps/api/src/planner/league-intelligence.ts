import type {ExportRow} from '../league/workbook.js';
import {mergeLeagueRows,type LeagueTabRow} from '../league/metrics.js';
export const plannerMetrics=['Kill','Assist','Player Damage','Building Damage','Heal','Endure','Deaths','Revive','Flag Repair','Boss Kill','Boss Damage'] as const;
export type PlannerMetric=typeof plannerMetrics[number];
export type FieldStats={field:'MAIN'|'SUB';metrics:Partial<Record<PlannerMetric,string|null>>;estimated:PlannerMetric[];job:string|null};
type Profile={id:string;characterName:string};
type Alias={memberId:string;alias:string};
const fold=(s:string)=>s.trim().normalize('NFC').toLowerCase();
export function workbookPlannerStats(rows:ExportRow[],profiles:Profile[],aliases:Alias[]){
 const candidates=new Map<string,Set<string>>();
 const add=(name:string,id:string)=>{const k=fold(name),ids=candidates.get(k)??new Set<string>();ids.add(id);candidates.set(k,ids);};
 profiles.forEach(p=>add(p.characterName,p.id));aliases.forEach(a=>add(a.alias,a.memberId));
 const exact=new Map(profiles.map(p=>[p.characterName,p.id])),result=new Map<string,FieldStats[]>(),seen=new Map<string,number>();
 const own=rows.filter(r=>r.guild==='Aeternum');
 for(const r of own){const k=r.field+':'+fold(r.player);seen.set(k,(seen.get(k)??0)+1);}
 for(const r of own){
  const id=exact.get(r.player);if(!id||candidates.get(fold(r.player))?.size!==1||seen.get(r.field+':'+fold(r.player))!==1)continue;
  const stats:FieldStats={field:r.field,job:r.job,metrics:{},estimated:[]};
  for(const metric of plannerMetrics){const n=r.metrics[metric];stats.metrics[metric]=n!=null&&Number.isSafeInteger(n)&&n>=0?String(n):null;if(stats.metrics[metric]!=null&&r.anomalies?.some(a=>a.metric===metric&&a.action==='recover'))stats.estimated.push(metric);}
  result.set(id,[...(result.get(id)??[]),stats]);
 }
 return result;
}
export function screenshotPlannerStats(rows:LeagueTabRow[]){
 const result=new Map<string,FieldStats[]>();
 for(const r of mergeLeagueRows(rows)){
  const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?String(v):null;
  const metrics:FieldStats['metrics']={'Kill':count(r.kills),'Assist':count(r.assists),'Deaths':count(r.deaths),'Player Damage':r.totalPlayerDamageEstimate,'Building Damage':r.totalBuildingDamageEstimate,'Heal':r.healingEstimate,'Endure':r.damageTakenEstimate,'Revive':count(r.support?.metrics.revives),'Flag Repair':count(r.strategy?.metrics.flagRepairs),'Boss Kill':count(r.strategy?.metrics.bossFinishers),'Boss Damage':r.bossDamageEstimate};
  // Screenshot amounts are display estimates; unknown strategy labels are not reinterpreted.
  const estimated=(['Player Damage','Building Damage','Heal','Endure','Boss Damage'] as const).filter(m=>metrics[m]!=null);
  result.set(r.memberId,[...(result.get(r.memberId)??[]),{field:r.battlefield,job:null,metrics,estimated}]);
 }
 return result;
}
