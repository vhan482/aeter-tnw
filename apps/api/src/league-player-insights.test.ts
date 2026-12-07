import assert from 'node:assert/strict';
import test from 'node:test';
import {contributionInsight,playerContributionInsights,lowContributionFlag,playerReviewFlag,scopedPlayerReviewFlag} from '../../../src/lib/league-player-insights.ts';
import {playerPeerMetrics,classPerformance} from '../../../src/lib/league-export.ts';
import {filterWhaleListing,whaleKey} from '../../../src/lib/league-whales.ts';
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

test('Low review flags are exact, metric-specific and require comparable observations',()=>{
  assert.equal(lowContributionFlag('Player Damage',71,peer(300n)),null);
  assert.equal(lowContributionFlag('Player Damage',70,peer(300n))?.label,'Player Damage: 30% below peer average');
  assert.equal(lowContributionFlag('Revive',0,peer(6n))?.label,'Revives: 100% below peer average');
  assert.equal(lowContributionFlag('Revive',null,peer(6n)),null);
  assert.equal(lowContributionFlag('Revive',0,peer(0n)),null);
  assert.equal(lowContributionFlag('Revive',0,peer(6n,2,2)),null);
  assert.equal(lowContributionFlag('Revive',0,peer(6n,3,5)),null);
  for(const metric of ['Endure','Deaths','Monster'] as const)assert.equal(lowContributionFlag(metric,0,peer(6n)),null);
});
test('Review flag uses own guild peers in the same class and field, not opponent values',()=>{
  const row=(player:string,guild:string,job:string,field:'MAIN'|'SUB',value:number):ExportRow=>({player,guild,job,field,row:1,metrics:{Revive:value}});
  const target=row('Selected','Aeternum','Priest','MAIN',7);
  const rows=[target,...['One','Two','Three'].map(n=>row(n,'Aeternum','Priest','MAIN',10)),
    row('Different class','Aeternum','Creator','MAIN',0),row('Other field','Aeternum','Priest','SUB',0),
    row('Rival','Opponent','Priest','MAIN',0)];
  assert.equal(playerReviewFlag(rows,target,'Revive')?.label,'Revives: 30% below peer average');
  assert.equal(playerReviewFlag(rows,target,'Kill'),null);
});

test('Opt-in scoped review avoids flags in normal browsing and other classes',()=>{
  const row=(player:string,job:string,damage:number,heal:number):ExportRow=>({player,guild:'Aeternum',job,field:'MAIN',row:1,metrics:{'Player Damage':damage,Heal:heal}});
  const priest=row('Support','Priest',0,100);
  const creator=row('Damage','Creator',5,0);
  const rows=[priest,creator,...['A','B','C'].map(n=>row(n,'Priest',100,100)),...['D','E','F'].map(n=>row(n,'Creator',100,0))];
  assert.equal(scopedPlayerReviewFlag(rows,priest,'','Player Damage'),null);
  assert.equal(scopedPlayerReviewFlag(rows,priest,'Priest',''),null);
  assert.equal(scopedPlayerReviewFlag(rows,priest,'Creator','Player Damage'),null);
  assert.equal(scopedPlayerReviewFlag(rows,priest,'Priest','Heal'),null);
  assert.equal(scopedPlayerReviewFlag(rows,creator,'Creator','Player Damage')?.label,'Player Damage: 95% below peer average');
  assert.equal(scopedPlayerReviewFlag(rows,priest,'Priest','Endure'),null);
});

test('Whale exclusion removes review subjects and peer contributions without changing source data',()=>{
  const row=(player:string,guild:string,field:'MAIN'|'SUB',damage:number|null):ExportRow=>({player,guild,job:'Creator',field,row:1,metrics:{'Player Damage':damage}});
  const target=row('Regular','Aeternum','MAIN',100);
  const low=row('Low','Aeternum','MAIN',1);
  const whale=row('Big','Aeternum','MAIN',10000);
  const peers=['A','B','C'].map(n=>row(n,'Aeternum','MAIN',100));
  const sameNameRival=row('Big','Opponent','MAIN',100);
  const rivalWhale=row('Rival Whale','Opponent','MAIN',10000);
  const otherFieldWhale=row('Big','Aeternum','SUB',10000);
  const rows=[target,low,whale,...peers,sameNameRival,rivalWhale,otherFieldWhale];
  const marked=new Set([whaleKey(whale),whaleKey(rivalWhale)]);
  const allPeers=filterWhaleListing(rows,marked,false);
  const nonWhales=filterWhaleListing(rows,marked,true);
  assert.ok(scopedPlayerReviewFlag(allPeers,target,'Creator','Player Damage'));
  assert.equal(scopedPlayerReviewFlag(nonWhales,target,'Creator','Player Damage'),null);
  assert.ok(scopedPlayerReviewFlag(nonWhales,low,'Creator','Player Damage'));
  assert.deepEqual(playerPeerMetrics(nonWhales,target,'Player Damage').own,{entries:4,known:4,total:301n});
  assert.deepEqual(playerPeerMetrics(nonWhales,target,'Player Damage').other,{entries:1,known:1,total:100n});
  assert.ok(nonWhales.includes(sameNameRival));
  assert.ok(!nonWhales.includes(whale)&&!nonWhales.includes(otherFieldWhale)&&!nonWhales.includes(rivalWhale));
  assert.ok(!nonWhales.some(r=>marked.has(whaleKey(r))));
  assert.equal(classPerformance(rows,'MAIN','Opponent','Player Damage')[0].own.total,10401n);
  // An insufficient non-whale peer sample never creates flags or positive tags.
  const small=filterWhaleListing([target,low,whale,...peers.slice(0,1)],marked,true);
  assert.equal(scopedPlayerReviewFlag(small,low,'Creator','Player Damage'),null);
  assert.deepEqual(playerContributionInsights(small,target,'own'),[]);
  // Removing the mark restores the original cohort without rewriting metrics.
  assert.deepEqual(filterWhaleListing(rows,new Set(),true),rows);
});
