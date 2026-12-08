export const membershipLabels={ACTIVE:'Active',INACTIVE:'Inactive',ON_LEAVE:'On leave',LEFT:'Left guild',REMOVED:'Removed'} as const;
export type MembershipStatus=keyof typeof membershipLabels;
export type MembershipEligibility='eligible'|'excluded'|'review';
export type MembershipIdentity={id:string;characterName:string;memberStatus?:string;version?:number;membershipEligibility?:MembershipEligibility};
export const isFormer=(status?:string)=>status==='LEFT'||status==='REMOVED';
export function membershipLabel(status?:string){return status&&status in membershipLabels?membershipLabels[status as MembershipStatus]:'Unknown membership';}
export function manilaToday(){return new Date(Date.now()+8*60*60*1000).toISOString().slice(0,10);}
export function membershipAllowed(member:MembershipIdentity|undefined,reviewed?:boolean){
 return member?.membershipEligibility==='eligible'||(member?.membershipEligibility==='review'&&reviewed===true);
}
export async function requestMembershipChange(member:MembershipIdentity,status:MembershipStatus,onExpired:()=>void){
 if(!member.version)throw Error('Reload the member index before changing membership');
 const effectiveOn=window.prompt('Effective date in Manila (YYYY-MM-DD). This is the first day of the new status.',manilaToday());
 if(effectiveOn===null)return false;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(effectiveOn))throw Error('Enter a valid effective date');
 const reason=window.prompt('Reason for changing '+member.characterName+' to '+membershipLabels[status]+' (at least 5 characters)');
 if(reason===null)return false;
 if(reason.trim().length<5||reason.trim().length>1000)throw Error('Enter a reason of 5–1000 characters');
 if(!window.confirm(member.characterName+' → '+membershipLabels[status]+' from '+effectiveOn+' (Manila). Historical performance is retained. Confirm membership change?'))return false;
 const res=await fetch('/api/management/members/'+member.id+'/membership',{method:'PATCH',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:member.version,status,effectiveOn,reason:reason.trim(),confirmed:true})});
 if(res.status===401)onExpired();
 if(!res.ok){const data=await res.json().catch(()=>({})) as {error?:string};throw Error(data.error||'Membership change failed');}
 return true;
}
