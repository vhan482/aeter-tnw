import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeMirrorCsv,parseMirrorCsv,parseMirrorSheetCells,mirrorSheetCells} from '../../../src/lib/mirror-sheet.ts';
const sid='12345678-1234-1234-1234-123456789012';
const row={sessionId:sid,player:'=Example',rank:'1',damageRaw:'18.8b',sourceReference:'page, one.png'};
test('Mirror exchange preserves source strings, lowercase units and spreadsheet formula safety',()=>{
 const rows=[row,{...row,player:"'literal",rank:'',damageRaw:'850m'}];
 const csv=encodeMirrorCsv(rows);assert.ok(csv.includes('"\'=Example"'));
 assert.deepEqual(parseMirrorCsv(new TextEncoder().encode(csv),sid),rows);
 assert.deepEqual(parseMirrorSheetCells(mirrorSheetCells(rows),sid),rows);
 assert.throws(()=>parseMirrorCsv(new TextEncoder().encode(csv),'other'));
 assert.throws(()=>parseMirrorSheetCells(mirrorSheetCells([{...row,damageRaw:'invalid'}]),sid));
 const formula:unknown[][]=mirrorSheetCells([row]);formula[1][1]={formula:'1+1',result:2};
 assert.throws(()=>parseMirrorSheetCells(formula,sid));
});

test('Flexible intake binds blank or omitted session and source fields; rejects mismatches',()=>{
 const cells=[['Player','Rank','Displayed Damage'],['Fixture',1,'0'],['Unicode試',2,'970.2M']];
 const parsed=parseMirrorSheetCells(cells,sid);
 assert.deepEqual(parsed,[{sessionId:sid,player:'Fixture',rank:'1',damageRaw:'0',sourceReference:''},{sessionId:sid,player:'Unicode試',rank:'2',damageRaw:'970.2M',sourceReference:''}]);
 assert.deepEqual(parseMirrorCsv(new TextEncoder().encode('Player,Rank,Displayed Damage\nFixture,1,0'),sid),[parsed[0]]);
 assert.equal(parseMirrorSheetCells([['Session ID','Player','Rank','Displayed Damage','Source Reference'],['','Fixture','1','0','']],sid)[0].sessionId,sid);
 assert.throws(()=>parseMirrorSheetCells([['Session ID','Player','Rank','Displayed Damage'],['wrong','Fixture','1','0']],sid),/session does not match/);
 assert.throws(()=>parseMirrorSheetCells([['Player','Rank','Displayed Damage','Unknown'],['Fixture','1','0','x']],sid));
 assert.throws(()=>parseMirrorSheetCells([['Player','Player','Rank','Displayed Damage'],['Fixture','Other','1','0']],sid));
 assert.throws(()=>parseMirrorSheetCells([['Player','Rank','Displayed Damage'],['Fixture',1,{formula:'1+1',result:2}]],sid));
});
