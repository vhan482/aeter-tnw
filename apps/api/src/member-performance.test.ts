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

test('Contribution ranks use exact match guild and field, recorded class, ties and independent whale pools',()=>{
 const rows=[row('A','MAIN',100),row('B','MAIN',100),row('C','MAIN',300),row('D','MAIN',200,'Aeternum','Creator'),row('E','MAIN',null),row('F','MAIN',0),row('A','SUB',900),row('R','MAIN',999,'Rival')];
 const whales=new Set([JSON.stringify(['Aeternum','C'])]);
 const a=memberMatchEntries(rows,'A',whales)[0];
 assert.deepEqual(a.allRanks['Player Damage'].guild,{rank:3,known:5,entries:6});
 assert.deepEqual(a.nonWhaleRanks['Player Damage'].guild,{rank:2,known:4,entries:5});
 assert.deepEqual(a.nonWhaleRanks['Player Damage'].class,{rank:1,known:3,entries:4});
 assert.equal(a.allRanks.Kill.guild.rank,null);
 assert.equal(a.allRanks.Deaths.guild.rank,null);
 assert.equal(memberMatchEntries(rows,'C',whales)[0].nonWhaleRanks['Player Damage'].guild.rank,null);
 assert.equal(memberMatchEntries(rows,'E',whales)[0].allRanks['Player Damage'].guild.rank,null);
});
