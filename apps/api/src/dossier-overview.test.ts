import assert from 'node:assert/strict';
import test from 'node:test';
import {dossierOverview,type OverviewEntry} from '../../../src/lib/dossier-overview.ts';
const entry=(player:string,score:number|null,job:string|null,combatRole:string|null,state:OverviewEntry['state']='matched',reason:string|null=null):OverviewEntry=>({row:{player,gearScore:score,job,row:2,sourceId:1,level:95,title:null,gender:null,position:'Member',weekly:0,weeklyContribution:0,totalContribution:0},state,reason,combatRole});
test('Dossier totals exact, coverage excludes zero and null, role assignment never inferred',()=>{
 const entries=[entry('A',Number.MAX_SAFE_INTEGER,'Creator','DPS'),entry('B',Number.MAX_SAFE_INTEGER,'Creator','Tank'),entry('C',0,'High Priest',null),entry('D',null,null,'Healer','review'),entry('E',100,'High Priest','Support','matched','Previously marked left')];
 const s=dossierOverview(entries);
 assert.equal(s.count,5);assert.equal(s.known,3);assert.equal(s.total,18014398509482082n);assert.equal(s.average,6004799503160694n);
 assert.equal(s.roles.DPS,1);assert.equal(s.roles.Tank,1);assert.equal(s.roles.Unassigned,3);assert.equal(s.roles.Healer,0);assert.equal(s.assigned,2);
 assert.equal(s.classes.reduce((sum,c)=>sum+c.count,0),5);assert.deepEqual(s.top.map(r=>r.player),['A','B','E']);assert.equal(s.review,2);
 assert.equal(dossierOverview([]).total,null);assert.equal(dossierOverview([entry('F',0,null,null)]).average,null);
});
test('Dossier rankings are limited to ten without mutating source rows',()=>{
 const entries=Array.from({length:12},(_,i)=>entry('P'+i,i+1,'Creator',null));
 const s=dossierOverview(entries);
 assert.equal(s.top.length,10);assert.equal(s.top[0].score,12);assert.equal(entries[0].row.gearScore,1);
});
