import {supportedExportName,isCsvName} from '../ops/native-csv.js';
import type {Express,Request,Response,NextFunction} from 'express';
import type pg from 'pg';
import {createHash} from 'node:crypto';
import {statfs} from 'node:fs/promises';
import {basename} from 'node:path';
import {and,eq,desc,inArray,sql} from 'drizzle-orm';
import {drizzle} from 'drizzle-orm/node-postgres';
import multer from 'multer';
import {rateLimit} from 'express-rate-limit';
import {z} from 'zod';
import {memberWorkbookImports as imports,memberSnapshotReviews as reviews,officerAccounts,members,memberAliases,memberChanges} from '../db/schema.js';
import {actor,invalid,notFound,noStore,wrap,handleConstraint,type Guards} from '../ops/common.js';
import {parseMemberWorkbook,applyResolution} from './workbook.js';
import {registerDuplicateEnrollmentRoute} from './duplicate-enrollment.js';
import {planRegistrySync,missingRegistryProfiles} from './snapshot-sync.js';
import {formerMember,manilaDate,memberStatuses,membershipTransition} from './membership.js';
import {canReview} from '../auth/roles.js';
import {reviewerOnly} from '../ops/common.js';
import {MAX_WORKBOOK_BYTES} from '../league/workbook.js';
const base='/api/management/roster-snapshots';
const uuid=z.string().uuid();
const meta={id:imports.id,originalName:imports.originalName,sha256:imports.sha256,bytes:imports.bytes,rowCount:imports.rowCount,capturedAt:imports.capturedAt,notes:imports.notes,createdAt:imports.createdAt,uploadedBy:imports.uploadedBy};
export function registerMemberWorkbookRoutes(app:Express,pool:pg.Pool,guards:Guards){
  const db=drizzle(pool);
  app.use(base,noStore,guards.authenticate,guards.ready);
  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX_WORKBOOK_BYTES,files:1,fields:2,fieldSize:10000,parts:4}}).single('workbook') as unknown as (req:Request,res:Response,cb:(err?:unknown)=>void)=>void;
  const multipart=(req:Request,res:Response,next:NextFunction)=>upload(req,res,err=>{
    if(!err){next();return;}
    res.status(err instanceof multer.MulterError&&err.code==='LIMIT_FILE_SIZE'?413:400).json({error:'Invalid CSV/XLSX upload or file exceeds 2 MiB'});
  });
  const rate=rateLimit({windowMs:60*60*1000,limit:30,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many snapshot uploads; try later'}});
  let parsing=false;
  app.get(base,wrap(async(req,res)=>{
    const paging=z.object({offset:z.coerce.number().int().min(0).max(100000).default(0)}).safeParse(req.query);
    if(!paging.success){invalid(res);return;}
    const records=await db.select({...meta,uploader:officerAccounts.displayName}).from(imports).leftJoin(officerAccounts,eq(imports.uploadedBy,officerAccounts.id))
      .orderBy(desc(imports.createdAt),desc(imports.id)).limit(51).offset(paging.data.offset);
    res.json({snapshots:records.slice(0,50),hasMore:records.length>50});
  }));
  // Latest effective capture, not merely latest upload: backfills must not replace current roster.
  app.get(base+'/registry-sync',wrap(async(_req,res)=>{
    const [snapshot]=await db.select({...meta,rows:imports.rows,uploader:officerAccounts.displayName}).from(imports).leftJoin(officerAccounts,eq(imports.uploadedBy,officerAccounts.id)).orderBy(desc(sql`coalesce(${imports.capturedAt},${imports.createdAt})`),desc(imports.createdAt),desc(imports.id)).limit(1);
    if(!snapshot){res.json({snapshot:null,entries:[]});return;}
    const profiles=await db.select({id:members.id,characterName:members.characterName,memberStatus:members.memberStatus,combatRole:members.combatRole}).from(members);
    const aliases=await db.select({memberId:memberAliases.memberId,alias:memberAliases.alias}).from(memberAliases);
    const {rows,...metadata}=snapshot;
    const roles=new Map(profiles.map(p=>[p.id,p.combatRole]));
    res.json({snapshot:metadata,entries:planRegistrySync(rows,profiles,aliases).map(entry=>({...entry,combatRole:entry.state==='matched'&&!entry.reason&&entry.memberId?roles.get(entry.memberId)??null:null}))});
  }));
  app.post(base+'/registry-sync',guards.csrf,wrap(async(req,res)=>{
    const b=z.object({snapshotId:uuid,reviewed:z.literal(true),players:z.array(z.string().min(1).max(128)).min(1).max(1000)}).strict().safeParse(req.body);
    if(!b.success||new Set(b.data.players).size!==b.data.players.length){invalid(res);return;}
    try{
      const outcome=await db.transaction(async tx=>{
        // Serialize against normal profile writes and new uploads while checking the latest source.
        await tx.execute(sql`lock table member_workbook_imports in share mode`);
        await tx.execute(sql`lock table members in share row exclusive mode`);
        await tx.execute(sql`lock table member_aliases in share row exclusive mode`);
        const [snapshot]=await tx.select({id:imports.id,rows:imports.rows}).from(imports).orderBy(desc(sql`coalesce(${imports.capturedAt},${imports.createdAt})`),desc(imports.createdAt),desc(imports.id)).limit(1);
        if(!snapshot||snapshot.id!==b.data.snapshotId)return null;
        const profiles=await tx.select({id:members.id,characterName:members.characterName,memberStatus:members.memberStatus}).from(members);
        const aliases=await tx.select({memberId:memberAliases.memberId,alias:memberAliases.alias}).from(memberAliases);
        const plan=planRegistrySync(snapshot.rows,profiles,aliases),selected=new Set(b.data.players);
        const chosen=plan.filter(r=>selected.has(r.row.player));
        if(chosen.length!==selected.size||chosen.some(r=>r.state!=='new'))return null;
        const added=await tx.insert(members).values(chosen.map(({row})=>({characterName:row.player,jobClass:row.job,guildRole:row.position,memberStatus:'ACTIVE'}))).returning({id:members.id,characterName:members.characterName});
        const sourceRows=new Map(chosen.map(r=>[r.row.player,r.row]));
        await tx.insert(memberChanges).values(added.map(p=>({memberId:p.id,actorId:actor(res).id,action:'SNAPSHOT_IMPORT',changes:{snapshotId:snapshot.id,sourceRow:sourceRows.get(p.characterName)?.row,characterName:p.characterName}})));
        return {imported:added.length};
      });
      if(!outcome){res.status(409).json({error:'Latest snapshot or registry changed; refresh and review again'});return;}
      res.status(201).json(outcome);
    }catch(e){if(!handleConstraint(e,res))throw e;}
  }));
  // Current registry reconciliation is intentionally separate from historical comparison review.
  // Only an explicitly confirmed action against the latest effective snapshot can mutate membership.
  const effectiveOrder=sql`coalesce(${imports.capturedAt},${imports.createdAt})`;
  const profileFields={id:members.id,characterName:members.characterName,memberStatus:members.memberStatus,jobClass:members.jobClass,version:members.version,joinedOn:members.joinedOn};
  app.get(base+'/registry-reconcile',wrap(async(_req,res)=>{
    const [snapshot]=await db.select({...meta,rows:imports.rows}).from(imports).orderBy(desc(effectiveOrder),desc(imports.createdAt),desc(imports.id)).limit(1);
    const profiles=await db.select(profileFields).from(members).orderBy(members.characterName).limit(1001);
    const aliases=await db.select({memberId:memberAliases.memberId,alias:memberAliases.alias}).from(memberAliases).limit(10001);
    const complete=profiles.length<=1000&&aliases.length<=10000;
    const entries=snapshot&&complete?planRegistrySync(snapshot.rows,profiles,aliases):[];
    const enrolled=snapshot&&complete?await db.select({memberId:memberChanges.memberId}).from(memberChanges).where(and(eq(memberChanges.action,'SNAPSHOT_IMPORT'),sql`${memberChanges.changes}->>'snapshotId' = ${snapshot.id}`)):[];
    const newIds=new Set(enrolled.map(r=>r.memberId));
    res.json({snapshot:snapshot?{id:snapshot.id,originalName:snapshot.originalName,capturedAt:snapshot.capturedAt,createdAt:snapshot.createdAt}:null,
      canReview:canReview(actor(res).role),complete,
      unmatched:entries.filter(e=>e.state==='new').map(e=>e.row),
      review:entries.filter(e=>e.state==='review'||e.reason).map(e=>({player:e.row.player,reason:e.reason})),
      missing:snapshot&&complete?missingRegistryProfiles(snapshot.rows,profiles,aliases):[],
      archive:complete?profiles.filter(p=>formerMember(p.memberStatus)):[],
      newNames:entries.filter(e=>e.memberId&&newIds.has(e.memberId)&&!e.reason).map(e=>e.row.player)});
  }));
  const reconcileAction=z.discriminatedUnion('kind',[
    z.object({kind:z.literal('new'),player:z.string().min(1).max(128)}).strict(),
    z.object({kind:z.literal('rename'),player:z.string().min(1).max(128),memberId:uuid,version:z.number().int().min(1)}).strict(),
    z.object({kind:z.literal('left'),memberId:uuid,version:z.number().int().min(1),effectiveOn:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).strict()
  ]);
  app.post(base+'/registry-reconcile',guards.csrf,reviewerOnly,wrap(async(req,res)=>{
    const b=z.object({snapshotId:uuid,confirmed:z.literal(true),action:reconcileAction}).strict().safeParse(req.body);
    if(!b.success){invalid(res);return;}
    const {snapshotId,action}=b.data;
    if(action.kind==='left'){
      const d=new Date(action.effectiveOn+'T00:00:00Z');
      if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==action.effectiveOn||action.effectiveOn>manilaDate(new Date())){invalid(res);return;}
    }
    try{
      const outcome=await db.transaction(async tx=>{
        await tx.execute(sql`lock table member_workbook_imports in share mode`);
        await tx.execute(sql`lock table members in share row exclusive mode`);
        await tx.execute(sql`lock table member_aliases in share row exclusive mode`);
        const [snapshot]=await tx.select({id:imports.id,rows:imports.rows,capturedAt:imports.capturedAt,createdAt:imports.createdAt}).from(imports).orderBy(desc(effectiveOrder),desc(imports.createdAt),desc(imports.id)).limit(1);
        if(!snapshot||snapshot.id!==snapshotId)return {error:'A newer snapshot is available. Refresh and review again.'};
        const profiles=await tx.select(profileFields).from(members).limit(1001);
        const aliases=await tx.select({memberId:memberAliases.memberId,alias:memberAliases.alias}).from(memberAliases).limit(10001);
        if(profiles.length>1000||aliases.length>10000)return {error:'Registry exceeds safe review limits.'};
        const missing=missingRegistryProfiles(snapshot.rows,profiles,aliases);
        const previous=action.kind==='new'?undefined:missing.find(p=>p.id===action.memberId&&p.version===action.version);
        if(action.kind!=='new'&&(!previous||!memberStatuses.some(s=>s===previous.memberStatus)))return {error:'Member changed or is no longer missing. Refresh the review.'};
        const incoming=action.kind==='left'?undefined:planRegistrySync(snapshot.rows,profiles,aliases).find(e=>e.state==='new'&&e.row.player===action.player)?.row;
        if(action.kind!=='left'&&!incoming)return {error:'This name is no longer an unmatched new identity. Refresh the review.'};
        if(action.kind==='left'&&previous){
          const history=await tx.select({changes:memberChanges.changes}).from(memberChanges).where(and(eq(memberChanges.memberId,previous.id),eq(memberChanges.action,'MEMBERSHIP_CHANGED')));
          const dates=history.flatMap(r=>{const e=membershipTransition(r.changes);return e?[e.effectiveOn]:[];});
          if((previous.joinedOn&&action.effectiveOn<previous.joinedOn)||dates.some(d=>d>=action.effectiveOn))return {error:'Departure date must follow earlier membership changes and not precede the join date.'};
        }
        // Record a compatible decision for the immediate previous snapshot as well.
        // Never change the raw workbook or overwrite a different officer decision.
        const [baseline]=await tx.select({id:imports.id,rows:imports.rows}).from(imports).where(sql`${effectiveOrder} < ${(snapshot.capturedAt??snapshot.createdAt).toISOString()}::timestamptz`).orderBy(desc(effectiveOrder),desc(imports.createdAt),desc(imports.id)).limit(1);
        const resolution={kind:action.kind,previous:previous?.characterName??null,current:incoming?.player??null};
        let comparisonSaved=false;
        if(baseline){
          const [prior]=await tx.select({version:reviews.version,resolutions:reviews.resolutions}).from(reviews).where(and(eq(reviews.currentId,snapshot.id),eq(reviews.baselineId,baseline.id))).orderBy(desc(reviews.version)).limit(1);
          const old=prior?.resolutions??[];
          const overlaps=old.filter(r=>(resolution.previous!==null&&r.previous===resolution.previous)||(resolution.current!==null&&r.current===resolution.current));
          const identical=overlaps.length===1&&overlaps[0].kind===resolution.kind&&overlaps[0].previous===resolution.previous&&overlaps[0].current===resolution.current;
          if(overlaps.length&&!identical)return {error:'A different comparison decision already exists for this name. Review or undo that historical decision first.'};
          if(identical)comparisonSaved=true;
          else{
            let next:ReturnType<typeof applyResolution>|null=null;
            try{next=applyResolution(snapshot.rows,baseline.rows,old,resolution);}catch{/* Registry may have been missing from the preceding snapshot. */}
            if(next){await tx.insert(reviews).values({currentId:snapshot.id,baselineId:baseline.id,version:(prior?.version??0)+1,resolutions:next,reviewedBy:actor(res).id});comparisonSaved=true;}
          }
        }
        const officerId=actor(res).id;
        if(action.kind==='new'&&incoming){
          const [added]=await tx.insert(members).values({characterName:incoming.player,jobClass:incoming.job,guildRole:incoming.position,memberStatus:'ACTIVE'}).returning({id:members.id});
          await tx.insert(memberChanges).values({memberId:added.id,actorId:officerId,action:'SNAPSHOT_IMPORT',changes:{snapshotId,sourceRow:incoming.row,characterName:incoming.player}});
        }else if(action.kind==='rename'&&previous&&incoming){
          await tx.update(members).set({characterName:incoming.player,updatedAt:new Date(),version:sql`${members.version}+1`}).where(eq(members.id,previous.id));
          await tx.insert(memberAliases).values({memberId:previous.id,alias:previous.characterName}).onConflictDoNothing();
          await tx.insert(memberChanges).values({memberId:previous.id,actorId:officerId,action:'UPDATED',changes:{snapshotId,sourceRow:incoming.row,characterName:{from:previous.characterName,to:incoming.player}}});
        }else if(action.kind==='left'&&previous){
          await tx.update(members).set({memberStatus:'LEFT',updatedAt:new Date(),version:sql`${members.version}+1`}).where(eq(members.id,previous.id));
          await tx.insert(memberChanges).values({memberId:previous.id,actorId:officerId,action:'MEMBERSHIP_CHANGED',changes:{snapshotId,from:previous.memberStatus,to:'LEFT',effectiveOn:action.effectiveOn,reason:'Officer confirmed departure in Guild Dossier review'}});
        }
        return {applied:true,comparisonSaved};
      });
      if('error' in outcome){res.status(409).json({error:outcome.error});return;}
      res.json(outcome);
    }catch(e){if(!handleConstraint(e,res))throw e;}
  }));
  registerDuplicateEnrollmentRoute(app,pool,guards);
  app.get(base+'/:id',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);if(!id.success){invalid(res);return;}
    const [record]=await db.select({...meta,rows:imports.rows,uploader:officerAccounts.displayName}).from(imports).leftJoin(officerAccounts,eq(imports.uploadedBy,officerAccounts.id)).where(eq(imports.id,id.data)).limit(1);
    if(!record){notFound(res);return;}res.json({snapshot:record});
  }));
  const reviewPath=base+'/:id/comparisons/:baselineId';
  const pairSchema=z.object({id:uuid,baselineId:uuid}).refine(p=>p.id!==p.baselineId);
  async function loadPair(id:string,baselineId:string){
    const records=await db.select({id:imports.id,rows:imports.rows,capturedAt:imports.capturedAt,createdAt:imports.createdAt}).from(imports).where(inArray(imports.id,[id,baselineId]));
    return {current:records.find(r=>r.id===id),baseline:records.find(r=>r.id===baselineId)};
  }
  async function latestReview(id:string,baselineId:string){
    const [r]=await db.select({version:reviews.version,resolutions:reviews.resolutions,reviewedBy:reviews.reviewedBy,createdAt:reviews.createdAt}).from(reviews)
      .where(and(eq(reviews.currentId,id),eq(reviews.baselineId,baselineId))).orderBy(desc(reviews.version)).limit(1);
    return r??{version:0,resolutions:[],reviewedBy:null,createdAt:null};
  }
  app.get(reviewPath,wrap(async(req,res)=>{
    const p=pairSchema.safeParse(req.params);if(!p.success){invalid(res);return;}
    const {id,baselineId}=p.data;
    const pair=await loadPair(id,baselineId);
    if(!pair.current||!pair.baseline){notFound(res);return;}
    res.json({review:await latestReview(id,baselineId)});
  }));
  app.post(reviewPath,guards.csrf,wrap(async(req,res)=>{
    const p=pairSchema.safeParse(req.params),b=z.object({version:z.number().int().min(0).max(2147483646),kind:z.enum(['new','left','rename','clear']),previous:z.string().min(1).max(128).nullable(),current:z.string().min(1).max(128).nullable()}).strict().safeParse(req.body);
    if(!p.success||!b.success){invalid(res);return;}
    const {id,baselineId}=p.data,{version,...change}=b.data;
    const pair=await loadPair(id,baselineId);
    if(!pair.current||!pair.baseline){notFound(res);return;}
    if((pair.baseline.capturedAt??pair.baseline.createdAt)>=(pair.current.capturedAt??pair.current.createdAt)){res.status(422).json({error:'Choose an earlier baseline to review member changes'});return;}
    const prior=await latestReview(id,baselineId);
    if(prior.version!==version){res.status(409).json({error:'Another officer updated this comparison. Refresh decisions before editing.'});return;}
    let resolutions:ReturnType<typeof applyResolution>;
    try{resolutions=applyResolution(pair.current.rows,pair.baseline.rows,prior.resolutions,change);}
    catch{res.status(422).json({error:'Invalid membership decision. Use unmatched names and undo an existing rename before linking another.'});return;}
    try{
      const [review]=await db.insert(reviews).values({currentId:id,baselineId,version:version+1,resolutions,reviewedBy:actor(res).id}).returning({version:reviews.version,resolutions:reviews.resolutions,reviewedBy:reviews.reviewedBy,createdAt:reviews.createdAt});
      res.status(201).json({review});
    }catch(e){if(!handleConstraint(e,res))throw e;}
  }));
  app.get(base+'/:id/file',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);if(!id.success){invalid(res);return;}
    const [record]=await db.select({workbook:imports.workbook,originalName:imports.originalName}).from(imports).where(eq(imports.id,id.data)).limit(1);
    if(!record){notFound(res);return;}
    const csv=isCsvName(record.originalName);
    res.setHeader('Content-Type',csv?'text/csv; charset=utf-8':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename="member-snapshot-'+id.data+(csv?'.csv':'.xlsx')+'"');res.send(record.workbook);
  }));
  app.post(base,guards.csrf,rate,multipart,wrap(async(req,res)=>{
    const file=req.file;
    if(!file||req.body?.reviewed!=='true'||!supportedExportName(file.originalname)||!file.size){invalid(res);return;}
    let raw:unknown;try{raw=JSON.parse(req.body.context??'{}');}catch{invalid(res);return;}
    const context=z.object({capturedAt:z.string().datetime({offset:true}).nullable().default(null),notes:z.string().trim().max(2000).transform(s=>s||null).nullable().default(null)}).strict().safeParse(raw);
    if(!context.success){invalid(res);return;}
    if(parsing){res.status(429).json({error:'Another snapshot is being validated; retry shortly'});return;}
    parsing=true;
    try{
      const sha256=createHash('sha256').update(file.buffer).digest('hex');
      if((await db.select({id:imports.id}).from(imports).where(eq(imports.sha256,sha256)).limit(1)).length){res.status(409).json({error:'This exact workbook has already been saved'});return;}
      const disk=await statfs('/');if(Number(disk.bavail)*Number(disk.bsize)<512*1024*1024){res.status(507).json({error:'Insufficient server storage'});return;}
      let rows:Awaited<ReturnType<typeof parseMemberWorkbook>>;
      try{rows=await parseMemberWorkbook(file.buffer,file.originalname);}catch{res.status(422).json({error:'Invalid member CSV/XLSX: verify exact headers, unique players/Ids, numeric values and file limits'});return;}
      const originalName=basename(file.originalname.replaceAll('\\','/')).replace(/[\x00-\x1f\x7f]/g,'').replace(/\.(csv|xlsx)$/i,'').slice(0,155)+(isCsvName(file.originalname)?'.csv':'.xlsx');
      try{
        const [record]=await db.insert(imports).values({originalName,sha256,bytes:file.size,workbook:file.buffer,rows,rowCount:rows.length,capturedAt:context.data.capturedAt?new Date(context.data.capturedAt):null,notes:context.data.notes,uploadedBy:actor(res).id}).returning(meta);
        res.status(201).json({snapshot:record});
      }catch(e){if(!handleConstraint(e,res))throw e;}
    }finally{parsing=false;}
  }));
}
