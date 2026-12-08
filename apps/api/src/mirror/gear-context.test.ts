import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveGearContexts} from './gear-context.js';
import type {MemberExportRow} from '../roster/workbook.js';
const row=(player:string,gearScore:number|null,job='Scholar'):MemberExportRow=>({row:2,sourceId:1,player,gearScore,job,level:null,title:null,gender:null,position:null,weekly:null,weeklyContribution:null,totalContribution:null});
const profiles=[{id:'a',characterName:'A',memberStatus:'ACTIVE'},{id:'b',characterName:'B',memberStatus:'ACTIVE'},{id:'c',characterName:'C',memberStatus:'LEFT'}];
const starts=new Date('2026-12-08T04:00:00Z'),snapshot={id:'s',capturedAt:new Date('2026-12-08T01:00:00Z'),rows:[row('A',80000),row('B',0),row('C',90000)]};
test('Freeze exact dated Dossier observations; unknown GR not zero, no inferred aliases',()=>{
 const got=resolveGearContexts(snapshot,starts,profiles,[],['a','b','c','d']);
 assert.deepEqual(got.get('a'),{snapshotId:'s',capturedAt:'2026-12-08T01:00:00.000Z',sourceRow:2,sourcePlayer:'A',gearScore:80000,job:'Scholar',reason:null});
 assert.equal(got.get('b')?.gearScore,null);
 assert.equal(got.get('b')?.job,'Scholar');
 assert.equal(got.get('c')?.gearScore,90000);
 assert.equal(got.get('d')?.gearScore,null);
 assert.equal(resolveGearContexts(snapshot,starts,profiles,[{memberId:'b',alias:'A'}],['a']).get('a')?.gearScore,null);
 assert.equal(resolveGearContexts({...snapshot,rows:[row('a',90000)]},starts,profiles,[],['a']).get('a')?.gearScore,null);
 assert.equal(resolveGearContexts({...snapshot,capturedAt:new Date('2026-12-09')},starts,profiles,[],['a']).get('a')?.snapshotId,null);
 assert.equal(resolveGearContexts({...snapshot,capturedAt:null},starts,profiles,[],['a']).get('a')?.gearScore,null);
});
