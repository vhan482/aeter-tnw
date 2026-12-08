import assert from 'node:assert/strict';
import test from 'node:test';
import {classifyReview,addEligibleSelection,reviewMatches} from '../../../src/lib/mirror-review-filters.ts';
import {type ReviewRow} from '../../../src/lib/mirror-batch.ts';
import {type RosterIdentity} from '../../../src/lib/mirror-ocr.ts';
const row=(key:string,memberId:string,rank:string,extra:Partial<ReviewRow>={}):ReviewRow=>({key,pageId:1,name:key,memberId,rank,damageRaw:'2B',selected:false,warnings:[],matchStatus:'EXACT',...extra});
const members=new Map<string,RosterIdentity>([
 ['a',{id:'a',characterName:'Alpha',aliases:['Old Alpha'],memberStatus:'ACTIVE',membershipEligibility:'eligible'}],
 ['b',{id:'b',characterName:'Beta',memberStatus:'ACTIVE',membershipEligibility:'eligible'}],
 ['c',{id:'c',characterName:'Gamma',memberStatus:'LEFT',membershipEligibility:'eligible'}],
 ['d',{id:'d',characterName:'Delta',memberStatus:'ACTIVE',membershipEligibility:'review'}],
 ['e',{id:'e',characterName:'Epsilon',memberStatus:'ACTIVE',membershipEligibility:'eligible'}]
]);
test('Exception categories preserve saved, ambiguous, historical, invalid and source conditions',()=>{
 const rows=[row('a','a','1'),row('b','b','2'),row('c','c','3'),row('d','d','4'),row('unknown','','5',{matchStatus:'AMBIGUOUS'}),row('e','e','6',{damageRaw:'bad'})];
 const states=classifyReview(rows,[{memberId:'b',rank:2,damageRaw:'2B'}],members,r=>r.key!=='a');
 assert.equal(states.get('a')?.invalid,true);assert.equal(states.get('b')?.saved,true);assert.equal(states.get('b')?.attention,false);
 assert.equal(states.get('c')?.membership,true);assert.equal(states.get('d')?.membership,true);assert.equal(states.get('unknown')?.ambiguous,true);
 assert.equal(states.get('e')?.invalid,true);assert.equal(reviewMatches(rows[0],members.get('a'),'old alpha'),true);
});
test('Additive bulk selection respects full batch conflicts and previously selected hidden rows',()=>{
 const rows=[row('a','a','1',{selected:true}),row('b','b','2'),row('b2','b','3'),row('c','c','4'),row('d','d','5'),row('e','e','6')];
 const keys=addEligibleSelection(rows,[],members,()=>true,new Set(['b','c','d','e']));
 assert.deepEqual([...keys],['a','e']);
 assert.deepEqual([...addEligibleSelection(rows,[],members,r=>r.key!=='e')],['a']);
});
test('Identical matched overlaps contribute once, without silently changing selection',()=>{
 const rows=[row('one','a','1'),row('two','a','1'),row('b','b','2')];
 assert.deepEqual([...addEligibleSelection(rows,[],members,()=>true)],['one','b']);
 assert.deepEqual([...addEligibleSelection(rows,[],members,()=>true,new Set(['two']))],[]);
 assert.equal(rows.some(r=>r.selected),false);
});
