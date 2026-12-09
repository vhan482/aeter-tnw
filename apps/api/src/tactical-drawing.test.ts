import assert from 'node:assert/strict';
import test from 'node:test';
import {addPoint,commit,emptyHistory,undo,redo,translate,useful,labelText,MAX_POINTS,MAX_ANNOTATIONS,MAX_HISTORY,MAX_LABEL,type Annotation} from '../../../src/lib/tactical-drawing.js';
const line:Annotation={id:'fixture',kind:'arrow',color:'#f4d27e',width:.006,start:{x:.125,y:.25},end:{x:.75,y:.5}};
test('normalized annotation translation clamps entire geometry and preserves shape',()=>{
 assert.deepEqual(translate(line,1,-1),{...line,start:{x:.375,y:0},end:{x:1,y:.25}});
 assert.deepEqual(translate(line,-1,1),{...line,start:{x:0,y:.75},end:{x:.625,y:1}});
 assert.equal(translate(line,NaN,0),line);
});
test('stroke sampling and annotations are bounded',()=>{
 let points=[{x:0,y:0}];
 for(let i=1;i<1000;i++)points=addPoint(points,{x:i/1000,y:i/1000});
 assert.equal(points.length,MAX_POINTS);
 assert.equal(addPoint(points,{x:1,y:1}),points);
 const single=[{x:.5,y:.5}];assert.equal(addPoint(single,{x:.5001,y:.5001}),single);
 const h=emptyHistory();assert.equal(commit(h,Array.from({length:MAX_ANNOTATIONS+1},()=>line)),h);
});
test('undo, redo and clear stay independent for each board',()=>{
 const initial=emptyHistory(),main=commit(initial,[line]),sub=emptyHistory();
 assert.deepEqual(sub.present,[]);
 const cleared=commit(main,[]);assert.deepEqual(cleared.present,[]);
 assert.deepEqual(undo(cleared).present,[line]);assert.deepEqual(redo(undo(cleared)).present,[]);
 assert.deepEqual(commit(undo(main),[{...line,id:'other'}]).future,[]);
 let h=initial;for(let i=0;i<100;i++)h=commit(h,[{...line,id:String(i)}]);
 assert.equal(h.past.length,MAX_HISTORY);
 assert.equal(undo(initial),initial);assert.equal(redo(initial),initial);
});
test('discard accidental zero-size shapes and sanitize bounded plain text',()=>{
 assert.equal(useful({...line,end:line.start}),false);
 assert.equal(useful({...line,kind:'rectangle',end:{x:line.start.x,y:1}}),false);
 assert.equal(useful(line),true);
 assert.equal(useful({id:'x',kind:'pen',color:'#ffffff',width:.003,points:[line.start]}),false);
 assert.equal(labelText('  Hold\n here  '),'Hold  here');
 assert.equal(labelText('x'.repeat(200)).length,MAX_LABEL);
});
