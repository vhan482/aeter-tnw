/** Membership status is separate from activity, account role and encounter participation.
 * Dated transitions use Manila calendar dates. Unknown historical periods require review. */
export const memberStatuses=['ACTIVE','INACTIVE','ON_LEAVE','LEFT','REMOVED'] as const;
export type MembershipStatus=typeof memberStatuses[number];
export type MembershipTransition={from:MembershipStatus;to:MembershipStatus;effectiveOn:string;reason:string};
export type MembershipEligibility='eligible'|'excluded'|'review';
export const formerMember=(status:string)=>status==='LEFT'||status==='REMOVED';
export function manilaDate(value:Date){return new Date(value.getTime()+8*60*60*1000).toISOString().slice(0,10);}
export function membershipTransition(value:Record<string,unknown>):MembershipTransition|null{
 const {from,to,effectiveOn,reason}=value;
 if(typeof from!=='string'||typeof to!=='string'||!memberStatuses.includes(from as MembershipStatus)||!memberStatuses.includes(to as MembershipStatus)||typeof effectiveOn!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(effectiveOn)||typeof reason!=='string')return null;
 return {from:from as MembershipStatus,to:to as MembershipStatus,effectiveOn,reason};
}
export function membershipAt(member:{memberStatus:string;joinedOn:string|null},events:MembershipTransition[],on:string,today=manilaDate(new Date())):MembershipEligibility{
 if(on>=today&&formerMember(member.memberStatus))return 'excluded';
 if(member.joinedOn&&on<member.joinedOn)return 'excluded';
 const ordered=[...events].sort((a,b)=>b.effectiveOn.localeCompare(a.effectiveOn));
 const latest=ordered[0];
 // Do not guess historical dates from generic member-edit timestamps or inconsistent records.
 if(latest&&latest.to!==member.memberStatus)return 'review';
 const applicable=ordered.find(event=>event.effectiveOn<=on);
 if(applicable)return formerMember(applicable.to)?'excluded':'eligible';
 if(latest)return 'review';
 return formerMember(member.memberStatus)?'review':memberStatuses.includes(member.memberStatus as MembershipStatus)?'eligible':'review';
}
