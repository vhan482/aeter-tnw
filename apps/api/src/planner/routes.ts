import express,{type Express} from 'express';
import type pg from 'pg';
import {and,asc,desc,eq,inArray,isNull,sql} from 'drizzle-orm';
import {drizzle} from 'drizzle-orm/node-postgres';
import type {NodePgDatabase} from 'drizzle-orm/node-postgres';
import {z} from 'zod';
import {officerAccounts,members,memberAliases,memberWorkbookImports,mirrorWorldSessions,mirrorWorldBosses,mirrorWorldResults,leagueMatches,leagueWorkbookImports,leaguePlayerTabResults,rosterPlans,rosterParties,rosterAssignments,rosterPlanHistory} from '../db/schema.js';
import {actor,conflict,handleConstraint,invalid,noStore,notFound,rosterEditorOnly,wrap,type Guards,type Officer} from '../ops/common.js';
import {planRegistrySync} from '../roster/snapshot-sync.js';
import {workbookPlannerStats,screenshotPlannerStats,type FieldStats} from './league-intelligence.js';
import type {LeagueTabRow} from '../league/metrics.js';
import {estimateCharacterPower} from '../mirror/damage.js';
import {fields,planInput,planIssues,isCurrentMember,scopeAllowsPlan,type PlanInput} from './validation.js';
import {canEditRoster,isRole,isRosterScope,validRosterScope} from '../auth/roles.js';

