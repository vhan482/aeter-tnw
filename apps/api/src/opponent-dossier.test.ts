import assert from 'node:assert/strict';
import test from 'node:test';
import {opponentDossier,type Encounter} from './league/opponent-dossier.js';
import type {ExportRow} from './league/workbook.js';
const row=(guild:string,player:string,field:'MAIN'|'SUB',job:string):ExportRow=>({guild,player,field,job,row:2,metrics:{}});
const encounter=(id:string,day:number,result:string|null,rows:ExportRow[]):Encounter=>({id,matchId:id,occurredAt:new Date(Date.UTC(2026,0,day)),stage:null,result,rows});
test('dossier keeps opponent observations separate from same-name home and unrelated guild rows',()=>{
 const old=encounter('a',1,'WIN',[row('Rival','Repeat','MAIN','Old class'),row('Rival','Old only','SUB','Old class'),row('Other','Ignored','MAIN','Old class')]);
 const latest=encounter('b',2,null,[row('Rival','Repeat','MAIN','New class'),row('Rival','Repeat','SUB','Second class'),row('Rival','New only','SUB','New class'),row('Aeternum','Home only','MAIN','Home class'),row('Aeternum','Repeat','MAIN','Home class')]);
 const d=opponentDossier([old,latest],'Rival');
 assert.equal(d.observedPlayers,3);assert.equal(d.returningPlayers,1);
 assert.deepEqual(d.results,{wins:1,losses:0,draws:0,unknown:1});
 assert.deepEqual(d.history.map(h=>[h.id,h.players,h.main,h.sub]),[['b',2,1,2],['a',2,1,1]]);
 assert.deepEqual(d.players[0],{name:'Repeat',encounters:2,lastSeen:latest.occurredAt.toISOString(),lastFields:['MAIN','SUB'],lastClasses:['New class','Second class'],main:2,sub:1});
 assert.deepEqual(d.latestComposition,[{job:'New class',main:1,sub:1},{job:'Second class',main:0,sub:1}]);
 assert.equal(opponentDossier([latest],'Aeternum').observedPlayers,0);
});
test('observed name list cap does not truncate aggregate counts',()=>{
 const d=opponentDossier([encounter('x',1,'DRAW',Array.from({length:201},(_,i)=>row('Rival','Fixture '+i,'MAIN','Class')))],'Rival');
 assert.equal(d.players.length,200);assert.equal(d.observedPlayers,201);assert.equal(d.playersTruncated,true);
});
