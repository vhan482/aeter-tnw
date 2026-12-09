import assert from 'node:assert/strict';
import test from 'node:test';
import {classifyOpponentSource,countCaseVariantGroups} from './league/opponent-registry-preview.js';
const source=(label='Rival')=>({opponentGuild:label,rowCount:4,actualCount:4,pairs:[['Aeternum','MAIN'],['Aeternum','SUB'],[label,'MAIN'],[label,'SUB']]});
test('only exact reviewed guild label with both fields qualifies',()=>{
 assert.deepEqual(classifyOpponentSource(source()),{kind:'candidate',label:'Rival'});
 assert.deepEqual(classifyOpponentSource(source('Équipe')),{kind:'candidate',label:'Équipe'});
});
test('home guild, case variants of home and noncanonical metadata require review',()=>{
 for(const label of ['Aeternum','aeternum',' Rival ','','E\u0301quipe','Rival\n'])assert.deepEqual(classifyOpponentSource(source(label)),{kind:'review',reason:'invalid-metadata'});
});
test('metadata/source discrepancies never silently merge',()=>{
 const s=source();
 for(const name of ['Other','rival','Rival II']){
  assert.equal(classifyOpponentSource({...s,pairs:[['Aeternum','MAIN'],['Aeternum','SUB'],[name,'MAIN'],[name,'SUB']]}).kind,'review');
 }
 assert.equal(classifyOpponentSource({...s,pairs:[...s.pairs.slice(0,3),s.pairs[2]]}).kind,'review');
 assert.equal(classifyOpponentSource({...s,actualCount:5}).kind,'review');
 assert.equal(classifyOpponentSource({...s,pairs:null}).kind,'review');
});
test('exact repeats are not collisions; case variants are flagged without merging',()=>{
 assert.equal(countCaseVariantGroups(['Rival','Rival','rival','Other','OTHER','OTHER']),2);
 assert.equal(countCaseVariantGroups(['Rival','Rival II']),0);
});