const base='/api/management/roster-plans',uuid=z.string().uuid();
const active=(id:string)=>and(eq(rosterPlans.id,id),isNull(rosterPlans.archivedAt));
type Reader=Pick<NodePgDatabase,'select'>;
type WriteOutcome={error:string;status:number}|{plan:typeof rosterPlans.$inferSelect & {parties:PlanInput['parties']}};
export function registerPlannerRoutes(app:Express,pool:pg.Pool,guards:Guards){
 const db=drizzle(pool);
 app.use(base,noStore,guards.authenticate,guards.ready);
 const json=express.json({limit:'96kb'});
 app.use(base,(req,res,next)=>{
   if(req.method!=='POST'&&req.method!=='PUT')return next();
   json(req,res,error=>{if(error){res.status((error as {status?:number}).status===413?413:400).json({error:'Invalid or oversized formation'});return;}next();});
 });
 app.get(base,wrap(async(_req,res)=>{
   const plans=await db.select().from(rosterPlans).where(isNull(rosterPlans.archivedAt)).orderBy(desc(rosterPlans.eventOn),desc(rosterPlans.updatedAt)).limit(101);
   res.json({plans:plans.slice(0,100),truncated:plans.length>100});
 }));
 app.get(base+'/member-pool',wrap(async(req,res)=>{
   const q=z.object({sessionId:uuid.optional(),matchId:uuid.optional()}).strict().safeParse(req.query);if(!q.success){invalid(res);return;}
   const people=await db.select({id:members.id,characterName:members.characterName,jobClass:members.jobClass,combatRole:members.combatRole,memberStatus:members.memberStatus}).from(members).orderBy(asc(members.characterName),asc(members.id)).limit(1001);
   const aliases=await db.select({memberId:memberAliases.memberId,alias:memberAliases.alias}).from(memberAliases).limit(10001);
   const [snapshot]=await db.select({id:memberWorkbookImports.id,capturedAt:memberWorkbookImports.capturedAt,createdAt:memberWorkbookImports.createdAt,rows:memberWorkbookImports.rows}).from(memberWorkbookImports).orderBy(desc(sql`coalesce(${memberWorkbookImports.capturedAt},${memberWorkbookImports.createdAt})`),desc(memberWorkbookImports.createdAt),desc(memberWorkbookImports.id)).limit(1);
   const complete=people.length<=1000&&aliases.length<=10000;
   const observed=new Map(snapshot&&complete?planRegistrySync(snapshot.rows,people,aliases).flatMap(e=>e.state==='matched'&&e.memberId?[[e.memberId,e.row] as const]:[]):[]);
   const matches=await db.select({id:leagueMatches.id,opponentGuild:leagueMatches.opponentGuild,occurredAt:leagueMatches.occurredAt,result:leagueMatches.result}).from(leagueMatches).where(sql`exists (select 1 from ${leagueWorkbookImports} where ${leagueWorkbookImports.matchId}=${leagueMatches.id}) or exists (select 1 from ${leaguePlayerTabResults} where ${leaguePlayerTabResults.matchId}=${leagueMatches.id})`).orderBy(desc(leagueMatches.occurredAt),desc(leagueMatches.id)).limit(100);
   const match=q.data.matchId?matches.find(m=>m.id===q.data.matchId):matches[0];
   if(q.data.matchId&&!match){notFound(res);return;}
   let league=new Map<string,FieldStats[]>(),leagueSource:'WORKBOOK'|'SCREENSHOT'|null=null,leagueTruncated=false;
   if(match){
     const [workbook]=await db.select({rows:leagueWorkbookImports.rows}).from(leagueWorkbookImports).where(eq(leagueWorkbookImports.matchId,match.id)).limit(1);
     if(workbook){
       leagueSource='WORKBOOK';
       if(complete)league=workbookPlannerStats(workbook.rows,people,aliases);
     }else{
       leagueSource='SCREENSHOT';
       const observations=await db.select({observation:leaguePlayerTabResults,characterName:members.characterName}).from(leaguePlayerTabResults).innerJoin(members,eq(leaguePlayerTabResults.memberId,members.id)).where(eq(leaguePlayerTabResults.matchId,match.id)).limit(3001);
       leagueTruncated=observations.length>3000;
       if(!leagueTruncated)league=screenshotPlannerStats(observations.map(({observation:o,characterName})=>({...o,characterName,battlefield:o.battlefield as LeagueTabRow['battlefield'],tab:o.tab as LeagueTabRow['tab']})));
     }
   }
   const sessions=await db.select({id:mirrorWorldSessions.id,boss:mirrorWorldBosses.name,startsAt:mirrorWorldSessions.startsAt}).from(mirrorWorldSessions).innerJoin(mirrorWorldBosses,eq(mirrorWorldSessions.bossId,mirrorWorldBosses.id)).where(isNull(mirrorWorldSessions.archivedAt)).orderBy(desc(mirrorWorldSessions.startsAt),desc(mirrorWorldSessions.id)).limit(100);
   const session=q.data.sessionId?sessions.find(s=>s.id===q.data.sessionId):undefined;
   if(q.data.sessionId&&!session){notFound(res);return;}
   const results=session?await db.select({memberId:mirrorWorldResults.memberId,damageRaw:mirrorWorldResults.damageRaw,damageEstimate:mirrorWorldResults.damageEstimate,gearContext:mirrorWorldResults.gearContext}).from(mirrorWorldResults).where(eq(mirrorWorldResults.sessionId,session.id)).limit(1001):[];
   const byId=new Map(results.map(r=>[r.memberId,r]));
   res.json({members:people.slice(0,1000).map(p=>{
     const o=observed.get(p.id),r=byId.get(p.id),gr=o?.gearScore;
     return {...p,jobClass:o?.job??p.jobClass,league:league.get(p.id)??[],gr:gr!=null&&Number.isSafeInteger(gr)&&gr>0?gr:null,cp:r?estimateCharacterPower(r.damageEstimate,r.gearContext?.gearScore):null,cpGr:r?.gearContext?.gearScore??null,cpClass:r?.gearContext?.job??null,damageRaw:r?.damageRaw??null};
   }),snapshot:snapshot?{id:snapshot.id,capturedAt:snapshot.capturedAt,createdAt:snapshot.createdAt}:null,matches,match:match??null,leagueSource,leagueTruncated,sessions,session:session??null,truncated:!complete||results.length>1000});
 }));
 async function formation(reader:Reader,plan:typeof rosterPlans.$inferSelect){
   const parties=await reader.select().from(rosterParties).where(eq(rosterParties.planId,plan.id)).orderBy(asc(rosterParties.ordinal));
   const rows=await reader.select().from(rosterAssignments).where(eq(rosterAssignments.planId,plan.id)).orderBy(asc(rosterAssignments.ordinal));
   return {...plan,parties:parties.map(p=>({id:p.id,name:p.name,field:z.enum(fields).parse(p.field),raid:p.raid,capacity:p.capacity,leaderId:p.leaderId,memberIds:rows.filter(r=>r.partyId===p.id).map(r=>r.memberId)}))};
 }
 app.get(base+'/:id',wrap(async(req,res)=>{
   const id=uuid.safeParse(req.params.id);if(!id.success){invalid(res);return;}
   const result=await db.transaction(async tx=>{
     const [plan]=await tx.select().from(rosterPlans).where(active(id.data)).for('share');
     return plan?formation(tx,plan):null;
   });
   if(!result){notFound(res);return;}res.json({plan:result});
 }));
 async function write(id:string|null,version:number|null,input:PlanInput,officer:Officer):Promise<WriteOutcome>{
   const problems=planIssues(input);if(problems.length)return {error:problems.join('; '),status:422} as const;
   return db.transaction(async tx=>{
     const officerId=officer.id;
     const [account]=await tx.select().from(officerAccounts).where(eq(officerAccounts.id,officerId)).for('share');
     if(!account?.active||account.mustChangePassword||!isRole(account.role)||!isRosterScope(account.rosterScope)||!validRosterScope(account.role,account.rosterScope)||!canEditRoster(account.role)||account.role!==officer.role||account.rosterScope!==officer.rosterScope)return {error:'Account access changed; sign in again',status:403} as const;
     let existing:typeof rosterPlans.$inferSelect|undefined;
     if(id){
       [existing]=await tx.select().from(rosterPlans).where(active(id)).for('update');
       if(!existing)return {error:'Formation not found',status:404} as const;
       if(existing.version!==version)return {error:'Another officer changed this formation; reopen it before saving',status:409} as const;
     }
     if(!scopeAllowsPlan(account.rosterScope,existing?await formation(tx,existing):null,input))return {error:'Your roster access is limited to '+account.rosterScope+' battlefield in an existing formation; other battlefields, reserves and formation settings are read-only',status:403} as const;
     const memberIds=input.parties.flatMap(p=>p.memberIds);
     if(memberIds.length){
       const people=await tx.select({id:members.id,status:members.memberStatus}).from(members).where(inArray(members.id,memberIds)).orderBy(members.id).for('share');
       if(people.length!==memberIds.length||people.some(p=>!isCurrentMember(p.status)))return {error:'A selected player is no longer a current member; remove or replace them and retry',status:422} as const;
     }
     const {parties,...fields}=input;
     const [plan]=existing?await tx.update(rosterPlans).set({...fields,version:existing.version+1,updatedBy:officerId,updatedAt:new Date()}).where(eq(rosterPlans.id,existing.id)).returning():await tx.insert(rosterPlans).values({...fields,createdBy:officerId,updatedBy:officerId}).returning();
     if(existing){
       await tx.delete(rosterAssignments).where(eq(rosterAssignments.planId,plan.id));
       await tx.delete(rosterParties).where(eq(rosterParties.planId,plan.id));
     }
     if(parties.length)await tx.insert(rosterParties).values(parties.map(({memberIds:_,...p},ordinal)=>({...p,planId:plan.id,ordinal})));
     const assignments=parties.flatMap(p=>p.memberIds.map((memberId,ordinal)=>({planId:plan.id,partyId:p.id,memberId,ordinal})));
     if(assignments.length)await tx.insert(rosterAssignments).values(assignments);
     await tx.insert(rosterPlanHistory).values({planId:plan.id,version:plan.version,actorId:officerId,action:existing?'UPDATED':'CREATED',snapshot:input});
     return {plan:{...plan,parties}};
   });
 }
 app.post(base,guards.csrf,rosterEditorOnly,wrap(async(req,res)=>{
   const b=planInput.safeParse(req.body);if(!b.success){invalid(res);return;}
   try{const result=await write(null,null,b.data,actor(res));if('error' in result){res.status(result.status).json({error:result.error});return;}res.status(201).json(result);}catch(e){if(!handleConstraint(e,res))throw e;}
 }));
 app.put(base+'/:id',guards.csrf,rosterEditorOnly,wrap(async(req,res)=>{
   const id=uuid.safeParse(req.params.id),b=planInput.extend({version:z.number().int().min(1)}).safeParse(req.body);
   if(!id.success||!b.success){invalid(res);return;}
   const {version,...input}=b.data;
   try{const result=await write(id.data,version,input,actor(res));if('error' in result){res.status(result.status).json({error:result.error});return;}res.json(result);}catch(e){if(!handleConstraint(e,res))throw e;}
 }));
 app.delete(base+'/:id',guards.csrf,wrap(async(req,res)=>{
   if(actor(res).role!=='GUILD_LEADER'){res.status(403).json({error:'Guild Leader access required'});return;}
   const id=uuid.safeParse(req.params.id),b=z.object({version:z.number().int().min(1),reason:z.string().trim().min(5).max(1000),confirmed:z.literal(true)}).strict().safeParse(req.body);
   if(!id.success||!b.success){invalid(res);return;}
   const result=await db.transaction(async tx=>{
     const [p]=await tx.select().from(rosterPlans).where(active(id.data)).for('update');
     if(!p)return 'missing';if(p.version!==b.data.version)return 'conflict';
     const before=await formation(tx,p);
     await tx.update(rosterPlans).set({archivedAt:new Date(),updatedAt:new Date(),updatedBy:actor(res).id,version:p.version+1}).where(eq(rosterPlans.id,p.id));
     await tx.insert(rosterPlanHistory).values({planId:p.id,version:p.version+1,actorId:actor(res).id,action:'ARCHIVED',snapshot:{...before,reason:b.data.reason}});
     return 'ok';
   });
   if(result==='missing'){notFound(res);return;}if(result==='conflict'){conflict(res);return;}res.status(204).end();
 }));
}
