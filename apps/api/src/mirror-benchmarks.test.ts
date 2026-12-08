import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultPolicy,evaluateSession,isSupport} from './mirror/benchmarks.js';
const row=(memberId:string,damageEstimate:string,gearScore:number|null=80000,job:string|null='Sniper',marked=false)=>({memberId,damageEstimate,gearContext:{gearScore,job},marked});
test('Same class and comparable GR, exact median, self and whales excluded',()=>{
 const rows=[row('a','12000000000'),row('b','8000000000'),row('c','8000000000'),row('d','8000000000'),row('w','80000000000',80000,'Sniper',true),row('far','80000000000',120000),row('other','80000000000',80000,'Creator'),row('unknown','100',null)];
 const scores=evaluateSession(rows,defaultPolicy,true);
 assert.deepEqual(scores.get('a'),{status:'exceptional',peerCount:3,medianCP:'100000.00',efficiency:'150.00'});
 assert.equal(scores.get('w')?.status,'whale');
 assert.equal(scores.get('unknown')?.status,'unknown');
 assert.equal(evaluateSession(rows,defaultPolicy,false).get('a')?.peerCount,4);
 assert.equal(evaluateSession(rows,{...defaultPolicy,minPeers:5},true).get('a')?.status,'insufficient');
});
test('Support classes and explicit damage overrides, zero median and boundary GR',()=>{
 const rows=[row('a','120',100),row('b','0',80),row('c','0',120),row('d','0',100),row('outside','1000',121)];
 assert.equal(evaluateSession(rows,defaultPolicy,true).get('a')?.status,'zero-median');
 const p={...defaultPolicy,supportClasses:['Sniper'],overrides:[{memberId:'a',role:'damage' as const}]};
 assert.equal(isSupport(rows[0],p),false);
 assert.equal(isSupport(rows[1],p),true);
 assert.equal(evaluateSession(rows,p,true).get('a')?.status,'insufficient');
 assert.equal(evaluateSession(rows,p,true).get('b')?.status,'support');
});
test('Exact rational comparison handles large values and even median',()=>{
 const rows=[row('a','999999999999999999999999',1),row('b','10',1),row('c','20',1),row('d','30',1),row('e','40',1)];
 const r=evaluateSession(rows,defaultPolicy,true).get('a');
 assert.equal(r?.medianCP,'25.00');assert.equal(r?.status,'exceptional');
});
