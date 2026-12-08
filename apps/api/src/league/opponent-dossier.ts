import type {ExportRow} from './workbook.js';
export type Encounter={id:string;matchId:string;occurredAt:Date;stage:string|null;result:string|null;rows:ExportRow[]};
export function opponentDossier(records:Encounter[],guild:string){
 const players=new Map<string,{name:string;encounters:number;lastSeen:string;lastFields:Set<string>;lastClasses:Set<string>;main:number;sub:number}>();
 const classes=new Map<string,{job:string;main:number;sub:number}>();
 const orderedRecords=[...records].sort((a,b)=>b.occurredAt.getTime()-a.occurredAt.getTime()||b.id.localeCompare(a.id));
 const history=orderedRecords.map(record=>{
  const rows=record.rows.filter(r=>r.guild===guild&&guild!=='Aeternum');
  const names=new Map<string,ExportRow[]>();
  for(const row of rows){const group=names.get(row.player)??[];group.push(row);names.set(row.player,group);}
  for(const [name,observed] of names){
   let p=players.get(name);
   if(!p){p={name,encounters:0,lastSeen:record.occurredAt.toISOString(),lastFields:new Set(observed.map(r=>r.field)),lastClasses:new Set(observed.map(r=>r.job)),main:0,sub:0};players.set(name,p);}
   p.encounters++;if(observed.some(r=>r.field==='MAIN'))p.main++;if(observed.some(r=>r.field==='SUB'))p.sub++;
  }
  if(record===orderedRecords[0])for(const row of rows){
   const c=classes.get(row.job)??{job:row.job,main:0,sub:0};if(row.field==='MAIN')c.main++;else c.sub++;classes.set(row.job,c);
  }
  return {id:record.id,matchId:record.matchId,occurredAt:record.occurredAt.toISOString(),stage:record.stage,result:record.result,players:names.size,main:rows.filter(r=>r.field==='MAIN').length,sub:rows.filter(r=>r.field==='SUB').length};
 });
 const results={wins:0,losses:0,draws:0,unknown:0};
 for(const h of history){if(h.result==='WIN')results.wins++;else if(h.result==='LOSS')results.losses++;else if(h.result==='DRAW')results.draws++;else results.unknown++;}
 const ordered=[...players.values()].sort((a,b)=>b.encounters-a.encounters||b.lastSeen.localeCompare(a.lastSeen)||a.name.localeCompare(b.name));
 return {history,results,observedPlayers:players.size,returningPlayers:ordered.filter(p=>p.encounters>1).length,
  latestComposition:[...classes.values()].sort((a,b)=>b.main+b.sub-a.main-a.sub||a.job.localeCompare(b.job)),
  players:ordered.slice(0,200).map(p=>({...p,lastFields:[...p.lastFields].sort(),lastClasses:[...p.lastClasses].sort()})),playersTruncated:ordered.length>200};
}
