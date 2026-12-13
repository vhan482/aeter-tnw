import assert from 'node:assert/strict';
import test from 'node:test';
import {planRegistrySync,missingRegistryProfiles} from './roster/snapshot-sync.js';
import type {MemberExportRow} from './roster/workbook.js';
const row=(player:string):MemberExportRow=>({player,row:2,sourceId:1,job:'Creator',position:'Member',level:95,title:null,gender:null,gearScore:85000,weekly:0,weeklyContribution:0,totalContribution:0});
test('Registry sync enrolls only distinct new names, preserves matched IDs and flags aliases or ambiguous identities',()=>{
 const profiles=[{id:'1',characterName:'Current',memberStatus:'ACTIVE'},{id:'2',characterName:'Departed',memberStatus:'LEFT'},{id:'3',characterName:'Other',memberStatus:'ACTIVE'}];
 const aliases=[{memberId:'1',alias:'Former'},{memberId:'3',alias:'Collision'},{memberId:'2',alias:'Collision'}];
 const rows=['Current','Departed','Former','Collision','New','other','Twin','TWIN'].map(row);
 const p=planRegistrySync(rows,profiles,aliases);
 assert.deepEqual(p.map(r=>r.state),['matched','matched','review','review','new','review','review','review']);
 assert.equal(p[0].memberId,'1');assert.ok(p[1].reason);
 assert.equal(p[4].row.gearScore,85000);
 assert.equal(planRegistrySync([row('New')],[...profiles,{id:'4',characterName:'New',memberStatus:'ACTIVE'}],aliases)[0].state,'matched');
});

test('current review does not offer observed, alias-matched or archived identities for departure or rename',()=>{
 const profiles=[{id:'1',characterName:'Current',memberStatus:'ACTIVE',version:1},{id:'2',characterName:'AliasOwner',memberStatus:'ACTIVE',version:2},{id:'3',characterName:'Missing',memberStatus:'ACTIVE',version:3},{id:'4',characterName:'Departed',memberStatus:'LEFT',version:4},{id:'5',characterName:'CaseVariant',memberStatus:'ACTIVE',version:5}];
 const aliases=[{memberId:'2',alias:'FormerName'}];
 const rows=['Current','FormerName','casevariant','New'].map(row);
 assert.deepEqual(missingRegistryProfiles(rows,profiles,aliases).map(p=>p.id),['3']);
 assert.equal(planRegistrySync(rows,profiles,aliases).find(p=>p.row.player==='New')?.state,'new');
 assert.equal(planRegistrySync([row('New')],[...profiles.map(p=>p.id==='3'?{...p,characterName:'New'}:p)],aliases)[0].memberId,'3');
});
