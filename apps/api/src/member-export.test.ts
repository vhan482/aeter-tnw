import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import {memberHeaders,parseMemberRows,compareMemberSnapshots} from '../../../src/lib/member-export.ts';
import {parseMemberWorkbook} from './roster/workbook.js';
const sample=(id:number,name:string,score:number|null)=>[id,name,95,'Creator','Example','Example','Member',score,0,3,10];
test('Member workbook parser ignores online status, preserves Unicode and zeros, rejects duplicates/formulas',async()=>{
  const rows=[[...memberHeaders,'Online Status'],[...sample(1,'Synthetic α',75000),'Online'],[...sample(2,'Synthetic β',null),'2 hours ago']];
  const expected=parseMemberRows(rows);
  const wb=new ExcelJS.Workbook();const sheet=wb.addWorksheet('Members');rows.forEach(r=>sheet.addRow(r));
  assert.deepEqual(await parseMemberWorkbook(Buffer.from(await wb.xlsx.writeBuffer())),expected);
  assert.equal(expected[0].weekly,0);assert.equal(expected[1].gearScore,null);assert.ok(!('onlineStatus' in expected[0]));
  assert.throws(()=>parseMemberRows([[...memberHeaders],sample(1,'Alpha',1),sample(2,'Alpha',2)]),/duplicate/);
  const formula=sample(1,'Alpha',1) as unknown[];formula[7]={formula:'1+1',result:2};
  assert.throws(()=>parseMemberRows([[...memberHeaders],formula]),/whole number/);
});
test('Growth compares exact names, never source Id or missing-as-zero',()=>{
  const a=parseMemberRows([[...memberHeaders],sample(1,'Alpha',100),sample(2,'Beta',100),sample(3,'Missing',50),sample(4,'Unknown',null)]);
  const b=parseMemberRows([[...memberHeaders],sample(2,'Alpha',125),sample(1,'Beta',90),sample(3,'New',80),sample(4,'Unknown',20)]);
  const rows=compareMemberSnapshots(b,a);
  assert.equal(rows[0].delta,25);assert.equal(rows[0].percent,25);assert.equal(rows[1].delta,-10);
  assert.equal(rows.find(r=>r.player==='New')?.delta,null);assert.equal(rows.find(r=>r.player==='Missing')?.current,null);assert.equal(rows.find(r=>r.player==='Unknown')?.delta,null);
});
