/** Presentation-only accents sampled from the supplied 60px WebP artwork.
 * Artwork itself is installed separately by the operator for authorized use.
 * Never infer identity, role, or class progression from this registry.
 */
const iconColors:Readonly<Record<string,string>>={
  "swordman": "#ed7777",
  "knight": "#ed7777",
  "lordknight": "#ed7777",
  "crusader": "#ed7777",
  "paladin": "#ed7777",
  "merchant": "#e69a6c",
  "blacksmith": "#e69a6c",
  "whitesmith": "#e69a6c",
  "alchemist": "#e69a6c",
  "creator": "#e69a6c",
  "archer": "#efb75d",
  "hunter": "#efb75d",
  "sniper": "#efb75d",
  "bard": "#efb75d",
  "clown": "#efb75d",
  "dancer": "#efb75d",
  "acolyte": "#7bcf7b",
  "priest": "#7bcf7b",
  "highpriest": "#7bcf7b",
  "monk": "#7bcf7b",
  "champion": "#7bcf7b",
  "mage": "#78b9ef",
  "wizard": "#78b9ef",
  "highwizard": "#78b9ef",
  "sage": "#78b9ef",
  "scholar": "#78b9ef",
  "thief": "#b18af0",
  "assassin": "#b18af0",
  "assassincross": "#b18af0",
  "rogue": "#b18af0",
  "stalker": "#b18af0",
  "alithea": "#69cbbb",
  "druid": "#69cbbb",
  "kanos": "#69cbbb",
  "gunslinger": "#ca8b88",
  "rebel": "#ca8b88",
  "nightwatch": "#ca8b88"
};
const normalize=(s:string)=>s.trim().normalize('NFC').toLowerCase().replace(/[\s_-]+/gu,'');
const aliases:Readonly<Record<string,string>>={swordsman:'swordman',magician:'mage',gypsy:'dancer'};
const familyFallback:Readonly<Record<string,string>>={flurrydancer:'#efb75d'};
export type ClassVisual={accent:string;mark:string;iconPath:string|null};
export function classVisual(job:string|null|undefined):ClassVisual{
 if(!job?.trim()||normalize(job)==='unknownclass')return {accent:'#8694a8',mark:'?',iconPath:null};
 const key=normalize(job),iconKey=Object.hasOwn(aliases,key)?aliases[key]:key;
 const accent=Object.hasOwn(iconColors,iconKey)?iconColors[iconKey]:null;
 const words=job.trim().split(/\s+/u),mark=(words.length>1?words.slice(0,2).map(w=>Array.from(w)[0]).join(''):Array.from(words[0]).slice(0,2).join('')).toUpperCase();
 return {accent:accent??(Object.hasOwn(familyFallback,key)?familyFallback[key]:'#8694a8'),mark,iconPath:accent?'/api/management/job-icons/'+iconKey+'.webp':null};
}
