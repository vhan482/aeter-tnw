/** Account roles are management permissions, not in-game guild ranks. */
export const roles=['GUILD_LEADER','OFFICER','CLERK','ROSTER_EDITOR'] as const;
export type Role=typeof roles[number];
export const rosterScopes=['ALL','MAIN','SUB'] as const;
export type RosterScope=typeof rosterScopes[number];
export function isRosterScope(value:string):value is RosterScope{return rosterScopes.some(scope=>scope===value);}
export function validRosterScope(role:Role,scope:RosterScope){return role==='ROSTER_EDITOR'||scope==='ALL';}
export const provisionableRoles=['OFFICER','CLERK','ROSTER_EDITOR'] as const;
export function isRole(value:string):value is Role{return roles.some(role=>role===value);}
export function canReview(role:Role){return role==='GUILD_LEADER'||role==='OFFICER';}
export function canEditRoster(role:Role){return canReview(role)||role==='ROSTER_EDITOR';}
const base='/api/management/roster-plans';
const detail=/^\/api\/management\/roster-plans\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const icon=/^\/api\/management\/job-icons\/[a-z]+\.webp$/;
/** Exact method/path allowlist, evaluated before management handlers.
 * Unknown routes, archive, tactical work and all other management data are denied.
 * Query validation is still performed by the target route.
 */
export function rosterEditorAllowed(method:string,originalUrl:string){
 const path=originalUrl.split('?')[0];
 if(method==='GET')return path===base||path===base+'/member-pool'||detail.test(path)||icon.test(path);
 if(method==='POST')return path===base;
 if(method==='PUT')return detail.test(path);
 return false;
}
