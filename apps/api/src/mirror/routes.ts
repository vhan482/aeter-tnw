import express, {type Express} from 'express';
import type pg from 'pg';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { z } from 'zod';
import { members, memberAliases, mirrorWorldBosses, mirrorWorldSessions, mirrorWorldResults,
  mirrorWorldResultHistory, mirrorWorldBossHistory, attendanceEvidence, mirrorBenchmarkPolicies, leagueWhaleTags, memberChanges } from '../db/schema.js';
import { actor, conflict, handleConstraint, invalid, noStore, notFound,
  reviewerOnly, wrap, type Guards } from '../ops/common.js';
import { estimateAverageDps, estimateCharacterPower, parseDamageDisplay } from './damage.js';
import {defaultPolicy,evaluateSession,isSupport,type BenchmarkPolicy} from './benchmarks.js';
import {rankSession} from './rankings.js';
import {loadGearContexts,repairableGearContext} from './gear-context.js';
import { buildMirrorTrends } from './insights.js';
import {bossPresets,planBossPreset} from './boss-presets.js';
import {manilaDate,membershipAt,membershipTransition,type MembershipTransition} from '../roster/membership.js';
import type {NodePgDatabase} from 'drizzle-orm/node-postgres';

const base = '/api/management/mirror-world';
const uuid = z.string().uuid();
const optionalName = (length: number) => z.string().trim().min(1).max(length).nullable().default(null);
const bossBody = z.object({
  name: z.string().trim().min(1).max(100),
  race: optionalName(50),size:optionalName(50),element:optionalName(50),
  elementLevel:z.number().int().min(1).max(10).nullable().default(null)
}).strict();
const bossEditBody=bossBody.extend({
  version:z.number().int().min(1),
  reason:z.string().trim().min(5).max(1000)
}).strict();
const sessionBody = z.object({
  bossId:uuid,
  startsAt:z.string().datetime({offset:true}),
  durationSeconds:z.number().int().min(60).max(7200).default(600),
  rotation:optionalName(80)
}).strict();
const resultFields = z.object({
  memberId:uuid,
  rank:z.number().int().min(1).max(500).nullable(),
  damageRaw:z.string().trim().min(1).max(32),
  sourceReference:z.string().trim().min(3).max(255),
  evidenceUploadId:uuid.nullable().default(null),
  reviewed:z.literal(true),membershipReviewed:z.literal(true).optional()
}).strict();
const editFields = resultFields.extend({
  version:z.number().int().min(1),
  reason:z.string().trim().min(5).max(1000)
}).strict();

