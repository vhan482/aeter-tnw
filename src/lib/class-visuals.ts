/** Presentation-only class accents. These are Aeternum colors, not official game colors. */
const palette=['#ec8b87','#e9b968','#a4cf86','#69c8b9','#7db6ef','#ae9bea','#e49ac9','#c9bda7'] as const;
const familyGroups=[
 ['Swordsman','Swordman','Knight','Lord Knight','Crusader','Paladin','Rune Knight','Royal Guard'],
 ['Merchant','Blacksmith','Whitesmith','Alchemist','Creator','Mechanic','Genetic','Geneticist'],
 ['Archer','Hunter','Sniper','Ranger','Bard','Clown','Minstrel','Dancer','Gypsy','Wanderer','Flurry Dancer'],
 ['Acolyte','Priest','High Priest','Arch Bishop','Archbishop','Monk','Champion','Sura'],
 ['Mage','Magician','Wizard','High Wizard','Warlock','Sage','Scholar','Sorcerer'],
 ['Thief','Assassin','Assassin Cross','Guillotine Cross','Rogue','Stalker','Shadow Chaser'],
] as const;
const normalize=(s:string)=>s.trim().normalize('NFC').toLowerCase().replace(/\s+/g,' ');
const families=new Map<string,number>();familyGroups.forEach((g,i)=>g.forEach(n=>families.set(normalize(n),i)));
export type ClassVisual={accent:string;mark:string;iconPath:string|null};
// Populate only with approved redistributable, optimized local assets. No remote hotlinks.
const approvedIcons:Readonly<Record<string,string>>={};
export function classVisual(job:string|null|undefined):ClassVisual{
 if(!job?.trim()||normalize(job)==='unknown class')return {accent:'#8694a8',mark:'?',iconPath:null};
 const key=normalize(job),family=families.get(key);
 let hash=0;for(const c of key)hash=(hash*31+c.codePointAt(0)!)>>>0;
 const words=job.trim().split(/\s+/u),mark=(words.length>1?words.slice(0,2).map(w=>Array.from(w)[0]).join(''):Array.from(words[0]).slice(0,2).join('')).toUpperCase();
 return {accent:palette[family??hash%palette.length],mark,iconPath:approvedIcons[key]??null};
}
