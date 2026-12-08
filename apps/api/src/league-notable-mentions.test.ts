import assert from 'node:assert/strict';
import test from 'node:test';
import {notableClasses,notableMentions,notableMetrics} from '../../../src/lib/league-notable-mentions.ts';
import {whaleKey} from '../../../src/lib/league-whales.ts';
import type {ExportRow} from '../../../src/lib/league-export.ts';
const row=(player:string,value:number|null,n:number,overrides:Partial<ExportRow>={}):ExportRow=>({field:'MAIN',guild:'Aeternum',player,job:'Scholar',row:n,metrics:{Kill:value,Revive:value,Endure:value,'Building Damage':value,Assist:value,'Player Damage':value},...overrides});
test('Top five per class/field/guild honors whale selection, excludes unknown and zero, preserves estimates',()=>{
 const rows=[row('Whale',900,1),row('A',100,2,{anomalies:[{metric:'Player Damage',raw:-1,suggested:100,action:'recover'}]}),row('B',90,3),row('C',80,4),row('D',70,5),row('E',60,6),row('F',60,7),row('Zero',0,8),row('Unknown',null,9),row('Rival',999,10,{guild:'Rival'}),row('Sub',999,11,{field:'SUB'}),row('Creator',999,12,{job:'Creator'})];
 const tags=new Set([whaleKey(rows[0])]);
 assert.deepEqual(notableClasses(rows,'Aeternum','MAIN'),['Creator','Scholar']);
 assert.equal(notableMetrics.length,6);
 for(const {metric} of notableMetrics){
   const r=notableMentions(rows,'Aeternum','MAIN','Scholar',metric,tags,false);
   assert.deepEqual(r.top.map(p=>p.player),['A','B','C','D','E']);
   assert.equal(r.eligible,8);assert.equal(r.known,7);assert.equal(r.positive,6);assert.equal(r.tiedAtCutoff,true);
   assert.equal(r.top[0].estimated,metric==='Player Damage');
   const all=notableMentions(rows,'Aeternum','MAIN','Scholar',metric,tags,true);
   assert.deepEqual(all.top.map(p=>p.player),['Whale','A','B','C','D']);assert.equal(all.top[0].marked,true);
 }
 assert.deepEqual(notableMentions(rows,'Rival','MAIN','Scholar','Kill',tags,false).top.map(p=>p.player),['Rival']);
 assert.deepEqual(notableMentions(rows,'Aeternum','SUB','Scholar','Kill',tags,false).top.map(p=>p.player),['Sub']);
 assert.deepEqual(notableMentions([row('Zero',0,1),row('Unknown',null,2)],'Aeternum','MAIN','Scholar','Kill',tags,true).top,[]);
 const tied=notableMentions([row('B',10,1),row('A',10,2),row('C',9,3)],'Aeternum','MAIN','Scholar','Kill',tags,true);
 assert.deepEqual(tied.top.map(p=>[p.player,p.rank]),[['A',1],['B',1],['C',3]]);
});

test('All classes and combined rank distinct names by best recorded field without summing',()=>{
 const rows=[row('A',100,1),row('A',90,1,{field:'SUB',job:'Creator'}),row('B',null,2),row('B',110,2,{field:'SUB',job:'Creator',anomalies:[{metric:'Player Damage',raw:-1,suggested:110,action:'recover'}]}),row('C',0,3),row('C',null,3,{field:'SUB'}),row('D',null,4),row('Whale',999,5,{job:'Creator'}),row('Whale',1000,5,{field:'SUB'}),row('Rival',9999,6,{guild:'Rival'}),row('Tie',50,7),row('Tie',50,7,{field:'SUB'})];
 const marked=new Set([whaleKey(rows[7])]);
 assert.deepEqual(notableClasses(rows,'Aeternum','ALL'),['Creator','Scholar']);
 const all=notableMentions(rows,'Aeternum','ALL','','Player Damage',marked,false);
 assert.deepEqual(all.top.map(p=>[p.player,p.value,p.job,p.field,p.estimated]),[['B',110,'Creator','SUB',true],['A',100,'Scholar','MAIN',false],['Tie',50,'Scholar','MAIN',false]]);
 assert.equal(all.eligible,5);assert.equal(all.known,4);assert.equal(all.positive,3);
 assert.deepEqual(notableMentions(rows,'Aeternum','ALL','Creator','Player Damage',marked,false).top.map(p=>[p.player,p.value]),[['B',110],['A',90]]);
 assert.deepEqual(notableMentions(rows,'Aeternum','ALL','','Kill',marked,true).top.map(p=>p.player),['Whale','B','A','Tie']);
 assert.deepEqual(notableMentions(rows,'Aeternum','SUB','','Kill',marked,false).top.map(p=>p.player),['B','A','Tie']);
 assert.equal(notableMentions(rows,'Aeternum','MAIN','','Kill',marked,false).top[0].player,'A');
});
