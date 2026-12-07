import assert from 'node:assert/strict';
import test from 'node:test';
import {exportHeaders,parseExportRows,lineup,classPerformance,metricDisplay,playerPeerMetrics,comparePlayerMetric,exportMetricLabel,resolveAnomalies,workbookAnomalies} from '../../../src/lib/league-export.ts';

function row(guild:string,player:string,job:string,metrics:unknown[]=[]):unknown[]{
  return [guild,player,job,...Array.from({length:12},(_,i)=>metrics[i]??null)];
}
test('League export preserves explicit zero, missing values, large totals and Unicode',()=>{
  const data=parseExportRows('MAIN',[[...exportHeaders],row('Aeternum','試験?','Scholar',[0,null,9_500_000_000])]);
  assert.equal(data[0].player,'試験?');
  assert.equal(data[0].metrics.Kill,0);
  assert.equal(data[0].metrics.Assist,null);
  assert.equal(data[0].metrics['Player Damage'],9_500_000_000);
});
test('League export rejects bad schema, formulas, negatives, unsafe numbers and duplicate players',()=>{
  assert.throws(()=>parseExportRows('SUB',[['Guild'],row('Aeternum','Alpha','Creator')]),/header/);
  for(const value of [{formula:'1+1',result:2},-1,1.5,Number.MAX_SAFE_INTEGER+1]){
    assert.throws(()=>parseExportRows('SUB',[[...exportHeaders],row('Aeternum','Alpha','Creator',[value])]),/integer/);
  }
  assert.throws(()=>parseExportRows('SUB',[[...exportHeaders],row('Aeternum','Alpha','Creator'),row('Aeternum','Alpha','Scholar')]),/duplicate/);
});
test('Lineup separates guild identities and battlefields, combined counts entries',()=>{
  const main=parseExportRows('MAIN',[[...exportHeaders],row('Aeternum','Alpha','Creator'),row('Opponent','Alpha','Scholar')]);
  const sub=parseExportRows('SUB',[[...exportHeaders],row('Aeternum','Alpha','Creator'),row('Opponent','Bravo','Creator'),row('Opponent','Charlie','Creator')]);
  const all=[...main,...sub];
  assert.deepEqual(lineup(all,'MAIN','Opponent').totals,[1,1]);
  assert.deepEqual(lineup(all,'SUB','Opponent').totals,[1,2]);
  const combined=lineup(all,'ALL','Opponent');
  assert.deepEqual(combined.totals,[2,3]);
  assert.deepEqual(combined.classes.find(r=>r.job==='Creator'),{job:'Creator',own:2,other:2});
  assert.deepEqual(combined.classes.find(r=>r.job==='Scholar'),{job:'Scholar',own:0,other:1});
});

test('Class comparison sums exactly above safe integer and distinguishes unknown, zero and absence',()=>{
  const rows=parseExportRows('MAIN',[[...exportHeaders],
    row('Aeternum','Alpha','Creator',[0,null,Number.MAX_SAFE_INTEGER]),
    row('Aeternum','Bravo','Creator',[0,null,Number.MAX_SAFE_INTEGER]),
    row('Aeternum','Charlie','Creator',[]),
    row('Opponent','Alpha','Creator',[0,null,0]),
    row('Opponent','Delta','Scholar',[])]);
  const result=classPerformance(rows,'MAIN','Opponent','Player Damage');
  const creator=result.find(r=>r.job==='Creator')!;
  const scholar=result.find(r=>r.job==='Scholar')!;
  assert.deepEqual(creator.own,{entries:3,known:2,total:18014398509481982n});
  assert.equal(metricDisplay(creator.own,false),'18,014,398,509,481,982');
  assert.equal(metricDisplay(creator.own,true),'9,007,199,254,740,991.00');
  assert.equal(metricDisplay(creator.other,true),'0.00');
  assert.equal(metricDisplay(scholar.own,false),'—');
  assert.equal(metricDisplay(scholar.other,false),'—');
});

