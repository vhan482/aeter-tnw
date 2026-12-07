import {knownGearScore,type MemberExportRow} from './member-export';
export type OverviewEntry={row:MemberExportRow;state:'matched'|'new'|'review';reason:string|null;combatRole?:string|null};
export const roleLabels=['Tank','DPS','Healer','Support','Flex','Unassigned'] as const;
export function dossierOverview(entries:OverviewEntry[]){
  const roles=Object.fromEntries(roleLabels.map(r=>[r,0])) as Record<typeof roleLabels[number],number>;
  const classes=new Map<string|null,number>();
  const ranked:{player:string;job:string|null;score:number}[]=[];
  let total=0n;
  for(const e of entries){
    const row=e.row,score=knownGearScore(row);
    classes.set(row.job,(classes.get(row.job)??0)+1);
    const role=e.state==='matched'&&!e.reason?roleLabels.find(r=>r!=='Unassigned'&&r===e.combatRole):undefined;
    roles[role??'Unassigned']++;
    if(score!==null){total+=BigInt(score);ranked.push({player:row.player,job:row.job,score});}
  }
  const known=ranked.length,count=entries.length;
  return {count,known,total:known?total:null,average:known?total/BigInt(known):null,roles,assigned:count-roles.Unassigned,
    classes:[...classes].map(([job,count])=>({job,count})).sort((a,b)=>b.count-a.count||(a.job??'').localeCompare(b.job??'')),
    top:ranked.sort((a,b)=>b.score-a.score||a.player.localeCompare(b.player)).slice(0,10),
    matched:entries.filter(e=>e.state==='matched').length,awaiting:entries.filter(e=>e.state==='new').length,review:entries.filter(e=>e.state==='review'||!!e.reason).length};
}
