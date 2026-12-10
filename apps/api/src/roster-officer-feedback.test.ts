import assert from 'node:assert/strict';
import test from 'node:test';
import {classVisual} from '../../../src/lib/class-visuals.js';
import {reorderMember,moveMember,type Draft,type Party,type PlannerMember} from '../../../src/lib/strategic-roster.js';
import {publicationPages,publicationEligible,publicationFilename} from '../../../src/lib/roster-publication.js';
const party=(id:string,field:Party['field'],raid:string|null,memberIds:string[]=[]):Party=>({id,name:id,field,raid,capacity:5,memberIds,leaderId:memberIds[0]??null});
const draft:Draft={name:'Fixture',eventOn:'2026-12-10',mainCapacity:60,subCapacity:90,parties:[party('a','MAIN','Alpha',['1','2','3','4','5']),party('b','MAIN','Bravo',['6']),...Array.from({length:18},(_,i)=>party('s'+i,'SUB',null)),party('r','RESERVE',null)]};
const member=(id:string,status='ACTIVE'):PlannerMember=>({id,characterName:'Fixture '+id,jobClass:'Gypsy',combatRole:null,memberStatus:status,gr:null,cp:null,cpGr:null,cpClass:null,damageRaw:null});
test('Gypsy uses existing dancer artwork and accent without changing its display mark',()=>{
 const visual=classVisual('Gypsy'),dancer=classVisual('Dancer');
 assert.equal(visual.iconPath,'/api/management/job-icons/dancer.webp');
 assert.equal(visual.accent,dancer.accent);
 assert.equal(visual.mark,'GY');
 assert.deepEqual(classVisual(' GYPSY '),visual);
});
test('full party reorder preserves membership and leader, does not mutate or move across parties',()=>{
 const original=JSON.stringify(draft),next=reorderMember(draft,'a','1','4',true);
 assert.deepEqual(next.parties[0].memberIds,['2','3','4','1','5']);
 assert.equal(next.parties[0].leaderId,'1');
 assert.deepEqual(reorderMember(next,'a','1','2',false).parties[0].memberIds,draft.parties[0].memberIds);
 assert.equal(reorderMember(draft,'a','1','1'),draft);
 assert.equal(reorderMember(draft,'a','1','2',false),draft);
 assert.equal(reorderMember(draft,'a','6','2'),draft);
 assert.equal(reorderMember(draft,'a','1','6'),draft);
 assert.equal(reorderMember(draft,'missing','1','2'),draft);
 assert.throws(()=>moveMember(draft,'6','a',member('6')),/Party is full/);
 assert.equal(JSON.stringify(draft),original);
});
test('publication groups Main by raid, caps rows at four and pages at three rows, preserves every party in order',()=>{
 const main=publicationPages(draft,'MAIN');
 assert.deepEqual(main[0].rows.map(r=>r.label),['Alpha','Bravo']);
 const sub=publicationPages(draft,'SUB');
 assert.equal(sub.length,2);
 assert.deepEqual(sub.map(p=>p.rows.map(r=>r.parties.length)),[[4,4,4],[4,2]]);
 assert.deepEqual(sub.flatMap(p=>p.rows.flatMap(r=>r.parties.map(t=>t.id))),draft.parties.filter(p=>p.field==='SUB').map(p=>p.id));
 assert.deepEqual(publicationPages(draft,'RESERVE')[0].rows[0].parties.map(p=>p.id),['r']);
 assert.equal(publicationPages({...draft,parties:[]},'MAIN')[0].rows.length,0);
 assert.equal(publicationFilename('A / B','SUB',2,2),'A-B-sub-v2-p2.png');
});
test('publication blocks incomplete member coverage and former members',()=>{
 const people=new Map(['1','2','3','4','5','6'].map(id=>[id,member(id)]));
 assert.equal(publicationEligible(draft,people,false),true);
 assert.equal(publicationEligible(draft,people,true),false);
 people.set('1',member('1','LEFT'));assert.equal(publicationEligible(draft,people,false),false);
 people.delete('1');assert.equal(publicationEligible(draft,people,false),false);
});