export function registerMirrorWorldRoutes(app:Express,pool:pg.Pool,guards:Guards) {
  const db=drizzle(pool);
  app.use(base,noStore,guards.authenticate,guards.ready);
  const activeSession=isNull(mirrorWorldSessions.archivedAt);
  const activeById=(id:string)=>and(eq(mirrorWorldSessions.id,id),activeSession);
  async function membershipStates(source:Pick<NodePgDatabase,'select'>,people:{id:string;memberStatus:string;joinedOn:string|null}[],date:Date){
    if(!people.length)return new Map<string,ReturnType<typeof membershipAt>>();
    const records=await source.select({memberId:memberChanges.memberId,changes:memberChanges.changes}).from(memberChanges).where(and(eq(memberChanges.action,'MEMBERSHIP_CHANGED'),inArray(memberChanges.memberId,people.map(p=>p.id))));
    const events=new Map<string,MembershipTransition[]>();
    for(const record of records){const event=membershipTransition(record.changes);if(event)events.set(record.memberId,[...(events.get(record.memberId)??[]),event]);}
    return new Map(people.map(p=>[p.id,membershipAt(p,events.get(p.id)??[],manilaDate(date))]));
  }
  const allowedMembership=(state:ReturnType<typeof membershipAt>|undefined,reviewed?:true)=>state==='eligible'||(state==='review'&&reviewed===true);
  const membershipError='Selected member is outside the encounter membership period or requires historical membership confirmation; refresh and review';


  const policyInput=z.object({
    version:z.number().int().min(0).max(2147483646),
    policy:z.object({grRange:z.number().int().min(5).max(40),minPeers:z.number().int().min(3).max(10),
      supportClasses:z.array(z.string().trim().min(1).max(128).transform(s=>s.normalize('NFC'))).max(100),
      overrides:z.array(z.object({memberId:uuid,role:z.enum(['support','damage'])}).strict()).max(500)
    }).strict()
  }).strict();
  app.put(base+'/benchmark-policy',guards.csrf,reviewerOnly,wrap(async(req,res)=>{
    const body=policyInput.safeParse(req.body);
    if(!body.success){invalid(res);return;}
    const {version,policy}=body.data;
    if(new Set(policy.supportClasses).size!==policy.supportClasses.length||new Set(policy.overrides.map(o=>o.memberId)).size!==policy.overrides.length){invalid(res);return;}
    const saved=await db.transaction(async tx=>{
      await tx.execute(sql`LOCK TABLE mirror_benchmark_policies IN SHARE ROW EXCLUSIVE MODE`);
      const [latest]=await tx.select().from(mirrorBenchmarkPolicies).orderBy(desc(mirrorBenchmarkPolicies.version)).limit(1);
      if((latest?.version??0)!==version)return 'conflict' as const;
      // Existing override IDs may refer to a since-removed member; only new IDs require existence.
      const prior=new Set(latest?.policy.overrides.map(o=>o.memberId)??[]);
      const ids=policy.overrides.filter(o=>!prior.has(o.memberId)).map(o=>o.memberId);
      if(ids.length&&(await tx.select({id:members.id}).from(members).where(inArray(members.id,ids))).length!==ids.length)return 'invalid' as const;
      const [next]=await tx.insert(mirrorBenchmarkPolicies).values({version:version+1,policy,updatedBy:actor(res).id}).returning();
      return next;
    });
    if(saved==='conflict'){conflict(res);return;}
    if(saved==='invalid'){invalid(res);return;}
    res.json({version:saved.version,policy:saved.policy});
  }));

  app.get(base+'/bosses',wrap(async(_req,res)=>{
    const bosses=await db.select().from(mirrorWorldBosses).orderBy(mirrorWorldBosses.name).limit(250);
    res.json({bosses});
  }));

  app.get(base+'/boss-presets',wrap(async(_req,res)=>{
    const bosses=await db.select().from(mirrorWorldBosses);
    res.json({presets:bossPresets.map(p=>({...p,...planBossPreset(p,bosses)}))});
  }));
  // Explicit officer-reviewed setup; retain existing IDs, session FKs and non-null metadata.
  app.post(base+'/boss-presets',guards.csrf,reviewerOnly,wrap(async(req,res)=>{
    const body=z.object({reviewed:z.literal(true)}).strict().safeParse(req.body);
    if(!body.success){invalid(res);return;}
    const result=await db.transaction(async tx=>{
      await tx.execute(sql`LOCK TABLE mirror_world_bosses IN SHARE ROW EXCLUSIVE MODE`);
      const bosses=await tx.select().from(mirrorWorldBosses);
      let created=0,updated=0;
      const skipped:string[]=[];
      for(const p of bossPresets){
        const plan=planBossPreset(p,bosses);
        if(plan.status==='ambiguous'||plan.status==='conflict'){skipped.push(p.name);continue;}
        if(plan.status==='new'){
          await tx.insert(mirrorWorldBosses).values({name:p.name,element:p.element,race:p.race,size:p.size,elementLevel:null,createdBy:actor(res).id});
          created++;continue;
        }
        if(plan.status!=='incomplete')continue;
        const before=bosses.find(b=>b.id===plan.bossId)!;
        const [after]=await tx.update(mirrorWorldBosses).set({element:before.element??p.element,race:before.race??p.race,size:before.size??p.size,version:sql`${mirrorWorldBosses.version}+1`}).where(eq(mirrorWorldBosses.id,before.id)).returning();
        const snapshot=(boss:typeof before)=>({name:boss.name,race:boss.race,size:boss.size,element:boss.element,elementLevel:boss.elementLevel,version:boss.version});
        await tx.insert(mirrorWorldBossHistory).values({bossId:before.id,before:snapshot(before),after:snapshot(after),reason:'Confirmed TNW boss preset from supplied in-game reference panel (December 8, 2026)',changedBy:actor(res).id});
        updated++;
      }
      return {created,updated,skipped};
    });
    res.json(result);
  }));
  app.post(base+'/bosses',guards.csrf,reviewerOnly,wrap(async(req,res)=>{
    const body=bossBody.safeParse(req.body);
    if(!body.success){invalid(res);return;}
    try{
      const [boss]=await db.insert(mirrorWorldBosses).values({...body.data,createdBy:actor(res).id}).returning();
      res.status(201).json({boss});
    }catch(error){if(!handleConstraint(error,res))throw error;}
  }));


  /** Officers maintain editable boss context; the version and reason prevent
   * silent overwrites when boss taxonomy changes after a match. */
  app.patch(base+'/bosses/:id',guards.csrf,reviewerOnly,wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id),body=bossEditBody.safeParse(req.body);
    if(!id.success||!body.success){invalid(res);return;}
    const {version,reason,...fields}=body.data;
    try{
      const result=await db.transaction(async tx=>{
        const [before]=await tx.select().from(mirrorWorldBosses)
          .where(eq(mirrorWorldBosses.id,id.data)).limit(1);
        if(!before)return null;
        if(before.version!==version)return 'conflict' as const;
        const [after]=await tx.update(mirrorWorldBosses).set({
          ...fields,version:sql`${mirrorWorldBosses.version}+1`
        }).where(and(eq(mirrorWorldBosses.id,id.data),
          eq(mirrorWorldBosses.version,version))).returning();
        if(!after)return 'conflict' as const;
        const snapshot=(boss:typeof before)=>({
          name:boss.name,race:boss.race,size:boss.size,element:boss.element,
          elementLevel:boss.elementLevel,version:boss.version
        });
        await tx.insert(mirrorWorldBossHistory).values({
          bossId:id.data,before:snapshot(before),after:snapshot(after),
          reason,changedBy:actor(res).id
        });
        return after;
      });
      if(result===null){notFound(res);return;}
      if(result==='conflict'){conflict(res);return;}
      res.json({boss:result});
    }catch(error){if(!handleConstraint(error,res))throw error;}
  }));

  app.get(base+'/bosses/:id/history',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);
    if(!id.success){invalid(res);return;}
    const [boss]=await db.select({id:mirrorWorldBosses.id}).from(mirrorWorldBosses)
      .where(eq(mirrorWorldBosses.id,id.data)).limit(1);
    if(!boss){notFound(res);return;}
    const changes=await db.select().from(mirrorWorldBossHistory)
      .where(eq(mirrorWorldBossHistory.bossId,id.data))
      .orderBy(desc(mirrorWorldBossHistory.changedAt)).limit(100);
    res.json({changes});
  }));

  /** Same-boss, same-member comparisons only. This intentionally does not
   * infer missing runs, unverified GR or equivalence across boss rotations.
   * Display is bounded; a 'best' value is only best among returned records.
   */
  app.get(base+'/insights',wrap(async(req,res)=>{
    const query=z.object({
      bossId:uuid,memberId:uuid,
      limit:z.coerce.number().int().min(2).max(100).default(40)
    }).strict().safeParse(req.query);
    if(!query.success){invalid(res);return;}
    const {bossId,memberId,limit}=query.data;
    const [boss]=await db.select({id:mirrorWorldBosses.id,name:mirrorWorldBosses.name})
      .from(mirrorWorldBosses).where(eq(mirrorWorldBosses.id,bossId)).limit(1);
    const [member]=await db.select({id:members.id,name:members.characterName})
      .from(members).where(eq(members.id,memberId)).limit(1);
    if(!boss||!member){notFound(res);return;}
    const found=await db.select({
      sessionId:mirrorWorldSessions.id,startsAt:mirrorWorldSessions.startsAt,
      durationSeconds:mirrorWorldSessions.durationSeconds,
      rank:mirrorWorldResults.rank,damageRaw:mirrorWorldResults.damageRaw,
      damageEstimate:mirrorWorldResults.damageEstimate,
      approximate:mirrorWorldResults.approximate,
      sourceReference:mirrorWorldResults.sourceReference
    }).from(mirrorWorldResults)
      .innerJoin(mirrorWorldSessions,
        eq(mirrorWorldResults.sessionId,mirrorWorldSessions.id))
      .where(and(activeSession,eq(mirrorWorldSessions.bossId,bossId),
        eq(mirrorWorldResults.memberId,memberId)))
      .orderBy(desc(mirrorWorldSessions.startsAt),desc(mirrorWorldSessions.id))
      .limit(limit+1);
    const hasMore=found.length>limit;
    const rows=buildMirrorTrends(found.slice(0,limit).reverse()).reverse();
    res.json({boss,member,rows,hasMore,
      note:'Only reviewed rows shown. Changes are approximate average-DPS estimates for the same boss; other match conditions may differ.'});
  }));

  app.get(base+'/sessions',wrap(async(_req,res)=>{
    const sessions=await db.select({
      id:mirrorWorldSessions.id,bossId:mirrorWorldSessions.bossId,
      bossName:mirrorWorldBosses.name,startsAt:mirrorWorldSessions.startsAt,
      durationSeconds:mirrorWorldSessions.durationSeconds,
      rotation:mirrorWorldSessions.rotation
    }).from(mirrorWorldSessions)
      .innerJoin(mirrorWorldBosses,eq(mirrorWorldSessions.bossId,mirrorWorldBosses.id))
      .where(activeSession).orderBy(desc(mirrorWorldSessions.startsAt)).limit(100);
    res.json({sessions});
  }));

  app.post(base+'/sessions',guards.csrf,wrap(async(req,res)=>{
    const body=sessionBody.safeParse(req.body);
    if(!body.success){invalid(res);return;}
    const [boss]=await db.select({id:mirrorWorldBosses.id}).from(mirrorWorldBosses)
      .where(eq(mirrorWorldBosses.id,body.data.bossId)).limit(1);
    if(!boss){notFound(res);return;}
    const [session]=await db.insert(mirrorWorldSessions).values({
      bossId:body.data.bossId,startsAt:new Date(body.data.startsAt),
      durationSeconds:body.data.durationSeconds,rotation:body.data.rotation,
      createdBy:actor(res).id
    }).returning();
    res.status(201).json({session});
  }));

  // Leader-only removal from active records. Preserve source and correction history.
  app.delete(base+'/sessions/:id',guards.csrf,wrap(async(req,res)=>{
    if(actor(res).role!=='GUILD_LEADER'){res.status(403).json({error:'Guild Leader access required'});return;}
    const id=uuid.safeParse(req.params.id);
    const body=z.object({reason:z.string().trim().min(5).max(1000),expectedResults:z.number().int().min(0).max(500),confirmed:z.literal(true)}).strict().safeParse(req.body);
    if(!id.success||!body.success){invalid(res);return;}
    const result=await db.transaction(async tx=>{
      const [session]=await tx.select({id:mirrorWorldSessions.id}).from(mirrorWorldSessions).where(activeById(id.data)).for('update');
      if(!session)return 'missing' as const;
      const [count]=await tx.select({count:sql<number>`count(*)::int`}).from(mirrorWorldResults).where(eq(mirrorWorldResults.sessionId,id.data));
      if(count.count!==body.data.expectedResults)return 'conflict' as const;
      await tx.update(mirrorWorldSessions).set({archivedAt:new Date(),archivedBy:actor(res).id,archiveReason:body.data.reason}).where(activeById(id.data));
      return 'archived' as const;
    });
    if(result==='missing'){notFound(res);return;}
    if(result==='conflict'){conflict(res);return;}
    res.status(204).end();
  }));

  async function sessionDetail(id:string) {
    const [session]=await db.select({
      id:mirrorWorldSessions.id,bossId:mirrorWorldSessions.bossId,
      bossName:mirrorWorldBosses.name,startsAt:mirrorWorldSessions.startsAt,
      durationSeconds:mirrorWorldSessions.durationSeconds,
      rotation:mirrorWorldSessions.rotation
    }).from(mirrorWorldSessions)
      .innerJoin(mirrorWorldBosses,eq(mirrorWorldSessions.bossId,mirrorWorldBosses.id))
      .where(activeById(id)).limit(1);
    return session;
  }

  async function latestBenchmarkPolicy(){
    const [saved]=await db.select().from(mirrorBenchmarkPolicies).orderBy(desc(mirrorBenchmarkPolicies.version)).limit(1);
    return {version:saved?.version??0,policy:saved?.policy??defaultPolicy};
  }
  async function sessionAnalytics(session:{id:string;durationSeconds:number},policy:BenchmarkPolicy,subjectId?:string){
    let rows=await db.select({result:mirrorWorldResults,characterName:members.characterName})
      .from(mirrorWorldResults)
      .innerJoin(members,eq(mirrorWorldResults.memberId,members.id))
      .where(eq(mirrorWorldResults.sessionId,session.id))
      .orderBy(mirrorWorldResults.rank,mirrorWorldResults.reviewedAt)
      .limit(501);
    const truncated=rows.length>500;
    if(truncated&&subjectId){rows=await db.select({result:mirrorWorldResults,characterName:members.characterName}).from(mirrorWorldResults).innerJoin(members,eq(mirrorWorldResults.memberId,members.id)).where(and(eq(mirrorWorldResults.sessionId,session.id),eq(mirrorWorldResults.memberId,subjectId))).limit(1);}
    const names=[...new Set(rows.slice(0,500).map(r=>r.characterName.trim().normalize('NFC')))];
    const tags=names.length?await db.select({player:leagueWhaleTags.player}).from(leagueWhaleTags).where(and(eq(leagueWhaleTags.guild,'Aeternum'),eq(leagueWhaleTags.marked,true),inArray(leagueWhaleTags.player,names))):[];
    const markedNames=new Set(tags.map(t=>t.player));
    const results=rows.slice(0,500).map(({result,characterName})=>({
      ...result,characterName,marked:markedNames.has(characterName.trim().normalize('NFC')),
      averageDpsEstimate:estimateAverageDps(result.damageEstimate,session.durationSeconds),
      characterPower:estimateCharacterPower(result.damageEstimate,result.gearContext?.gearScore)
    }));
    const all=truncated?null:evaluateSession(results,policy,false,subjectId),nonWhale=truncated?null:evaluateSession(results,policy,true,subjectId);
    const allRanks=truncated?null:rankSession(results,false,subjectId),nonWhaleRanks=truncated?null:rankSession(results,true,subjectId);

    return {truncated,results:results.filter(r=>!subjectId||r.memberId===subjectId).map(r=>({...r,support:isSupport(r,policy),allEvaluation:all?.get(r.memberId)??null,nonWhaleEvaluation:nonWhale?.get(r.memberId)??null,allRanks:allRanks?.get(r.memberId)??null,nonWhaleRanks:nonWhaleRanks?.get(r.memberId)??null}))};
  }

  app.get(base+'/sessions/:id',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);
    if(!id.success){invalid(res);return;}
    const session=await sessionDetail(id.data);
    if(!session){notFound(res);return;}
    const benchmarkPolicy=await latestBenchmarkPolicy();
    res.json({session,benchmarkPolicy,...await sessionAnalytics(session,benchmarkPolicy.policy)});
  }));

  // Stable member UUID, bounded history. Never return other players' rows.
  app.get(base+'/member-performance/:memberId',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.memberId);
    const query=z.object({bossId:uuid.optional(),limit:z.coerce.number().int().min(1).max(40).default(20)}).strict().safeParse(req.query);
    if(!id.success||!query.success){invalid(res);return;}
    const [member]=await db.select({id:members.id,characterName:members.characterName}).from(members).where(eq(members.id,id.data)).limit(1);
    if(!member){notFound(res);return;}
    const bosses=await db.selectDistinct({id:mirrorWorldBosses.id,name:mirrorWorldBosses.name}).from(mirrorWorldResults)
      .innerJoin(mirrorWorldSessions,eq(mirrorWorldResults.sessionId,mirrorWorldSessions.id))
      .innerJoin(mirrorWorldBosses,eq(mirrorWorldSessions.bossId,mirrorWorldBosses.id))
      .where(and(activeSession,eq(mirrorWorldResults.memberId,id.data))).orderBy(mirrorWorldBosses.name).limit(250);
    const found=await db.select({id:mirrorWorldSessions.id,bossId:mirrorWorldSessions.bossId,bossName:mirrorWorldBosses.name,startsAt:mirrorWorldSessions.startsAt,durationSeconds:mirrorWorldSessions.durationSeconds,rotation:mirrorWorldSessions.rotation})
      .from(mirrorWorldResults).innerJoin(mirrorWorldSessions,eq(mirrorWorldResults.sessionId,mirrorWorldSessions.id))
      .innerJoin(mirrorWorldBosses,eq(mirrorWorldSessions.bossId,mirrorWorldBosses.id))
      .where(and(activeSession,eq(mirrorWorldResults.memberId,id.data),query.data.bossId?eq(mirrorWorldSessions.bossId,query.data.bossId):undefined))
      .orderBy(desc(mirrorWorldSessions.startsAt),desc(mirrorWorldSessions.id)).limit(query.data.limit+1);
    const benchmarkPolicy=await latestBenchmarkPolicy();
    const entries=[];
    for(const session of found.slice(0,query.data.limit)){
      const detail=await sessionAnalytics(session,benchmarkPolicy.policy,id.data);
      const result=detail.results[0];
      if(result)entries.push({session,result,truncated:detail.truncated});
    }
    res.json({member,bosses,entries,benchmarkPolicyVersion:benchmarkPolicy.version,hasMore:found.length>query.data.limit});
  }));

  // Explicit reviewed association for legacy or previously unmatched rows.
  app.get(base+'/sessions/:id/gear-review',reviewerOnly,wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);if(!id.success){invalid(res);return;}
    const session=await sessionDetail(id.data);if(!session){notFound(res);return;}
    const rows=await db.select({result:mirrorWorldResults,characterName:members.characterName}).from(mirrorWorldResults)
      .innerJoin(members,eq(mirrorWorldResults.memberId,members.id)).where(eq(mirrorWorldResults.sessionId,id.data)).orderBy(mirrorWorldResults.rank,mirrorWorldResults.id).limit(501);
    if(rows.length>500){res.status(422).json({error:'Session exceeds historical review limit'});return;}
    const missing=rows.filter(r=>r.result.gearContext?.sourceRow==null&&r.result.gearContext?.gearScore==null&&r.result.gearContext?.job==null);
    const contexts=await loadGearContexts(db,session.startsAt,missing.map(r=>r.result.memberId));
    res.json({missing:missing.length,candidates:missing.flatMap(({result,characterName})=>{
      const context=contexts.get(result.memberId);
      return repairableGearContext(result.gearContext,context)?[{id:result.id,version:result.version,characterName,memberId:result.memberId,context}]:[];
    })});
  }));
  app.post(base+'/sessions/:id/gear-review',guards.csrf,reviewerOnly,wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);
    const body=z.object({reviewed:z.literal(true),reason:z.string().trim().min(5).max(1000),rows:z.array(z.object({id:uuid,version:z.number().int().min(1),snapshotId:uuid,sourceRow:z.number().int().min(2).max(1001)}).strict()).min(1).max(200)}).strict().safeParse(req.body);
    if(!id.success||!body.success||new Set(body.data.rows.map(r=>r.id)).size!==body.data.rows.length){invalid(res);return;}
    const requested=body.data.rows;
    const updated=await db.transaction(async tx=>{
      const [session]=await tx.select({startsAt:mirrorWorldSessions.startsAt}).from(mirrorWorldSessions).where(activeById(id.data)).for('update');
      if(!session)return 'missing' as const;
      const rows=await tx.select().from(mirrorWorldResults).where(and(eq(mirrorWorldResults.sessionId,id.data),inArray(mirrorWorldResults.id,requested.map(r=>r.id)))).for('update');
      if(rows.length!==requested.length)return 'conflict' as const;
      const contexts=await loadGearContexts(tx,session.startsAt,rows.map(r=>r.memberId));
      const plans=rows.map(row=>({row,choice:requested.find(r=>r.id===row.id)!,context:contexts.get(row.memberId)}));
      if(plans.some(({row,choice,context})=>row.version!==choice.version||!repairableGearContext(row.gearContext,context)||context.snapshotId!==choice.snapshotId||context.sourceRow!==choice.sourceRow))return 'conflict' as const;
      for(const {row,context} of plans){
        await tx.update(mirrorWorldResults).set({gearContext:context!,version:sql`${mirrorWorldResults.version}+1`}).where(eq(mirrorWorldResults.id,row.id));
        await tx.insert(mirrorWorldResultHistory).values({resultId:row.id,before:{gearContext:row.gearContext},after:{gearContext:context},reason:body.data.reason,changedBy:actor(res).id});
      }
      return rows.length;
    });
    if(updated==='missing'){notFound(res);return;}
    if(updated==='conflict'){conflict(res);return;}
    res.json({updated});
  }));

  /** Roster identities and historic aliases for the local OCR review dialog.
   * Human matching remains mandatory if a detected name is ambiguous.
   */
  app.get(base+'/roster-index',wrap(async(req,res)=>{
    const query=z.object({sessionId:uuid.optional()}).strict().safeParse(req.query);
    if(!query.success){invalid(res);return;}
    const session=query.data.sessionId?await sessionDetail(query.data.sessionId):null;
    if(query.data.sessionId&&!session){notFound(res);return;}
    const people=await db.select({
      id:members.id,characterName:members.characterName,memberStatus:members.memberStatus,joinedOn:members.joinedOn,version:members.version
    }).from(members).orderBy(members.characterName,members.id).limit(1001);
    const eligibility=session?await membershipStates(db,people.slice(0,1000),session.startsAt):null;
    const history=await db.select({memberId:memberAliases.memberId,alias:memberAliases.alias})
      .from(memberAliases).orderBy(memberAliases.memberId,memberAliases.alias).limit(10001);
    const aliases=new Map<string,string[]>();
    for(const row of history)aliases.set(row.memberId,[...(aliases.get(row.memberId)??[]),row.alias]);
    res.json({members:people.slice(0,1000).map(p=>({...p,aliases:aliases.get(p.id)??[],membershipEligibility:eligibility?.get(p.id)})),truncated:people.length>1000||history.length>10000});
  }));

  /** One reviewed screenshot may contain many rows. Save the whole reviewed
   * batch transactionally; a duplicate member never causes partial insertion.
   */
  const batchJson=express.json({limit:'128kb'});
  app.post(base+'/sessions/:id/results/batch',guards.csrf,(req,res,next)=>{
    batchJson(req,res,(error?:unknown)=>{
      if(error){res.status((error as {status?:number}).status===413?413:400).json({error:'Invalid or oversized Mirror World batch'});return;}
      next();
    });
  },wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);
    const schema=z.object({
      rows:z.array(resultFields).min(1).max(200),
      reviewed:z.literal(true)
    }).strict();
    const body=schema.safeParse(req.body);
    if(!id.success||!body.success){invalid(res);return;}
    const memberIds=body.data.rows.map(row=>row.memberId);
    if(new Set(memberIds).size!==memberIds.length){
      res.status(409).json({error:'Repeated member in reviewed rows; resolve duplicates first'});return;
    }
    const ranks=body.data.rows.flatMap(row=>row.rank===null?[]:[row.rank]);
    if(new Set(ranks).size!==ranks.length){
      res.status(409).json({error:'Repeated leaderboard rank; review the screenshot before saving'});return;
    }
    const parsed=body.data.rows.map(row=>parseDamageDisplay(row.damageRaw));
    if(parsed.some(value=>!value)){
      res.status(422).json({error:'Invalid displayed damage in reviewed batch'});return;
    }
    const [session]=await db.select({id:mirrorWorldSessions.id})
      .from(mirrorWorldSessions).where(activeById(id.data)).limit(1);
    if(!session){notFound(res);return;}
    const verifiedPeople=await db.select({id:members.id}).from(members)
      .where(inArray(members.id,memberIds));
    if(verifiedPeople.length!==memberIds.length){
      res.status(422).json({error:'One or more reviewed member identities do not exist'});return;
    }
    try{
      const result=await db.transaction(async tx=>{
        // Serialize reviewed batch imports for this session. Unique member index
        // also protects against concurrent writes from the legacy manual path.
        const [locked]=await tx.select({id:mirrorWorldSessions.id,startsAt:mirrorWorldSessions.startsAt}).from(mirrorWorldSessions).where(activeById(id.data)).for('update');
        if(!locked)return 'missing' as const;
        const people=await tx.select({id:members.id,memberStatus:members.memberStatus,joinedOn:members.joinedOn}).from(members).where(inArray(members.id,memberIds)).orderBy(members.id).for('share');
        const eligibility=await membershipStates(tx,people,locked.startsAt);
        if(body.data.rows.some(row=>!allowedMembership(eligibility.get(row.memberId),row.membershipReviewed)))return 'membership' as const;
        const prior=await tx.select({memberId:mirrorWorldResults.memberId,rank:mirrorWorldResults.rank}).from(mirrorWorldResults).where(eq(mirrorWorldResults.sessionId,id.data));
        const priorMembers=new Set(prior.map(r=>r.memberId)),priorRanks=new Set(prior.flatMap(r=>r.rank===null?[]:[r.rank]));
        if(memberIds.some(m=>priorMembers.has(m))||ranks.some(r=>priorRanks.has(r)))return 'overlap' as const;
        const evidenceIds=[...new Set(body.data.rows.flatMap(r=>r.evidenceUploadId?[r.evidenceUploadId]:[]))];
        if(evidenceIds.length){
          const found=await tx.select({id:attendanceEvidence.id}).from(attendanceEvidence).where(inArray(attendanceEvidence.id,evidenceIds));
          if(found.length!==evidenceIds.length)return 'evidence' as const;
        }
        const contexts=await loadGearContexts(tx,locked.startsAt,memberIds);
        const inserted=await tx.insert(mirrorWorldResults).values(body.data.rows.map((row,i)=>({
          sessionId:id.data,memberId:row.memberId,rank:row.rank,damageRaw:row.damageRaw,
          damageEstimate:parsed[i]!.normalized,approximate:parsed[i]!.approximate,gearContext:contexts.get(row.memberId)??null,
          sourceReference:row.sourceReference,evidenceUploadId:row.evidenceUploadId,reviewedBy:actor(res).id
        }))).returning({id:mirrorWorldResults.id});
        const reviewed=body.data.rows.filter(row=>eligibility.get(row.memberId)==='review');
        if(reviewed.length)await tx.insert(memberChanges).values(reviewed.map(row=>({memberId:row.memberId,actorId:actor(res).id,action:'MEMBERSHIP_REVIEW',changes:{sessionId:id.data,sourceReference:row.sourceReference,encounterOn:manilaDate(locked.startsAt)}})));
        return inserted;
      });
      if(result==='missing'){notFound(res);return;}
      if(result==='membership'){res.status(422).json({error:membershipError});return;}
      if(result==='overlap'){res.status(409).json({error:'A selected member or rank is already saved; refresh this session and resolve overlaps'});return;}
      if(result==='evidence'){res.status(422).json({error:'Referenced screenshot evidence does not exist'});return;}
      res.status(201).json({created:result.length,ids:result.map(row=>row.id)});
    }catch(error){if(!handleConstraint(error,res))throw error;}
  }));

  app.post(base+'/sessions/:id/results',guards.csrf,wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id),body=resultFields.safeParse(req.body);
    if(!id.success||!body.success){invalid(res);return;}
    const parsed=parseDamageDisplay(body.data.damageRaw);
    if(!parsed){res.status(422).json({error:'Unrecognized damage display; review the screenshot value'});return;}
    const [member]=await db.select({id:members.id}).from(members)
      .where(eq(members.id,body.data.memberId)).limit(1);
    if(!member){notFound(res);return;}
    try{
      const result=await db.transaction(async tx=>{
      const [session]=await tx.select({startsAt:mirrorWorldSessions.startsAt}).from(mirrorWorldSessions).where(activeById(id.data)).for('update');
      if(!session)return null;
      const people=await tx.select({id:members.id,memberStatus:members.memberStatus,joinedOn:members.joinedOn}).from(members).where(eq(members.id,body.data.memberId)).for('share');
      const eligibility=(await membershipStates(tx,people,session.startsAt)).get(body.data.memberId);
      if(!allowedMembership(eligibility,body.data.membershipReviewed))return 'membership' as const;
      if(eligibility==='review')await tx.insert(memberChanges).values({memberId:body.data.memberId,actorId:actor(res).id,action:'MEMBERSHIP_REVIEW',changes:{sessionId:id.data,sourceReference:body.data.sourceReference,encounterOn:manilaDate(session.startsAt)}});
      const contexts=await loadGearContexts(tx,session.startsAt,[body.data.memberId]);
      const [created]=await tx.insert(mirrorWorldResults).values({
        sessionId:id.data,memberId:body.data.memberId,rank:body.data.rank,
        damageRaw:body.data.damageRaw,damageEstimate:parsed.normalized,
        approximate:parsed.approximate,gearContext:contexts.get(body.data.memberId)??null,sourceReference:body.data.sourceReference,
        evidenceUploadId:body.data.evidenceUploadId,reviewedBy:actor(res).id
      }).returning();
      return created;
      });
      if(!result){notFound(res);return;}
      if(result==='membership'){res.status(422).json({error:membershipError});return;}
      res.status(201).json({result});
    }catch(error){if(!handleConstraint(error,res))throw error;}
  }));

  app.patch(base+'/sessions/:id/results/:resultId',guards.csrf,wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id),resultId=uuid.safeParse(req.params.resultId);
    const body=editFields.safeParse(req.body);
    if(!id.success||!resultId.success||!body.success){invalid(res);return;}
    const parsed=parseDamageDisplay(body.data.damageRaw);
    if(!parsed){res.status(422).json({error:'Unrecognized damage display; review the screenshot value'});return;}
    try{
      const updated=await db.transaction(async tx=>{
        const [active]=await tx.select({id:mirrorWorldSessions.id}).from(mirrorWorldSessions).where(activeById(id.data)).for('update');
        if(!active)return null;
        const [before]=await tx.select().from(mirrorWorldResults).where(and(
          eq(mirrorWorldResults.id,resultId.data),eq(mirrorWorldResults.sessionId,id.data))).limit(1);
        if(!before)return null;
        if(before.version!==body.data.version)return 'conflict' as const;
        let gearContext=before.gearContext;
        if(before.memberId!==body.data.memberId){
          const [session]=await tx.select({startsAt:mirrorWorldSessions.startsAt}).from(mirrorWorldSessions).where(activeById(id.data)).limit(1);
          if(!session)return null;
          const people=await tx.select({id:members.id,memberStatus:members.memberStatus,joinedOn:members.joinedOn}).from(members).where(eq(members.id,body.data.memberId)).for('share');
          const eligibility=(await membershipStates(tx,people,session.startsAt)).get(body.data.memberId);
          if(!allowedMembership(eligibility,body.data.membershipReviewed))return 'membership' as const;
          // Record the explicit confirmation only after a successful correction, in the existing correction audit.
          const contexts=await loadGearContexts(tx,session.startsAt,[body.data.memberId]);
          gearContext=contexts.get(body.data.memberId)??null;
        }
        const [after]=await tx.update(mirrorWorldResults).set({
          gearContext,
          memberId:body.data.memberId,rank:body.data.rank,damageRaw:body.data.damageRaw,
          damageEstimate:parsed.normalized,approximate:parsed.approximate,
          sourceReference:body.data.sourceReference,evidenceUploadId:body.data.evidenceUploadId,
          reviewedBy:actor(res).id,reviewedAt:new Date(),
          version:sql`${mirrorWorldResults.version}+1`
        }).where(and(eq(mirrorWorldResults.id,resultId.data),
          eq(mirrorWorldResults.version,body.data.version))).returning();
        if(!after)return 'conflict' as const;
        await tx.insert(mirrorWorldResultHistory).values({
          resultId:before.id,before:{
            memberId:before.memberId,rank:before.rank,damageRaw:before.damageRaw,
            sourceReference:before.sourceReference,evidenceUploadId:before.evidenceUploadId,gearContext:before.gearContext
          },after:{
            memberId:after.memberId,rank:after.rank,damageRaw:after.damageRaw,
            sourceReference:after.sourceReference,evidenceUploadId:after.evidenceUploadId,gearContext:after.gearContext,...(body.data.membershipReviewed?{membershipReviewed:true}:{})
          },reason:body.data.reason,changedBy:actor(res).id
        });
        return after;
      });
      if(updated===null){notFound(res);return;}
      if(updated==='membership'){res.status(422).json({error:membershipError});return;}
      if(updated==='conflict'){conflict(res);return;}
      res.json({result:updated});
    }catch(error){if(!handleConstraint(error,res))throw error;}
  }));

  app.get(base+'/sessions/:id/results/:resultId/history',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id),resultId=uuid.safeParse(req.params.resultId);
    if(!id.success||!resultId.success){invalid(res);return;}
    if(!await sessionDetail(id.data)){notFound(res);return;}
    const [result]=await db.select({id:mirrorWorldResults.id}).from(mirrorWorldResults).where(and(
      eq(mirrorWorldResults.id,resultId.data),eq(mirrorWorldResults.sessionId,id.data))).limit(1);
    if(!result){notFound(res);return;}
    const changes=await db.select().from(mirrorWorldResultHistory)
      .where(eq(mirrorWorldResultHistory.resultId,resultId.data))
      .orderBy(desc(mirrorWorldResultHistory.changedAt)).limit(100);
    res.json({changes});
  }));
}
