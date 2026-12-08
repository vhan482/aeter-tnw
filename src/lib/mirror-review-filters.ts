import {alreadySaved,bulkSelectableRows,rowIssues,validDamage,validRank,MAX_MIRROR_ROWS,type ReviewRow,type SavedRow} from './mirror-batch';
import {isFormer,membershipAllowed} from './member-membership';
import {normalizeOcrName,type RosterIdentity} from './mirror-ocr';
export const reviewScopes=['attention','all','ready','unmatched','ambiguous','membership','conflict','invalid','saved','selected','unselected'] as const;
export type ReviewScope=typeof reviewScopes[number];
export function reviewState(r:ReviewRow,member:RosterIdentity|undefined,flags:string[],saved:boolean,sourceReady:boolean){
 const unmatched=!member,ambiguous=unmatched&&r.matchStatus==='AMBIGUOUS';
 const membership=!!member&&(isFormer(member.memberStatus)||!membershipAllowed(member,r.membershipReviewed));
 const invalid=!validRank(r.rank)||!validDamage(r.damageRaw)||!sourceReady;
 const conflict=flags.some(f=>f.startsWith('Overlapping')||f.startsWith('Saved member differs')||f.startsWith('Rank already saved'));
 const ready=!!member&&member.membershipEligibility==='eligible'&&!isFormer(member.memberStatus)&&!invalid&&!conflict&&!saved;
 return {all:true,attention:!saved&&!ready,ready,unmatched,ambiguous,membership,conflict,invalid,saved,selected:r.selected,unselected:!r.selected};
}
export function reviewMatches(r:ReviewRow,member:RosterIdentity|undefined,query:string){
 const q=normalizeOcrName(query);return !q||[r.name,member?.characterName??'',...(member?.aliases??[])].some(n=>normalizeOcrName(n).includes(q));
}
/** Preserve existing selections; assess new rows against the full batch, not a filtered subset. */
export function addEligibleSelection(rows:ReviewRow[],existing:SavedRow[],members:ReadonlyMap<string,RosterIdentity>,sourceReady:(r:ReviewRow)=>boolean,allowedKeys?:ReadonlySet<string>){
 const selected=rows.filter(r=>r.selected),keys=new Set(selected.map(r=>r.key));
 const memberIds=new Set(selected.map(r=>r.memberId).filter(Boolean)),ranks=new Set(selected.filter(r=>r.rank.trim()&&validRank(r.rank)).map(r=>Number(r.rank)));
 for(const r of bulkSelectableRows(rows,existing)){
  if(keys.size>=MAX_MIRROR_ROWS)break;
  const member=members.get(r.memberId),rank=r.rank.trim()?Number(r.rank):null;
  if(keys.has(r.key)||allowedKeys&&!allowedKeys.has(r.key)||member?.membershipEligibility!=='eligible'||isFormer(member.memberStatus)||!sourceReady(r)||memberIds.has(r.memberId)||(rank!==null&&ranks.has(rank)))continue;
  keys.add(r.key);memberIds.add(r.memberId);if(rank!==null)ranks.add(rank);
 }
 return keys;
}
export function classifyReview(rows:ReviewRow[],existing:SavedRow[],members:ReadonlyMap<string,RosterIdentity>,sourceReady:(r:ReviewRow)=>boolean){
 const flags=rowIssues(rows,existing);return new Map(rows.map(r=>[r.key,reviewState(r,members.get(r.memberId),flags.get(r.key)??[],alreadySaved(r,existing),sourceReady(r))]));
}
