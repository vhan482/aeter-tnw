import assert from 'node:assert/strict';
import test from 'node:test';
import {guildSide,matchesGuild,guildComparison,comparisonWidths} from '../../../src/lib/league-guild-comparison.ts';
import {metricDisplay,type ExportRow} from '../../../src/lib/league-export.ts';
const row=(guild:string,field:'MAIN'|'SUB',value:number|null,estimated=false):ExportRow=>({guild,field,player:'Same-name fixture',job:'Fixture',row:2,metrics:{'Player Damage':value},...(estimated?{anomalies:[{metric:'Player Damage',raw:-1,suggested:value,action:'recover'}]}:{})});
test('Guild affiliation is exact and does not identify a member by character name',()=>{
 assert.equal(guildSide('Aeternum','Rival'),'home');
 assert.equal(guildSide('Rival','Rival'),'opponent');
 assert.equal(guildSide('aeternum','Rival'),'unknown');
 assert.equal(matchesGuild('Unknown','Rival','all'),false);
 assert.equal(matchesGuild('Rival','Rival','home'),false);
 assert.equal(matchesGuild('Aeternum','Rival','opponent'),false);
});
test('Guild comparison uses scoped recorded rows, exact totals and explicit coverage',()=>{
 const rows=[row('Aeternum','MAIN',Number.MAX_SAFE_INTEGER),row('Aeternum','SUB',Number.MAX_SAFE_INTEGER),row('Aeternum','SUB',null),row('Rival','MAIN',0),row('Rival','SUB',42,true),row('Unknown','MAIN',99)];
 const result=guildComparison(rows,'ALL','Rival');
 assert.deepEqual(result.entries,[3,2]);
 const metric=result.metrics.find(r=>r.metric==='Player Damage')!;
 assert.deepEqual(metric.home,{total:18014398509481982n,known:2,entries:3,estimated:0});
 assert.deepEqual(metric.opponent,{total:42n,known:2,entries:2,estimated:1});
 assert.deepEqual(guildComparison(rows,'MAIN','Rival').entries,[1,1]);
 const main=guildComparison(rows,'MAIN','Rival').metrics[0];
 assert.equal(metricDisplay(main.opponent,false),'0');
 assert.equal(metricDisplay(result.metrics.find(r=>r.metric==='Heal')!.home,false),'—');
 assert.deepEqual(comparisonWidths(main.home,main.opponent),[100,0]);
 assert.deepEqual(comparisonWidths({total:4n,known:1,entries:1},{total:8n,known:1,entries:1}),[50,100]);
});
