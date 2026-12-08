import test from 'node:test';
import assert from 'node:assert/strict';
import {rankSession} from './mirror/rankings.js';
import {evaluateSession,defaultPolicy} from './mirror/benchmarks.js';
import {repairableGearContext,type GearContext} from './mirror/gear-context.js';
const rows=['a','b','c','d'].map((memberId,i)=>({memberId,marked:false,damageEstimate:String(1000+i*100),gearContext:{job:'Sniper',gearScore:100}}));
test('Profile subject-only computation retains complete comparison pools',()=>{
 assert.deepEqual(rankSession(rows,true,'b').get('b'),rankSession(rows,true).get('b'));
 assert.deepEqual(evaluateSession(rows,defaultPolicy,true,'b').get('b'),evaluateSession(rows,defaultPolicy,true).get('b'));
 assert.equal(rankSession(rows,true,'b').size,1);
 assert.equal(evaluateSession(rows,defaultPolicy,true,'b').size,1);
});
test('Historical repair only attaches new usable observations to unlinked context',()=>{
 const context:GearContext={snapshotId:'s',sourceRow:2,sourcePlayer:'A',capturedAt:'2026-12-08T00:00:00Z',gearScore:100,job:'Sniper',reason:null};
 assert.equal(repairableGearContext(null,context),true);
 assert.equal(repairableGearContext(context,context),false);
 assert.equal(repairableGearContext(null,{...context,sourceRow:null}),false);
 assert.equal(repairableGearContext(null,{...context,gearScore:null,job:null}),false);
 assert.equal(repairableGearContext({...context,sourceRow:null,gearScore:100},context),false);
});
