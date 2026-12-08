import assert from 'node:assert/strict';
import test from 'node:test';
import {workbookPlannerStats,screenshotPlannerStats} from './planner/league-intelligence.js';
import type {ExportRow} from './league/workbook.js';
import {classVisual} from '../../../src/lib/class-visuals.ts';
import {scopedMetric,partyMetric,compareMetric,roleMetrics} from '../../../src/lib/planner-pvp.ts';
const profiles=[{id:'a',characterName:'Alpha'},{id:'b',characterName:'Beta'}];
const row=(field:'MAIN'|'SUB',player:string,metrics:ExportRow['metrics'],guild='Aeternum'):ExportRow=>({field,guild,player,job:'Fixture',row:2,metrics});
test('League workbook only maps exact unambiguous own-guild identities',()=>{
 const stats=workbookPlannerStats([row('MAIN','Alpha',{'Player Damage':100,Heal:0}),row('SUB','Alpha',{'Player Damage':200,Heal:null}),row('MAIN','Beta',{'Player Damage':999},'Other'),row('MAIN','beta',{'Player Damage':200})],profiles,[]);
 assert.equal(stats.size,1);
 assert.deepEqual(scopedMetric(stats.get('a'),'ALL','Player Damage'),{value:'300',known:2,entries:2,estimated:false});
 assert.deepEqual(scopedMetric(stats.get('a'),'ALL','Heal'),{value:'0',known:1,entries:2,estimated:false});
 assert.equal(scopedMetric(stats.get('a'),'SUB','Heal').value,null);
 assert.equal(workbookPlannerStats([row('MAIN','Alpha',{Kill:2})],profiles,[{memberId:'b',alias:'Alpha'}]).size,0);
 assert.equal(workbookPlannerStats([row('MAIN','Alpha',{Kill:2}),row('MAIN','alpha',{Kill:4})],profiles,[]).size,0);
});
test('Screenshot fallback preserves reviewed canonical identity and missing tabs',()=>{
 const stats=screenshotPlannerStats([{id:'obs',memberId:'a',characterName:'Alpha',battlefield:'MAIN',tab:'DPS',metrics:{kills:0,assists:2,playerDamageRaw:'1.2B',buildingDamageRaw:null},sourceReference:'fixture',evidenceUploadId:null,reviewedAt:new Date(),version:1}]);
 assert.equal(scopedMetric(stats.get('a'),'MAIN','Player Damage').value,'1200000000');
 assert.equal(scopedMetric(stats.get('a'),'MAIN','Player Damage').estimated,true);
 assert.equal(scopedMetric(stats.get('a'),'MAIN','Heal').value,null);
 assert.equal(scopedMetric(stats.get('a'),'SUB','Kill').value,null);
 assert.equal(scopedMetric(stats.get('a'),'ALL','Kill').value,'0');
 const p=partyMetric([stats.get('a'),undefined],'ALL','Kill');
 assert.equal(p.value,'0');assert.equal(p.known,1);assert.equal(p.entries,2);
});
test('Large historical amounts sort and sum exactly; role metrics are not composite ranks',()=>{
 const a=[{field:'MAIN' as const,metrics:{'Player Damage':'99999999999999999999'},estimated:[],job:null}];
 assert.equal(partyMetric([a,a],'ALL','Player Damage').value,'199999999999999999998');
 assert.equal(compareMetric('99999999999999999999','99999999999999999998'),-1);
 assert.equal(compareMetric(null,'0'),1);assert.equal(compareMetric('2','3',true),-1);
 assert.deepEqual(roleMetrics('Healer'),['Heal','Revive','Assist']);
});

test('Class accents are stable, family-consistent and use safe missing-art fallback',()=>{
 assert.equal(classVisual('Lord Knight').accent,classVisual('  knight ').accent);
 assert.equal(classVisual('HIGH PRIEST').accent,classVisual('Priest').accent);
 assert.notEqual(classVisual('Knight').accent,classVisual('Priest').accent);
 assert.equal(classVisual('Flurry Dancer').mark,'FD');
 assert.equal(classVisual(null).mark,'?');
 assert.equal(classVisual('Creator').iconPath,'/api/management/job-icons/creator.webp');
 assert.equal(classVisual('Assassin Cross').iconPath,'/api/management/job-icons/assassincross.webp');
 assert.equal(classVisual('Swordsman').iconPath,'/api/management/job-icons/swordman.webp');
 assert.equal(classVisual('White Smith').iconPath,'/api/management/job-icons/whitesmith.webp');
 assert.equal(classVisual('Flurry Dancer').iconPath,null);
 assert.equal(classVisual('constructor').iconPath,null);
 assert.equal(classVisual('../creator').iconPath,null);
});
