import assert from 'node:assert/strict';
import test from 'node:test';
import {emptyHistory,commit,undo,redo,translate,type Annotation} from '../../../src/lib/tactical-drawing.js';
import {fieldParties,placeParty,tokens,hasTokenHistory,withoutPartyHistory,sameFormation,overlappingParties,type Formation} from '../../../src/lib/tactical-parties.js';
const plan:Formation={id:'formation-a',name:'Fixture',eventOn:'2026-12-10',version:1,updatedAt:'2026-12-10T00:00:00Z',mainCapacity:60,subCapacity:90,parties:[
 {id:'a',name:'A1',field:'MAIN',raid:'Alpha',capacity:5,memberIds:['member-1'],leaderId:'member-1'},
 {id:'b',name:'B1',field:'MAIN',raid:'Bravo',capacity:5,memberIds:[],leaderId:null},
 {id:'s',name:'S1',field:'SUB',raid:null,capacity:5,memberIds:['member-2'],leaderId:null},
 {id:'r',name:'Reserve',field:'RESERVE',raid:null,capacity:5,memberIds:[],leaderId:null}
]};
const center={x:.5,y:.5};
const pen:Annotation={id:'ink',kind:'line',color:'#ffffff',width:.003,start:{x:.1,y:.1},end:{x:.3,y:.3}};
test('only same-field saved parties can deploy; source remains unchanged',()=>{
 const before=JSON.stringify(plan),h=emptyHistory();
 assert.deepEqual(fieldParties(plan,'MAIN').map(p=>p.id),['a','b']);
 assert.deepEqual(fieldParties(plan,'SUB').map(p=>p.id),['s']);
 for(const id of ['s','r','missing'])assert.throws(()=>placeParty(h,plan,'MAIN',id,center,'token'),/selected battlefield/);
 assert.throws(()=>placeParty(h,null,'MAIN','a',center,'token'));
 for(const at of [{x:NaN,y:0},{x:-.1,y:.5},{x:.5,y:1.1}])assert.throws(()=>placeParty(h,plan,'MAIN','a',at,'token'),/inside/);
 const placed=placeParty(h,plan,'MAIN','a',center,'token');
 assert.deepEqual(tokens(placed.present),[{id:'token',kind:'party',partyId:'a',at:center,color:'#f4d27e',width:.006}]);
 assert.equal(JSON.stringify(plan),before);
 assert.equal('memberIds' in placed.present[0],false);
});
test('reposition reuses token identity and supports unified undo/redo',()=>{
 const first=placeParty(commit(emptyHistory(),[pen]),plan,'MAIN','a',center,'token');
 assert.equal(placeParty(first,plan,'MAIN','a',center,'unused'),first);
 const moved=placeParty(first,plan,'MAIN','a',{x:.25,y:.75},'unused');
 assert.equal(tokens(moved.present).length,1);
 assert.equal(tokens(moved.present)[0].id,'token');
 assert.deepEqual(undo(moved).present,first.present);
 assert.deepEqual(redo(undo(moved)).present,moved.present);
 assert.deepEqual(translate(tokens(moved.present)[0],1,-1),{...tokens(moved.present)[0],at:{x:1,y:0}});
});
test('changing source clears token history without resurrecting stale parties',()=>{
 const h=placeParty(commit(emptyHistory(),[pen]),plan,'MAIN','a',center,'token');
 assert.equal(hasTokenHistory(h),true);
 assert.equal(hasTokenHistory(undo(h)),true);
 const stripped=withoutPartyHistory(h);
 assert.deepEqual(stripped,{past:[],present:[pen],future:[]});
 assert.deepEqual(withoutPartyHistory(undo(h)),stripped);
 assert.equal(sameFormation(plan,{...plan}),true);
 assert.equal(sameFormation(plan,{...plan,version:2}),false);
 assert.equal(sameFormation(plan,{...plan,id:'other'}),false);
 assert.equal(sameFormation(null,plan),false);
});
test('overlap is advisory and stacking remains allowed',()=>{
 const a=placeParty(emptyHistory(),plan,'MAIN','a',center,'a-token');
 const b=placeParty(a,plan,'MAIN','b',center,'b-token');
 assert.equal(tokens(b.present).length,2);
 assert.equal(overlappingParties(b.present),1);
 const moved=placeParty(b,plan,'MAIN','b',{x:.9,y:.9},'unused');
 assert.equal(overlappingParties(moved.present),0);
});
