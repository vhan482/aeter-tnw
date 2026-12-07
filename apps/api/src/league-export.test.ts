import assert from 'node:assert/strict';
import test from 'node:test';
import {exportHeaders,parseExportRows,lineup} from '../../../src/lib/league-export.ts';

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