test('Player review compares only same-class same-field peers and excludes self',()=>{
  const main=parseExportRows('MAIN',[[...exportHeaders],
    row('Aeternum','Alpha','Scholar',[3]),row('Aeternum','Beta','Scholar',[0]),
    row('Aeternum','Unknown','Scholar',[]),row('Aeternum','Other class','Creator',[99]),
    row('Opponent','Alpha','Scholar',[7]),row('Opponent','Beta','Scholar',[9])]);
  const sub=parseExportRows('SUB',[[...exportHeaders],row('Aeternum','Alpha','Scholar',[999]),row('Opponent','Alpha','Scholar',[999])]);
  const peers=playerPeerMetrics([...main,...sub],main[0],'Kill');
  assert.deepEqual(peers.own,{entries:2,known:1,total:0n});
  assert.deepEqual(peers.other,{entries:2,known:2,total:16n});
  assert.equal(metricDisplay(peers.other,true),'8.00');
  assert.equal([...main].sort((a,b)=>comparePlayerMetric(a,b,'Kill')).at(-1)?.player,'Unknown');
  assert.equal([...main].sort((a,b)=>comparePlayerMetric(a,b,'Kill',true)).at(-1)?.player,'Unknown');
});

test('Endure displays as Damage Taken without changing source keys',()=>{
  assert.equal(exportMetricLabel('Endure'),'Damage Taken');
  assert.equal(exportMetricLabel('Monster'),'Monster');
  assert.ok(exportHeaders.includes('Endure'));
  const rows=parseExportRows('MAIN',[[...exportHeaders],row('Aeternum','Example','Creator',[0,0,0,0,0,123])]);
  assert.equal(rows[0].metrics.Endure,123);
});

test('Negative source values are reviewable only in explicit review mode',()=>{
  const values=[-1,0,0,0,0,0,0,0,0,0,0,-2100000000];
  const rows=parseExportRows('MAIN',[[...exportHeaders],row('Aeternum','Synthetic','Creator',values)],true);
  assert.equal(rows[0].metrics['Boss Damage'],null);
  assert.equal(rows[0].metrics.Kill,null);
  assert.equal(workbookAnomalies(rows).length,2);
  assert.equal(rows[0].anomalies?.[1].suggested,2194967296);
  assert.throws(()=>resolveAnomalies(rows,{}),/Review all/);
  assert.throws(()=>resolveAnomalies(rows,{'MAIN:2:Kill':'recover','MAIN:2:Boss Damage':'recover'}),/Invalid review/);
  const corrected=resolveAnomalies(rows,{'MAIN:2:Kill':'exclude','MAIN:2:Boss Damage':'recover'});
  assert.equal(corrected[0].metrics['Boss Damage'],2194967296);
  assert.equal(corrected[0].metrics.Kill,null);
  assert.equal(corrected[0].anomalies?.[1].raw,-2100000000);
  const excluded=resolveAnomalies(corrected,{'MAIN:2:Kill':'exclude','MAIN:2:Boss Damage':'exclude'});
  assert.equal(excluded[0].metrics['Boss Damage'],null);
  assert.equal(classPerformance(excluded,'MAIN','Opponent','Boss Damage')[0].own.known,0);
  assert.throws(()=>parseExportRows('MAIN',[[...exportHeaders],row('Aeternum','Synthetic','Creator',[-1.5])],true),/integer/);
  const outOfRange=parseExportRows('MAIN',[[...exportHeaders],row('Aeternum','Synthetic','Creator',[0,0,-3000000000])],true);
  assert.equal(outOfRange[0].anomalies?.[0].suggested,null);
});

import {filterWhaleListing,whaleKey} from '../../../src/lib/league-whales.ts';
test('Whale listing uses exact guild and player identity, independent of battlefield and analytics',()=>{
 const main=parseExportRows('MAIN',[[...exportHeaders],row('Aeternum','Alpha','Creator',[3]),row('Opponent','Alpha','Creator',[4])]);
 const sub=parseExportRows('SUB',[[...exportHeaders],row('Aeternum','Alpha','Creator',[5])]);
 const all=[...main,...sub],marked=new Set([whaleKey(main[0])]);
 assert.deepEqual(filterWhaleListing(all,marked,false),all);
 assert.deepEqual(filterWhaleListing(all,marked,true),[main[1]]);
 assert.equal(classPerformance(all,'ALL','Opponent','Kill')[0].own.total,8n);
 assert.equal(all.length,3);
});
