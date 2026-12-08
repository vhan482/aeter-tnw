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
export type NotableField=ExportBattlefield|'ALL';
export function notableClasses(rows:ExportRow[],guild:string,field:NotableField){
 return [...new Set(rows.filter(r=>r.guild===guild&&(field==='ALL'||r.field===field)).map(r=>r.job))].sort((a,b)=>a.localeCompare(b));
}
/** Rank known positive observations. Empty job means all recorded classes.
 * Combined keeps the best known observation per exact guild/name, not a sum.
 * The selected row preserves its recorded class, battlefield and anomaly provenance.
 * Ties share rank; deterministic ordering breaks the five-entry cutoff. */
export function notableMentions(rows:ExportRow[],guild:string,field:NotableField,job:string,metric:ExportMetric,marked:ReadonlySet<string>,includeWhales:boolean){
 const eligible=rows.filter(r=>r.guild===guild&&(field==='ALL'||r.field===field)&&(!job||r.job===job)&&(includeWhales||!marked.has(whaleKey(r))));
 const compare=(a:ExportRow,b:ExportRow)=>a.player.localeCompare(b.player)||a.field.localeCompare(b.field)||a.row-b.row;
 const best=new Map<string,ExportRow>();
 for(const row of eligible){
   const key=whaleKey(row),previous=best.get(key);
   const value=row.metrics[metric],prior=previous?.metrics[metric];
   if(!previous||(value!=null&&(prior==null||value>prior||(value===prior&&compare(row,previous)<0))))best.set(key,row);
 }
 const candidates=field==='ALL'?[...best.values()]:eligible;
 const known=candidates.filter(r=>r.metrics[metric]!=null);
 const ranked=known.filter(r=>r.metrics[metric]!>0).sort((a,b)=>b.metrics[metric]!-a.metrics[metric]!||compare(a,b));
 const top=ranked.slice(0,5).map(row=>({player:row.player,job:row.job,field:row.field,rank:ranked.findIndex(r=>r.metrics[metric]===row.metrics[metric])+1,value:row.metrics[metric]!,row:row.row,marked:marked.has(whaleKey(row)),estimated:!!row.anomalies?.some(a=>a.metric===metric&&a.action==='recover'),key:row.field+':'+row.row}));
 return {top,eligible:candidates.length,known:known.length,positive:ranked.length,tiedAtCutoff:ranked.length>5&&ranked[4].metrics[metric]===ranked[5].metrics[metric]};
}
