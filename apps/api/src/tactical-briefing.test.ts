import assert from 'node:assert/strict';
import test from 'node:test';
import {visibleObjects,revisionLabel,canExportBriefing,exportFilename,layerLabel,type BriefingLayers} from '../../../src/lib/tactical-briefing.js';
import type {Annotation} from '../../../src/lib/tactical-drawing.js';
const items:Annotation[]=[{id:'a',kind:'line',color:'#ffffff',width:.003,start:{x:0,y:0},end:{x:1,y:1}},{id:'p',kind:'party',partyId:'party',at:{x:.5,y:.5},color:'#f4d27e',width:.006}];
const layers:BriefingLayers={grid:true,drawings:true,parties:true,artwork:true};
test('presentation layer filtering never changes source objects',()=>{
 const before=JSON.stringify(items);
 assert.deepEqual(visibleObjects(items,layers),items);
 assert.deepEqual(visibleObjects(items,{...layers,drawings:false}),[items[1]]);
 assert.deepEqual(visibleObjects(items,{...layers,parties:false}),[items[0]]);
 assert.deepEqual(visibleObjects(items,{...layers,parties:false,drawings:false}),[]);
 assert.deepEqual(visibleObjects(items,{...layers,artwork:false,grid:false}),items);
 assert.equal(JSON.stringify(items),before);
});
test('only unchanged saved officer strategies can export; historical revisions stay explicit',()=>{
 const saved={version:1,latestVersion:2};
 assert.equal(canExportBriefing(true,saved,false),true);
 assert.equal(canExportBriefing(false,saved,false),false);
 assert.equal(canExportBriefing(true,saved,true),false);
 assert.equal(canExportBriefing(true,null,false),false);
 assert.equal(revisionLabel(null,false),'Unsaved draft');
 assert.equal(revisionLabel(saved,true),'Unsaved changes to revision 1');
 assert.equal(revisionLabel(saved,false),'Saved revision 1 (historical)');
 assert.equal(revisionLabel({version:2,latestVersion:2},false),'Saved revision 2');
});
test('neutral export filenames and presentation scope are explicit and bounded',()=>{
 assert.equal(exportFilename('../Guild / Test','MAIN',3),'Guild-Test-main-v3-neutral.png');
 assert.equal(exportFilename('神罗','SUB',1),'strategy-sub-v1-neutral.png');
 assert.ok(exportFilename('x'.repeat(200),'SUB',1).length<100);
 assert.equal(layerLabel({...layers,grid:false,parties:false}),'Grid off | Drawings on | Parties off');
});
