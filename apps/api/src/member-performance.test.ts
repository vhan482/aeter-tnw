import assert from 'node:assert/strict';
import test from 'node:test';
import {memberMatchEntries} from './league/member-performance.js';
import {summarizePerformance,peerText} from '../../../src/lib/member-performance.ts';
import type {ExportRow} from './league/workbook.js';
const row=(player:string,field:ExportRow['field'],score:number|null,guild='Aeternum',job='Scholar'):ExportRow=>({player,field,guild,job,row:2,metrics:{'Player Damage':score,Kill:0}});
test('Member history isolates guild, field and class; zero counts, unknown excluded, current whale exclusion affects peers only',()=>{
 const rows=[row('A','MAIN',100),row('A','SUB',900),row('A','MAIN',999,'Rival'),row('B','MAIN',200),row('C','MAIN',300),row('D','MAIN',400,'Rival'),row('E','MAIN',999,'Aeternum','Creator')];
 const result=memberMatchEntries(rows,'A',new Set([JSON.stringify(['Aeternum','C'])]));
 assert.equal(result.length,2);assert.equal(result[0].player.metrics['Player Damage'],100);
 assert.deepEqual(result[0].nonWhalePeers['Player Damage'].own,{entries:1,known:1,total:'200'});
 assert.equal(peerText(result[0].allPeers['Player Damage'].own),'250.00');
 const make=(id:string,source:ExportRow[])=>memberMatchEntries(source,'A',new Set()).map(e=>({...e,id,matchId:id,occurredAt:'2026-01-01T00:00:00Z',opponentGuild:'Rival',result:null}));
 const history=[...make('1',rows),...make('2',[row('A','MAIN',0)]),...make('3',[row('A','MAIN',null)])];
 const s=summarizePerformance(history,'MAIN');
 assert.equal(s.rows.length,3);assert.equal(s.metrics['Player Damage'].total,'100');assert.equal(s.metrics['Player Damage'].average,'50.00');assert.equal(s.metrics['Player Damage'].known,2);assert.equal(summarizePerformance(history,'SUB').metrics['Player Damage'].total,'900');
});
