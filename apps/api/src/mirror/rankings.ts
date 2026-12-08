type Subject={memberId:string;damageEstimate:string;gearContext?:{gearScore:number|null;job:string|null}|null;marked:boolean};
type Ratio={n:bigint;d:bigint};
export type RankBucket={rank:number|null;known:number;entries:number};
export type MirrorRanks={damage:{guild:RankBucket;class:RankBucket|null};cp:{guild:RankBucket;class:RankBucket|null}};
function ratio(row:Subject,metric:'damage'|'cp'):Ratio|null{
 const gr=row.gearContext?.gearScore;
 if(metric==='cp'&&(gr==null||!Number.isSafeInteger(gr)||gr<=0))return null;
 return {n:BigInt(row.damageEstimate),d:metric==='damage'?1n:BigInt(gr!)};
}
/** Exact, session-local descriptive ranks. Known zero counts in coverage but has no positive rank. */
export function rankSession(rows:Subject[],excludeWhales:boolean,subjectId?:string):Map<string,MirrorRanks>{
 const eligible=rows.filter(r=>!excludeWhales||!r.marked);
 return new Map(rows.filter(r=>!subjectId||r.memberId===subjectId).map(row=>{
   const job=row.gearContext?.job;
   const byClass=job?eligible.filter(r=>r.gearContext?.job===job):null;
   function metricRanks(metric:'damage'|'cp'){
     const value=ratio(row,metric);
     const bucket=(group:Subject[]):RankBucket=>{
       const known=group.flatMap(r=>{const v=ratio(r,metric);return v?[v]:[];});
       return {rank:(!excludeWhales||!row.marked)&&value&&value.n>0n?1+known.filter(q=>q.n*value.d>value.n*q.d).length:null,known:known.length,entries:group.length};
     };
     return {guild:bucket(eligible),class:byClass?bucket(byClass):null};
   }
   return [row.memberId,{damage:metricRanks('damage'),cp:metricRanks('cp')}];
 }));
}
