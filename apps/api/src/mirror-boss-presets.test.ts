import test from 'node:test';
import assert from 'node:assert/strict';
import {bossPresets,planBossPreset} from './mirror/boss-presets.js';
test('Eight screenshot-verified presets keep monster level separate from elemental level',()=>{
 assert.equal(bossPresets.length,8);
 assert.deepEqual(bossPresets.map(p=>[p.name,p.element,p.race,p.size,p.monsterLevel]),[
 ['Eddga','Fire','Brute','Large',100],['Orc Lord','Earth','Demi-Human','Large',80],['Dracula','Shadow','Demon','Large',120],['Orc Hero','Earth','Demi-Human','Large',80],['Goblin Leader','Wind','Demi-Human','Medium',60],['Drake','Undead','Undead','Medium',60],['Baphomet','Shadow','Demon','Large',120],['Amon Ra','Earth','Demi-Human','Large',100]]);
 const preset=bossPresets[7],existing={id:'1',name:'Amon-ra',element:null,race:'Demi-Human',size:'Large'};
 assert.equal(planBossPreset(preset,[]).status,'new');
 assert.deepEqual(planBossPreset(preset,[existing]),{status:'incomplete',bossId:'1',missing:['element'],conflicts:[]});
 assert.equal(planBossPreset(preset,[{...existing,element:'Earth'}]).status,'ready');
 assert.equal(planBossPreset(preset,[{...existing,element:'Fire'}]).status,'conflict');
 assert.equal(planBossPreset(preset,[existing,{...existing,id:'2',name:'Amon Ra'}]).status,'ambiguous');
});
