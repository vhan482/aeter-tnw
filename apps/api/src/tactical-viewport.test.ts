import assert from 'node:assert/strict';
import test from 'node:test';
import {fullViewport,boundViewport,zoomViewport,panViewport,boardPoint,gridCell,MAPS} from '../../../src/lib/tactical-viewport.js';
test('map mapping and normalized grid references are stable',()=>{
 assert.equal(MAPS.MAIN.id,'30020');assert.equal(MAPS.SUB.id,'30021');
 assert.equal(gridCell({x:0,y:0}),'A1');assert.equal(gridCell({x:1,y:1}),'P16');
 assert.equal(gridCell({x:.5,y:.5}),'I9');
 assert.deepEqual(boardPoint(fullViewport(),{x:.25,y:.75}),{x:.25,y:.75});
});
test('zoom preserves anchor, clamps bounds, and can reset',()=>{
 const v=zoomViewport(fullViewport(),2,{x:.25,y:.75});
 assert.deepEqual(v,{x:.125,y:.375,size:.5});
 assert.deepEqual(boardPoint(v,{x:.25,y:.75}),{x:.25,y:.75});
 assert.equal(zoomViewport(v,100).size,.125);
 assert.deepEqual(zoomViewport(v,.001),fullViewport());
 assert.deepEqual(boundViewport({x:NaN,y:0,size:1}),fullViewport());
});
test('pan is viewport relative and cannot leave map',()=>{
 const v={x:.25,y:.25,size:.5};
 assert.deepEqual(panViewport(v,1,1),{x:.5,y:.5,size:.5});
 assert.deepEqual(panViewport(v,-1,-1),{x:0,y:0,size:.5});
 assert.deepEqual(panViewport(fullViewport(),1,1),fullViewport());
});
