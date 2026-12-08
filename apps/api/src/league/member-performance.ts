import {exportHeaders,type ExportRow} from './workbook.js';
const metrics=exportHeaders.slice(3);
const key=(r:{guild:string;player:string})=>JSON.stringify([r.guild,r.player]);
export function memberMatchEntries(rows:ExportRow[],name:string,whales:ReadonlySet<string>){
  return rows.filter(r=>r.guild==='Aeternum'&&r.player===name).map(player=>{
    function peers(exclude:boolean){
      const cohort=rows.filter(r=>r.field===player.field&&r.job===player.job&&key(r)!==key(player)&&(!exclude||!whales.has(key(r))));
      return Object.fromEntries(metrics.map(metric=>{
        const bucket=(own:boolean)=>{
          const group=cohort.filter(r=>(r.guild===player.guild)===own);
          const known=group.flatMap(r=>r.metrics[metric]==null?[]:[r.metrics[metric]!]);
          return {entries:group.length,known:known.length,total:known.reduce((sum,n)=>sum+BigInt(n),0n).toString()};
        };
        return [metric,{own:bucket(true),other:bucket(false)}];
      }));
    }
    function ranks(exclude:boolean){
      const cohort=rows.filter(r=>r.guild===player.guild&&r.field===player.field&&(!exclude||!whales.has(key(r))));
      return Object.fromEntries(metrics.map(metric=>{
        const value=player.metrics[metric];
        const bucket=(group:ExportRow[])=>{
          const known=group.filter(r=>r.metrics[metric]!=null);
          // Deaths and Monster are context only: no inferred performance direction.
          const eligible=!(exclude&&whales.has(key(player)))&&value!=null&&value>0&&metric!=='Deaths'&&metric!=='Monster';
          return {rank:eligible?1+known.filter(r=>r.metrics[metric]!>value!).length:null,known:known.length,entries:group.length};
        };
        return [metric,{guild:bucket(cohort),class:bucket(cohort.filter(r=>r.job===player.job))}];
      }));
    }
    const guild=rows.filter(r=>r.guild===player.guild&&r.field===player.field);
    const guildTotals=Object.fromEntries(metrics.map(metric=>{const known=guild.filter(r=>r.metrics[metric]!=null);return [metric,{entries:guild.length,known:known.length,total:known.reduce((sum,r)=>sum+BigInt(r.metrics[metric]!),0n).toString()}];}));
    return {player,marked:whales.has(key(player)),allPeers:peers(false),nonWhalePeers:peers(true),allRanks:ranks(false),nonWhaleRanks:ranks(true),guildTotals};
  });
}
