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
    return {player,marked:whales.has(key(player)),allPeers:peers(false),nonWhalePeers:peers(true)};
  });
}
