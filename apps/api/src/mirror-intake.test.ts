import test from 'node:test';
import assert from 'node:assert/strict';
import {detectLeaderboardRows} from '../../../src/lib/mirror-geometry.ts';
import {alreadySaved,bulkSelectableRows,proposedRows,type ReviewRow} from '../../../src/lib/mirror-batch.ts';
test('Cream row segmentation excludes blue pinned summary; tolerates variable offset and cropped last row',()=>{
 const width=400,height=290,pixels=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<pixels.length;i+=4){pixels[i]=100;pixels[i+1]=120;pixels[i+2]=190;pixels[i+3]=255;}
 const fill=(left:number,top:number,right:number,bottom:number,color:number[])=>{
   for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){const i=(y*width+x)*4;pixels.set(color,i);}
 };
 for(const y of [20,70,120,170])fill(25,y,385,y+40,[252,248,234,255]);
 fill(25,220,385,280,[180,225,245,255]);
 const rows=detectLeaderboardRows(pixels,width,height);
 assert.equal(rows.length,4);
 assert.ok(rows.every(r=>r.rank.left+r.rank.width<r.name.left&&r.name.left+r.name.width<=r.damage.left+1&&r.damage.left+r.damage.width<=385&&r.rank.top<220));
 assert.equal(detectLeaderboardRows(new Uint8ClampedArray(width*height*4),width,height).length,0);
});
test('Partial fields survive recognition; fuzzy names remain suggestions only',()=>{
 const rows=proposedRows(1,'',[{id:'one',characterName:'Fixture'}],[
  {sourceLine:'1 Fixtur',detectedName:'Fixtur',rank:1,damageRaw:'',warnings:['Damage unreadable']}
 ]);
 assert.equal(rows.length,1);assert.equal(rows[0].memberId,'');assert.equal(rows[0].selected,false);
 assert.ok(rows[0].warnings.some(w=>w.includes('Fixture')));
});
test('Identical overlap selects one representative, saved matches and conflicting rows stay unselected',()=>{
 const a:ReviewRow={key:'a',pageId:1,name:'Fixture',memberId:'m',rank:'1',damageRaw:'12.2B',selected:false,warnings:[],matchStatus:'EXACT'};
 const duplicate={...a,key:'b',pageId:2,damageRaw:'12.2b'};
 assert.deepEqual(bulkSelectableRows([a,duplicate],[]).map(r=>r.key),['a']);
 assert.equal(bulkSelectableRows([a,{...duplicate,damageRaw:'12.3B'}],[]).length,0);
 assert.equal(bulkSelectableRows([a,{...duplicate,memberId:'other'}],[]).length,0);
 assert.equal(alreadySaved(a,[{memberId:'m',rank:1,damageRaw:'12.2b'}]),true);
 assert.equal(alreadySaved(a,[{memberId:'m',rank:1,damageRaw:'12.3B'}]),false);
 assert.equal(bulkSelectableRows([a,duplicate],[{memberId:'m',rank:1,damageRaw:'12.2B'}]).length,0);
});
