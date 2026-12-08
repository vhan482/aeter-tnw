import assert from 'node:assert/strict';
import test from 'node:test';
import {emptyRegistryFilters,filterRegistry,filterKey,registryOptions,registryClassComposition} from '../../../src/lib/registry-filters.ts';
import type {MemberExportRow} from '../../../src/lib/member-export.ts';
test('Registry filters use observed class/rank, assigned role, membership and known GR with unknown last',()=>{
 const members=[{id:'a',characterName:'Alpha',jobClass:'Old',guildRole:'Member',combatRole:'DPS',memberStatus:'ACTIVE'},{id:'b',characterName:'Beta',jobClass:'Creator',guildRole:null,combatRole:null,memberStatus:'LEFT'},{id:'c',characterName:'Gamma',jobClass:'Creator',guildRole:'Member',combatRole:'Tank',memberStatus:'ACTIVE'}];
 const row=(player:string,gearScore:number|null):MemberExportRow=>({player,gearScore,job:'Creator',position:'Elite',row:2,sourceId:1,level:95,title:null,gender:null,weekly:0,weeklyContribution:0,totalContribution:0});
 const observations=new Map([['a',row('Alpha',80000)],['c',row('Gamma',0)]]);
 const f=(patch:Partial<typeof emptyRegistryFilters>)=>filterRegistry(members,observations,{...emptyRegistryFilters,...patch}).map(m=>m.id);
 assert.deepEqual(f({job:filterKey('Creator'),position:filterKey('Elite'),status:'ACTIVE'}),['a','c']);
 assert.deepEqual(f({role:filterKey(null)}),['b']);
 assert.deepEqual(f({score:'known'}),['a']);assert.deepEqual(f({score:'unknown'}),['b','c']);
 assert.deepEqual(f({snapshotOnly:true,search:'GAM'}),['c']);assert.deepEqual(f({sort:'gr-asc'}),['a','b','c']);
 assert.deepEqual(f({sort:'gr-desc'}),['a','b','c']);assert.deepEqual(registryOptions(members,observations,'job'),[filterKey('Creator')]);
});

test('Registry whale designation uses exact normalized name and keeps unmarked distinct from marked',()=>{
 const members=[{id:'a',characterName:'A',jobClass:null,guildRole:null,combatRole:null,memberStatus:'ACTIVE'},{id:'b',characterName:'B',jobClass:null,guildRole:null,combatRole:null,memberStatus:'ACTIVE'}];
 const marked=new Set(['A']);
 assert.deepEqual(filterRegistry(members,new Map(),{...emptyRegistryFilters,whale:'marked'},marked).map(m=>m.id),['a']);
 assert.deepEqual(filterRegistry(members,new Map(),{...emptyRegistryFilters,whale:'unmarked'},marked).map(m=>m.id),['b']);
});

test('Active class composition matches the registry filter and excludes non-active profiles',()=>{
 const members=[{id:'a',characterName:'A',jobClass:'Old',guildRole:null,combatRole:null,memberStatus:'ACTIVE'},{id:'b',characterName:'B',jobClass:'Scholar',guildRole:null,combatRole:null,memberStatus:'ACTIVE'},{id:'c',characterName:'C',jobClass:null,guildRole:null,combatRole:null,memberStatus:'ACTIVE'},{id:'d',characterName:'D',jobClass:'Scholar',guildRole:null,combatRole:null,memberStatus:'LEFT'},{id:'e',characterName:'E',jobClass:'Scholar',guildRole:null,combatRole:null,memberStatus:'ON_LEAVE'}];
 const observations=new Map([['a',{job:'Scholar'} as MemberExportRow]]);
 const composition=registryClassComposition(members,observations);
 assert.equal(composition.active,3);assert.deepEqual(composition.classes.map(c=>[c.label,c.count]),[['Scholar',2],['Unknown class',1]]);
 for(const c of composition.classes)assert.equal(filterRegistry(members,observations,{...emptyRegistryFilters,status:'ACTIVE',job:c.key}).length,c.count);
});
