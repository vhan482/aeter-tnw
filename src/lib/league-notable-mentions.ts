import {type ExportBattlefield,type ExportMetric,type ExportRow} from './league-export';
import {whaleKey} from './league-whales';
export const notableMetrics:readonly {metric:ExportMetric;label:string}[]=[
 {metric:'Kill',label:'Most kills'},
 {metric:'Revive',label:'Most revives'},
 {metric:'Endure',label:'Most damage taken'},
 {metric:'Building Damage',label:'Most building damage'},
 {metric:'Assist',label:'Most assists'},
 {metric:'Player Damage',label:'Most player damage dealt'}
];
export function notableClasses(rows:ExportRow[],guild:string,field:ExportBattlefield){
 return [...new Set(rows.filter(r=>r.guild===guild&&r.field===field).map(r=>r.job))].sort((a,b)=>a.localeCompare(b));
}
/** Rank only positive known recorded values within an exact match/guild/class/field.
 * Ties share a rank; alphabetical order, then source row, breaks the five-entry cutoff. */
export function notableMentions(rows:ExportRow[],guild:string,field:ExportBattlefield,job:string,metric:ExportMetric,marked:ReadonlySet<string>,includeWhales:boolean){
 const eligible=rows.filter(r=>r.guild===guild&&r.field===field&&r.job===job&&(includeWhales||!marked.has(whaleKey(r))));
 const known=eligible.filter(r=>r.metrics[metric]!=null);
 const ranked=known.filter(r=>r.metrics[metric]!>0).sort((a,b)=>b.metrics[metric]!-a.metrics[metric]!||a.player.localeCompare(b.player)||a.row-b.row);
 const top=ranked.slice(0,5).map(row=>({player:row.player,rank:ranked.findIndex(r=>r.metrics[metric]===row.metrics[metric])+1,value:row.metrics[metric]!,row:row.row,marked:marked.has(whaleKey(row)),estimated:!!row.anomalies?.some(a=>a.metric===metric&&a.action==='recover'),key:row.field+':'+row.row}));
 return {top,eligible:eligible.length,known:known.length,positive:ranked.length,tiedAtCutoff:ranked.length>5&&ranked[4].metrics[metric]===ranked[5].metrics[metric]};
}
