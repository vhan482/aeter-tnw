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
