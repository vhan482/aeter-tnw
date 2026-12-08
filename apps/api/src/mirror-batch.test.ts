import assert from 'node:assert/strict';
import test from 'node:test';
import {proposedRows,rowIssues,validDamage,validRank} from '../../../src/lib/mirror-batch.ts';
import {parseDamageDisplay} from './mirror/damage.js';
test('Cross-source overlap is visible; selection of one reviewed row resolves it without summing damage',()=>{
 const roster=[{id:'a',characterName:'Alpha'},{id:'b',characterName:'Beta'}];
 const rows=[...proposedRows(1,'1 Alpha 18.8B\n2 Beta 9.8B',roster),...proposedRows(2,'01 Alpha 18.8B\n14 Unknown 8.7B',roster)];
 assert.equal(rows.length,4);assert.ok(rows.every(r=>!r.selected));
 const flags=rowIssues(rows,[]);
 assert.match(flags.get(rows[0].key)!.join(' '),/Overlapping member/);
 assert.match(flags.get(rows[2].key)!.join(' '),/Overlapping rank/);
 assert.match(flags.get(rows[3].key)!.join(' '),/Choose a verified member/);
 assert.deepEqual(rowIssues([rows[0],rows[1]],[]).get(rows[0].key),[]);
 assert.match(rowIssues([rows[1]],[{memberId:'a',rank:2}]).get(rows[1].key)!.join(' '),/Rank already saved/);
 assert.match(rowIssues([rows[0]],[{memberId:'a',rank:null}]).get(rows[0].key)!.join(' '),/Saved member differs — review existing result/);
 assert.match(rowIssues([rows[0]],[{memberId:'a',rank:1,damageRaw:'18.8b'}]).get(rows[0].key)!.join(' '),/Already saved — matching result/);
 assert.match(rowIssues([rows[0]],[{memberId:'a',rank:1,damageRaw:'18.9B'}]).get(rows[0].key)!.join(' '),/Saved member differs/);
 assert.match(rowIssues([rows[0]],[{memberId:'a',rank:1}]).get(rows[0].key)!.join(' '),/Saved member differs/);
});
test('Damage review validation agrees with server for representative values',()=>{
 for(const value of ['18.8B','0','4.2M','1,200','1.123K','1.5','unknown','-1','1.2345B','999999999999999T','0.1K','1,20M']){
   assert.equal(validDamage(value),!!parseDamageDisplay(value),value);
 }
 assert.equal(validRank(''),true);assert.equal(validRank('01'),true);assert.equal(validRank('0'),false);assert.equal(validRank('501'),false);assert.equal(validRank('1.5'),false);
});
