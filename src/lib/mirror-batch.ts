import {matchRosterIdentity,parseMirrorLeaderboardText,normalizeOcrName,type OcrCandidate,type RosterIdentity} from './mirror-ocr';
export const MAX_MIRROR_PAGES=30,MAX_MIRROR_BYTES=75*1024*1024,MAX_MIRROR_ROWS=200;
export type ReviewRow={key:string;pageId:number;name:string;memberId:string;rank:string;damageRaw:string;selected:boolean;membershipReviewed?:boolean;warnings:string[];matchStatus:string;sourceReference?:string};
export type SavedRow={memberId:string;rank:number|null;damageRaw?:string};
// Conservative suggestions only; never assign an ID from edit distance.
export function nameSuggestions(name:string,roster:RosterIdentity[]){
 const needle=normalizeOcrName(name);
 if(needle.length<4||needle.length>128)return [];
 const distance=(a:string,b:string)=>{
   let prev=Array.from({length:b.length+1},(_,i)=>i);
   for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row.push(Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1)));prev=row;}
   return prev[b.length];
 };
 const clean=(s:string)=>normalizeOcrName(s).replace(/^[©®()\s]+/u,'');
 const suggestions=roster.map(m=>({name:m.characterName,score:Math.min(...[m.characterName,...(m.aliases??[])].map(a=>distance(clean(needle),normalizeOcrName(a))))})).filter(m=>m.score<=(needle.length>=8?2:1)).sort((a,b)=>a.score-b.score).slice(0,3);
 return suggestions.map(m=>m.name);
}
export function proposedRows(pageId:number,text:string,roster:RosterIdentity[],observations?:OcrCandidate[]):ReviewRow[]{
 return (observations??parseMirrorLeaderboardText(text)).map((candidate,i)=>{
   const match=matchRosterIdentity(candidate.detectedName,roster);
   const suggestions=match.status==='UNMATCHED'?nameSuggestions(candidate.detectedName,roster):[];
   return {key:pageId+':'+i,pageId,name:candidate.detectedName,memberId:match.memberId??'',rank:candidate.rank===null?'':String(candidate.rank),damageRaw:candidate.damageRaw,selected:false,warnings:[...candidate.warnings,...(suggestions.length?['Suggested roster names — verify: '+suggestions.join(', ')]:[])],matchStatus:match.status};
 });
}
export function validRank(value:string){return !value.trim()||(/^\d{1,3}$/.test(value.trim())&&Number(value)>=1&&Number(value)<=500);}
export function validDamage(raw:string){
 const text=raw.trim().toUpperCase();
 if(text.length>32||!/^(?:\d{1,3}(?:,\d{3})+|\d{1,15})(?:\.\d{1,3})?\s*[KMBT]?$/.test(text))return false;
 const m=/^(\d{1,15})(?:\.(\d{1,3}))?([KMBT]?)$/.exec(text.replaceAll(',','').replace(/\s+/g,''));
 if(!m)return false;
 const exponent=({'':0,K:3,M:6,B:9,T:12} as Record<string,number>)[m[3]],decimal=m[2]??'';
 return decimal.length<=exponent&&BigInt(m[1])*10n**BigInt(exponent)+(decimal?BigInt(decimal)*10n**BigInt(exponent-decimal.length):0n)<10n**24n;
}
// Compare displayed observations, not estimated damage or rounded equivalence.
const rawKey=(raw:string)=>raw.trim().replace(/\s+/g,'').toUpperCase();
export function alreadySaved(row:ReviewRow,existing:SavedRow[]){
 const rank=row.rank.trim()&&validRank(row.rank)?Number(row.rank):null;
 return !!row.memberId&&validRank(row.rank)&&validDamage(row.damageRaw)&&existing.some(saved=>
   saved.memberId===row.memberId&&saved.rank===rank&&saved.damageRaw!==undefined&&rawKey(saved.damageRaw)===rawKey(row.damageRaw));
}
/** Keep one representative of exact, matched observations for bulk selection.
 * Keep all other observations visible and block actual disagreements. */
export function bulkSelectableRows(rows:ReviewRow[],existing:SavedRow[]){
 const seen=new Set<string>();
 const representatives=rows.filter(row=>{
   if(!row.memberId||!row.rank.trim()||!validRank(row.rank)||!validDamage(row.damageRaw))return true;
   const key=JSON.stringify([row.memberId,Number(row.rank),rawKey(row.damageRaw)]);
   if(seen.has(key))return false;seen.add(key);return true;
 });
 const flags=rowIssues(representatives,existing);
 return representatives.filter(row=>!flags.get(row.key)?.length);
}
export function rowIssues(rows:ReviewRow[],existing:SavedRow[]){
 const memberCounts=new Map<string,number>(),rankCounts=new Map<number,number>();
 for(const row of rows){
   if(row.memberId)memberCounts.set(row.memberId,(memberCounts.get(row.memberId)??0)+1);
   if(row.rank.trim()&&validRank(row.rank)){const rank=Number(row.rank);rankCounts.set(rank,(rankCounts.get(rank)??0)+1);}
 }
 const savedMembers=new Set(existing.map(r=>r.memberId)),savedRanks=new Set(existing.flatMap(r=>r.rank===null?[]:[r.rank]));
 return new Map(rows.map(r=>{
   const warnings:string[]=[],rank=r.rank.trim()&&validRank(r.rank)?Number(r.rank):null;
   if(!r.memberId)warnings.push('Choose a verified member');
   if(!validRank(r.rank))warnings.push('Invalid rank');
   if(!validDamage(r.damageRaw))warnings.push('Invalid damage');
   if(alreadySaved(r,existing))warnings.push('Already saved — matching result');
   else{
     if(r.memberId&&savedMembers.has(r.memberId))warnings.push('Saved member differs — review existing result');
     if(rank!==null&&savedRanks.has(rank))warnings.push('Rank already saved — review existing result');
   }
   if(r.memberId&&(memberCounts.get(r.memberId)??0)>1)warnings.push('Overlapping member — keep one');
   if(rank!==null&&(rankCounts.get(rank)??0)>1)warnings.push('Overlapping rank — review');
   return [r.key,warnings] as const;
 }));
}
