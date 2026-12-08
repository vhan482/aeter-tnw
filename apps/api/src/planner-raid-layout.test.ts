import assert from 'node:assert/strict';
import test from 'node:test';
import {newDraft,type Party,type PlannerMember} from '../../../src/lib/strategic-roster.ts';
import {standardMainDraft,fillStandardRaid,formationCoverage,standardRaids} from '../../../src/lib/planner-raid-layout.ts';
test('New standard Main template creates 12 distinct empty five-slot parties',()=>{
 let n=0;const draft=standardMainDraft(newDraft(),()=>String(++n));
 assert.equal(draft.parties.length,12);assert.equal(new Set(draft.parties.map(p=>p.id)).size,12);
 assert.deepEqual(draft.parties.map(p=>p.name),Array.from({length:12},(_,i)=>'Party '+(i+1)));
 for(const raid of standardRaids){const ps=draft.parties.filter(p=>p.raid===raid);assert.equal(ps.length,4);assert.ok(ps.every(p=>p.field==='MAIN'&&p.capacity===5&&!p.memberIds.length&&!p.leaderId));}
 assert.equal(draft.mainCapacity,60);assert.equal(draft.subCapacity,90);
 assert.equal(standardMainDraft(draft,()=>{throw Error('already full');}),draft);
});
test('Fill only missing standard parties, without changing existing groups, capacities, leaders or names',()=>{
 const existing:Party={id:'keep',name:'Party 1',field:'MAIN',raid:'Alpha',capacity:7,memberIds:['a'],leaderId:'a'};
 const sub:Party={id:'sub',name:'Party 2',field:'SUB',raid:null,capacity:5,memberIds:['b'],leaderId:null};
 const draft={...newDraft(),parties:[existing,sub]};let n=0;
 const next=fillStandardRaid(draft,'Alpha',()=>String(++n));
 assert.equal(next.parties.length,5);assert.equal(next.parties[0],existing);assert.equal(next.parties[1],sub);
 assert.equal(new Set(next.parties.map(p=>p.name)).size,5);
 assert.equal(fillStandardRaid(next,'Custom',()=>{throw Error('custom');}),next);
 const full={...draft,parties:Array.from({length:60},(_,i)=>({...sub,id:String(i)}))};
 assert.equal(fillStandardRaid(full,'Alpha',()=>{throw Error('full');}),full);
});
test('Raid summaries use known GR only and never infer roles from class',()=>{
 const p:Party={id:'1',name:'Party 1',field:'MAIN',raid:'Alpha',capacity:5,memberIds:['a','b','missing'],leaderId:null};
 const a:PlannerMember={id:'a',characterName:'Alpha',jobClass:'High Priest',combatRole:null,memberStatus:'ACTIVE',gr:90000,cp:null,cpGr:null,cpClass:null,damageRaw:null};
 const b={...a,id:'b',gr:null,combatRole:'Support'};
 const result=formationCoverage([p],new Map([['a',a],['b',b]]));
 assert.equal(result.assigned,3);assert.equal(result.capacity,5);assert.equal(result.known,1);assert.equal(result.total,90000);assert.equal(result.average,90000);assert.equal(result.incomplete,1);assert.deepEqual(result.roles,[['Unknown role',2],['Support',1]]);
 assert.equal(formationCoverage([],new Map()).average,null);
});
