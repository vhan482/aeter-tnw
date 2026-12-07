import assert from 'node:assert/strict';
import test from 'node:test';
import {contributionInsight,playerContributionInsights} from '../../../src/lib/league-player-insights.ts';
import type {ExportRow,MetricBucket} from '../../../src/lib/league-export.ts';
const peer=(total:bigint,known=3,entries=3):MetricBucket=>({total,known,entries});
test('Contribution tiers use exact ratios and meaningful labels',()=>{
  assert.equal(contributionInsight('Player Damage',119,peer(300n)),null);
  assert.equal(contributionInsight('Player Damage',120,peer(300n))?.label,'Player Damage: +20% vs peers');
  assert.equal(contributionInsight('Player Damage',149,peer(300n))?.tier,'Above average');
  assert.equal(contributionInsight('Player Damage',150,peer(300n))?.tier,'Standout');
  assert.equal(contributionInsight('Revive',20,peer(6n))?.label,'Revives: 10× peer average');
  assert.equal(contributionInsight('Revive',4,peer(6n))?.tier,'Exceptional');
  assert.equal(contributionInsight('Player Damage',Number.MAX_SAFE_INTEGER,peer(BigInt(Number.MAX_SAFE_INTEGER)*3n)),null);
  assert.equal(contributionInsight('Kill',5,peer(0n))?.label,'Kills: 5 vs 0 peer average');
  assert.equal(contributionInsight('Kill',5,peer(0n))?.tier,'Zero-peer baseline');
});
test('No misleading ratio when unknown, insufficient coverage or neutral metric',()=>{
  assert.equal(contributionInsight('Revive',null,peer(6n)),null);
  assert.equal(contributionInsight('Revive',0,peer(0n)),null);
  assert.equal(contributionInsight('Revive',100,peer(2n,2,2)),null);
  assert.equal(contributionInsight('Revive',100,peer(3n,3,5)),null);
  assert.ok(contributionInsight('Revive',100,peer(3n,3,4)));
  for(const metric of ['Endure','Deaths','Monster'] as const)assert.equal(contributionInsight(metric,100,peer(3n)),null);
});
test('Highlights stay within class, guild scope and field and exclude self',()=>{
  const row=(player:string,guild:string,job:string,field:'MAIN'|'SUB',value:number|null):ExportRow=>({player,guild,job,field,row:1,metrics:{Revive:value}});
  const target=row('Selected','Aeternum','Priest','MAIN',20);
  const rows=[target,...['One','Two','Three'].map(n=>row(n,'Aeternum','Priest','MAIN',2)),
    row('Different class','Aeternum','Creator','MAIN',1000),row('Other field','Aeternum','Priest','SUB',1000),
    row('Opposing one','Opponent','Priest','MAIN',4),row('Opposing two','Opponent','Priest','MAIN',4),row('Opposing three','Opponent','Priest','MAIN',4)];
  assert.equal(playerContributionInsights(rows,target,'own')[0].label,'Revives: 10× peer average');
  assert.equal(playerContributionInsights(rows,target,'other')[0].label,'Revives: 5× peer average');
});
