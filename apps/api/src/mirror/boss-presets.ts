/** User-supplied TNW in-game boss panels, December 8 2026.
 * Monster level is not element level. Do not infer unshown attributes. */
export const bossPresets=[
 {key:'eddga',name:'Eddga',element:'Fire',race:'Brute',size:'Large',monsterLevel:100},
 {key:'orc-lord',name:'Orc Lord',element:'Earth',race:'Demi-Human',size:'Large',monsterLevel:80},
 {key:'dracula',name:'Dracula',element:'Shadow',race:'Demon',size:'Large',monsterLevel:120},
 {key:'orc-hero',name:'Orc Hero',element:'Earth',race:'Demi-Human',size:'Large',monsterLevel:80},
 {key:'goblin-leader',name:'Goblin Leader',element:'Wind',race:'Demi-Human',size:'Medium',monsterLevel:60},
 {key:'drake',name:'Drake',element:'Undead',race:'Undead',size:'Medium',monsterLevel:60},
 {key:'baphomet',name:'Baphomet',element:'Shadow',race:'Demon',size:'Large',monsterLevel:120},
 {key:'amon-ra',name:'Amon Ra',element:'Earth',race:'Demi-Human',size:'Large',monsterLevel:100}
] as const;
type Preset=typeof bossPresets[number];
type Boss={id:string;name:string;race:string|null;size:string|null;element:string|null};
const normalize=(v:string)=>v.trim().normalize('NFC').toLowerCase();
export function planBossPreset(preset:Preset,bosses:Boss[]){
 const names=preset.key==='amon-ra'?['amon ra','amon-ra']:[normalize(preset.name)];
 const candidates=bosses.filter(b=>names.includes(normalize(b.name)));
 if(candidates.length>1)return {status:'ambiguous' as const,bossId:null,missing:[],conflicts:[]};
 const boss=candidates[0];
 if(!boss)return {status:'new' as const,bossId:null,missing:[],conflicts:[]};
 const fields=['element','race','size'] as const;
 const missing=fields.filter(f=>boss[f]===null);
 const conflicts=fields.filter(f=>boss[f]!==null&&normalize(boss[f]!)!==normalize(preset[f]));
 return {status:conflicts.length?'conflict' as const:missing.length?'incomplete' as const:'ready' as const,bossId:boss.id,missing,conflicts};
}
