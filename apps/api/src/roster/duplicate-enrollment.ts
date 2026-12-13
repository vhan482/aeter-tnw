import type {Express} from 'express';
import type pg from 'pg';
import {and,desc,eq,inArray,sql} from 'drizzle-orm';
import {drizzle} from 'drizzle-orm/node-postgres';
import {z} from 'zod';
import {members,memberAliases,memberChanges,memberWorkbookImports as imports,memberSnapshotReviews as reviews} from '../db/schema.js';
import {actor,invalid,wrap,handleConstraint,type Guards} from '../ops/common.js';
import {planRegistrySync,missingRegistryProfiles} from './snapshot-sync.js';
import {formerMember} from './membership.js';
import {applyResolution} from './workbook.js';
export const retiredPrefix='[Merged duplicate] ';
export const retiredName=(name:string,id:string)=>retiredPrefix+name.slice(0,70)+' '+id;
export const isRetiredDuplicate=(member:{characterName:string;memberStatus:string})=>member.memberStatus==='REMOVED'&&member.characterName.startsWith(retiredPrefix);
const input=z.object({snapshotId:z.string().uuid(),originalId:z.string().uuid(),duplicateId:z.string().uuid(),originalVersion:z.number().int().min(1),duplicateVersion:z.number().int().min(1),apply:z.boolean(),confirmed:z.literal(true).optional()}).strict().refine(b=>b.originalId!==b.duplicateId&&(!b.apply||b.confirmed===true));
const folded=(v:string)=>v.trim().normalize('NFC').toLowerCase();
export function registerDuplicateEnrollmentRoute(app:Express,pool:pg.Pool,guards:Guards){
 const db=drizzle(pool),effective=sql`coalesce(${imports.capturedAt},${imports.createdAt})`;
 app.post('/api/management/roster-snapshots/registry-merge',guards.csrf,wrap(async(req,res)=>{
  if(actor(res).role!=='GUILD_LEADER'){res.status(403).json({error:'Guild Leader access required for duplicate identity correction'});return;}
  const parsed=input.safeParse(req.body);if(!parsed.success){invalid(res);return;}
  const b=parsed.data;
  try{
   const result=await db.transaction(async tx=>{
    if(b.apply){
     await tx.execute(sql`lock table member_workbook_imports in share mode`);
     await tx.execute(sql`lock table members in share row exclusive mode`);
     await tx.execute(sql`lock table member_aliases in share row exclusive mode`);
    }
    const [snapshot]=await tx.select({id:imports.id,rows:imports.rows,capturedAt:imports.capturedAt,createdAt:imports.createdAt}).from(imports).orderBy(desc(effective),desc(imports.createdAt),desc(imports.id)).limit(1);
    if(!snapshot||snapshot.id!==b.snapshotId)return {error:'Latest dossier changed. Refresh and review again.'};
    const pairQuery=tx.select().from(members).where(inArray(members.id,[b.originalId,b.duplicateId])).orderBy(members.id);
    const pair=b.apply?await pairQuery.for('update'):await pairQuery;
    const original=pair.find(p=>p.id===b.originalId),duplicate=pair.find(p=>p.id===b.duplicateId);
    if(!original||!duplicate||original.version!==b.originalVersion||duplicate.version!==b.duplicateVersion||formerMember(original.memberStatus)||duplicate.memberStatus!=='ACTIVE')return {error:'Profiles changed or are not eligible. Refresh and review again.'};
    const profiles=await tx.select({id:members.id,characterName:members.characterName,memberStatus:members.memberStatus}).from(members).limit(1001);
    const aliases=await tx.select({memberId:memberAliases.memberId,alias:memberAliases.alias}).from(memberAliases).limit(10001);
    if(profiles.length>1000||aliases.length>10000)return {error:'Registry exceeds safe review limits.'};
    if(!missingRegistryProfiles(snapshot.rows,profiles,aliases).some(p=>p.id===original.id))return {error:'Original profile must be missing from the latest dossier without an ambiguous alias match.'};
    const observed=planRegistrySync(snapshot.rows,profiles,aliases).find(e=>e.state==='matched'&&!e.reason&&e.memberId===duplicate.id);
    if(!observed)return {error:'Duplicate must be an unambiguous current dossier match.'};
    const audit=await tx.select({action:memberChanges.action,changes:memberChanges.changes}).from(memberChanges).where(eq(memberChanges.memberId,duplicate.id)).limit(2);
    const counts=(await tx.execute<{label:string;count:number}>(sql`
     select 'Verified weekly GR' as label,count(*)::int as count from weekly_gear_ratings where member_id=${duplicate.id}
     union all select 'Mirror World',count(*)::int from mirror_world_results where member_id=${duplicate.id}
     union all select 'Guild League',count(*)::int from league_player_tab_results where member_id=${duplicate.id}
     union all select 'Attendance observations',count(*)::int from attendance_observations where member_id=${duplicate.id}
     union all select 'Attendance assessments',count(*)::int from attendance_assessments where member_id=${duplicate.id}
     union all select 'Officer cases',count(*)::int from member_action_cases where member_id=${duplicate.id}
     union all select 'Raid assignments',count(*)::int from roster_assignments where member_id=${duplicate.id}
     union all select 'Party leadership',count(*)::int from roster_parties where leader_id=${duplicate.id}
     union all select 'Formation revisions',count(*)::int from roster_plan_history where position(${duplicate.id} in snapshot::text)>0
     union all select 'Aliases',count(*)::int from member_aliases where member_id=${duplicate.id}
    `)).rows;
    const blockers=counts.filter(c=>c.count>0).map(c=>c.label+': '+c.count);
    if(audit.length!==1||audit[0].action!=='SNAPSHOT_IMPORT'||audit[0].changes.characterName!==duplicate.characterName||duplicate.version!==1||duplicate.legacyId||duplicate.joinedOn||duplicate.combatRole)blockers.push('Duplicate has profile edits or was not created solely by snapshot enrollment.');
    if(aliases.some(a=>a.memberId!==original.id&&folded(a.alias)===folded(original.characterName)))blockers.push('Original name also belongs to another alias; resolve identity conflict first.');
    // Keep name-based manual tags intact; require explicit manual reconciliation rather than silently moving them.
    const tags=(await tx.execute<{count:number}>(sql`select count(*)::int as count from league_whale_tags where lower(player)=lower(${original.characterName}) and marked=true`)).rows[0]?.count??0;
    if(tags)blockers.push('Original IGN has a manual whale tag. Review the tag before correcting the identity.');
    const [baseline]=await tx.select({id:imports.id,rows:imports.rows}).from(imports).where(sql`${effective} < ${(snapshot.capturedAt??snapshot.createdAt).toISOString()}::timestamptz`).orderBy(desc(effective),desc(imports.createdAt),desc(imports.id)).limit(1);
    let comparison:{baselineId:string;version:number;resolutions:ReturnType<typeof applyResolution>}|null=null;
    if(baseline&&baseline.rows.some(r=>r.player===original.characterName)&&!baseline.rows.some(r=>r.player===duplicate.characterName)){
     const [prior]=await tx.select({version:reviews.version,resolutions:reviews.resolutions}).from(reviews).where(and(eq(reviews.currentId,snapshot.id),eq(reviews.baselineId,baseline.id))).orderBy(desc(reviews.version)).limit(1);
     const old=prior?.resolutions??[];
     const overlaps=old.filter(r=>r.previous===original.characterName||r.current===duplicate.characterName);
     if(overlaps.some(r=>r.kind==='rename'&&(r.previous!==original.characterName||r.current!==duplicate.characterName)))blockers.push('Conflicting confirmed name change in the preceding comparison.');
     else if(!overlaps.some(r=>r.kind==='rename')){
      const remaining=old.filter(r=>r.previous!==original.characterName&&r.current!==duplicate.characterName);
      comparison={baselineId:baseline.id,version:(prior?.version??0)+1,resolutions:applyResolution(snapshot.rows,baseline.rows,remaining,{kind:'rename',previous:original.characterName,current:duplicate.characterName})};
     }
    }
    const preview={original:{id:original.id,name:original.characterName},duplicate:{id:duplicate.id,name:duplicate.characterName},counts,blockers,gearScore:observed.row.gearScore,comparisonWillUpdate:!!comparison};
    if(!b.apply)return {preview};
    if(blockers.length)return {error:'Duplicate requires manual reconciliation: '+blockers.join('; ')};
    // No dependent observations or revisions are moved or deleted. Preserve the duplicate
    // UUID and enrollment audit as an explicitly retired identity, not a guild departure.
    await tx.update(members).set({characterName:retiredName(duplicate.characterName,duplicate.id),memberStatus:'REMOVED',version:sql`${members.version}+1`,updatedAt:new Date()}).where(eq(members.id,duplicate.id));
    await tx.update(members).set({characterName:duplicate.characterName,version:sql`${members.version}+1`,updatedAt:new Date()}).where(eq(members.id,original.id));
    await tx.insert(memberAliases).values({memberId:original.id,alias:original.characterName}).onConflictDoNothing();
    if(comparison)await tx.insert(reviews).values({currentId:snapshot.id,baselineId:comparison.baselineId,version:comparison.version,resolutions:comparison.resolutions,reviewedBy:actor(res).id});
    await tx.insert(memberChanges).values([
     {memberId:original.id,actorId:actor(res).id,action:'DUPLICATE_MERGED',changes:{snapshotId:snapshot.id,duplicateId:duplicate.id,characterName:{from:original.characterName,to:duplicate.characterName}}},
     {memberId:duplicate.id,actorId:actor(res).id,action:'DUPLICATE_RETIRED',changes:{snapshotId:snapshot.id,canonicalId:original.id,originalName:original.characterName,duplicateName:duplicate.characterName}}
    ]);
    return {preview,applied:true};
   });
   if('error' in result){res.status(409).json({error:result.error});return;}
   res.json(result);
  }catch(e){if(!handleConstraint(e,res))throw e;}
 }));
}
