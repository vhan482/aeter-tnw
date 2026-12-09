import {supportedExportName,isCsvName} from '../ops/native-csv.js';
import type {Express,Request,Response,NextFunction} from 'express';
import type pg from 'pg';
import {createHash} from 'node:crypto';
import {basename} from 'node:path';
import {statfs} from 'node:fs/promises';
import multer from 'multer';
import {rateLimit} from 'express-rate-limit';
import {and,eq,desc,or,inArray,sql} from 'drizzle-orm';
import {drizzle} from 'drizzle-orm/node-postgres';
import {z} from 'zod';
import {leagueWorkbookImports as imports,leagueMatches,officerAccounts,leagueWhaleTags,members} from '../db/schema.js';
import {actor,invalid,notFound,wrap,handleConstraint,type Guards} from '../ops/common.js';
import {parseWorkbook,resolveAnomalies,MAX_ANOMALIES,MAX_WORKBOOK_BYTES} from './workbook.js';

import {opponentDossier} from './opponent-dossier.js';
import {classifyReviewedWorkbook,linkOpponentWorkbook,lockOpponentRegistry} from './opponent-registry-write.js';
import {memberMatchEntries} from './member-performance.js';
const base='/api/management/league';
const uuid=z.string().uuid();
const meta={notes:imports.notes,id:imports.id,matchId:imports.matchId,originalName:imports.originalName,sha256:imports.sha256,bytes:imports.bytes,rowCount:imports.rowCount,createdAt:imports.createdAt,uploadedBy:imports.uploadedBy};
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export function registerWorkbookRoutes(app:Express,pool:pg.Pool,guards:Guards){
  // Parent League router already installs authenticate, ready and no-store.
  const db=drizzle(pool);
  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX_WORKBOOK_BYTES,files:1,fields:2,fieldSize:32000,parts:4}}).single('workbook') as unknown as (req:Request,res:Response,cb:(err?:unknown)=>void)=>void;
  const multipart=(req:Request,res:Response,next:NextFunction)=>upload(req,res,err=>{
    if(!err){next();return;}
    res.status(err instanceof multer.MulterError&&err.code==='LIMIT_FILE_SIZE'?413:400).json({error:'Invalid CSV/XLSX upload or file exceeds 2 MB'});
  });
  const rate=rateLimit({windowMs:60*60*1000,limit:30,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many workbook uploads; try later'}});
  let parsing=false;
  app.get(base+'/workbooks',wrap(async(req,res)=>{
    const paging=z.object({offset:z.coerce.number().int().min(0).max(100000).default(0)}).safeParse(req.query);
    if(!paging.success){invalid(res);return;}
    const records=await db.select({...meta,opponentGuild:leagueMatches.opponentGuild,occurredAt:leagueMatches.occurredAt,stage:leagueMatches.stage,result:leagueMatches.result,uploader:officerAccounts.displayName})
      .from(imports).innerJoin(leagueMatches,eq(imports.matchId,leagueMatches.id))
      .leftJoin(officerAccounts,eq(imports.uploadedBy,officerAccounts.id))
      .orderBy(desc(leagueMatches.occurredAt),desc(imports.id)).limit(51).offset(paging.data.offset);
    res.json({workbooks:records.slice(0,50),hasMore:records.length>50});
  }));
  // Bounded historical scouting; no source file bytes or internal member records.
  app.get(base+'/opponents',wrap(async(req,res)=>{
    const query=z.object({offset:z.coerce.number().int().min(0).max(100000).default(0)}).strict().safeParse(req.query);
    if(!query.success){invalid(res);return;}
    const records=await db.select({guild:leagueMatches.opponentGuild,count:sql<number>`count(*)::int`,lastSeen:sql<string>`max(${leagueMatches.occurredAt})::text`})
      .from(imports).innerJoin(leagueMatches,eq(imports.matchId,leagueMatches.id))
      .where(sql`${leagueMatches.opponentGuild} <> 'Aeternum'`)
      .groupBy(leagueMatches.opponentGuild).orderBy(desc(sql`max(${leagueMatches.occurredAt})`),leagueMatches.opponentGuild).limit(51).offset(query.data.offset);
    res.json({opponents:records.slice(0,50),hasMore:records.length>50});
  }));
  app.get(base+'/opponent-dossier',wrap(async(req,res)=>{
    const query=z.object({guild:z.string().min(1).max(128),limit:z.coerce.number().int().min(1).max(20).default(20)}).strict().safeParse(req.query);
    if(!query.success||query.data.guild==='Aeternum'){invalid(res);return;}
    const {guild,limit}=query.data;
    const records=await db.select({id:imports.id,matchId:imports.matchId,occurredAt:leagueMatches.occurredAt,stage:leagueMatches.stage,result:leagueMatches.result,rows:imports.rows})
      .from(imports).innerJoin(leagueMatches,eq(imports.matchId,leagueMatches.id))
      .where(eq(leagueMatches.opponentGuild,guild)).orderBy(desc(leagueMatches.occurredAt),desc(imports.id)).limit(limit+1);
    if(!records.length){notFound(res);return;}
    const selected=records.slice(0,limit);
    // Legacy metadata may differ in Unicode normalization. Require exact workbook guild
    // after NFC normalization; never classify unrelated source rows as opponents.
    res.json({guild,truncated:records.length>limit,...opponentDossier(selected,guild.normalize('NFC'))});
  }));
  // Read-only profile history. Match exact current canonical name and own guild only.
  // Limit matching workbooks, not unrelated uploads; never transfer raw files.
  // Registry tag writes derive identity from the saved canonical member, never a client name.
  app.get(base+'/registry-whales',wrap(async(_req,res)=>{
    const tags=await db.select({guild:leagueWhaleTags.guild,player:leagueWhaleTags.player}).from(leagueWhaleTags)
      .where(and(eq(leagueWhaleTags.guild,'Aeternum'),eq(leagueWhaleTags.marked,true)));
    res.json({tags});
  }));
  app.patch(base+'/registry-whales/:memberId',guards.csrf,wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.memberId),body=z.object({marked:z.boolean()}).strict().safeParse(req.body);
    if(!id.success||!body.success){invalid(res);return;}
    const result=await db.transaction(async tx=>{
      const [member]=await tx.select({name:members.characterName}).from(members).where(eq(members.id,id.data)).for('update').limit(1);
      if(!member)return null;
      const player=member.name.trim().normalize('NFC'),guild='Aeternum';
      const change={marked:body.data.marked,updatedBy:actor(res).id,updatedAt:new Date()};
      await tx.insert(leagueWhaleTags).values({guild,player,...change})
        .onConflictDoUpdate({target:[leagueWhaleTags.guild,leagueWhaleTags.player],set:change});
      return {guild,player,marked:change.marked};
    });
    if(!result){notFound(res);return;}
    res.json(result);
  }));
  app.get(base+'/member-performance/:memberId',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.memberId),query=z.object({limit:z.coerce.number().int().min(1).max(200).default(200)}).strict().safeParse(req.query);if(!id.success||!query.success){invalid(res);return;}
    const limit=query.data.limit;
    const [member]=await db.select({name:members.characterName}).from(members).where(eq(members.id,id.data)).limit(1);
    if(!member){notFound(res);return;}
    const name=member.name.trim().normalize('NFC');
    const records=await db.select({id:imports.id,matchId:imports.matchId,rows:imports.rows,occurredAt:leagueMatches.occurredAt,opponentGuild:leagueMatches.opponentGuild,result:leagueMatches.result})
      .from(imports).innerJoin(leagueMatches,eq(imports.matchId,leagueMatches.id))
      .where(sql`${imports.rows} @> ${JSON.stringify([{guild:'Aeternum',player:name}])}::jsonb`)
      .orderBy(desc(leagueMatches.occurredAt),desc(imports.id)).limit(limit+1);
    const selected=records.slice(0,limit);
    const guilds=[...new Set(selected.flatMap(r=>r.rows.map(p=>p.guild)))];
    const tags=guilds.length?await db.select({guild:leagueWhaleTags.guild,player:leagueWhaleTags.player}).from(leagueWhaleTags).where(and(eq(leagueWhaleTags.marked,true),inArray(leagueWhaleTags.guild,guilds))):[];
    const whales=new Set(tags.map(t=>JSON.stringify([t.guild,t.player])));
    res.json({name,truncated:records.length>limit,matchCount:selected.length,entries:selected.flatMap(({rows,...match})=>memberMatchEntries(rows,name,whales).map(entry=>({...match,...entry})))});
  }));
  app.get(base+'/workbooks/:id',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);if(!id.success){invalid(res);return;}
    const [record]=await db.select({...meta,rows:imports.rows,opponentGuild:leagueMatches.opponentGuild,occurredAt:leagueMatches.occurredAt,stage:leagueMatches.stage,result:leagueMatches.result,uploader:officerAccounts.displayName})
      .from(imports).innerJoin(leagueMatches,eq(imports.matchId,leagueMatches.id))
      .leftJoin(officerAccounts,eq(imports.uploadedBy,officerAccounts.id)).where(eq(imports.id,id.data)).limit(1);
    if(!record){notFound(res);return;}
    res.json({workbook:record});
  }));
  // Tags are deliberately separate from source rows. Use exact normalized workbook identities.
  app.get(base+'/workbooks/:id/whales',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);if(!id.success){invalid(res);return;}
    const [record]=await db.select({rows:imports.rows}).from(imports).where(eq(imports.id,id.data)).limit(1);
    if(!record){notFound(res);return;}
    const guilds=[...new Set(record.rows.map(r=>r.guild))],players=[...new Set(record.rows.map(r=>r.player))];
    const identities=new Set(record.rows.map(r=>JSON.stringify([r.guild,r.player])));
    const tags=await db.select({guild:leagueWhaleTags.guild,player:leagueWhaleTags.player}).from(leagueWhaleTags)
      .where(and(eq(leagueWhaleTags.marked,true),inArray(leagueWhaleTags.guild,guilds),inArray(leagueWhaleTags.player,players)));
    res.json({tags:tags.filter(t=>identities.has(JSON.stringify([t.guild,t.player])))});
  }));
  app.patch(base+'/workbooks/:id/whales',guards.csrf,wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);
    const body=z.object({field:z.enum(['MAIN','SUB']),row:z.number().int().min(2).max(2001),marked:z.boolean()}).strict().safeParse(req.body);
    if(!id.success||!body.success){invalid(res);return;}
    const [record]=await db.select({rows:imports.rows}).from(imports).where(eq(imports.id,id.data)).limit(1);
    if(!record){notFound(res);return;}
    const player=record.rows.find(r=>r.field===body.data.field&&r.row===body.data.row);
    if(!player){notFound(res);return;}
    const change={marked:body.data.marked,updatedBy:actor(res).id,updatedAt:new Date()};
    await db.insert(leagueWhaleTags).values({guild:player.guild,player:player.player,...change})
      .onConflictDoUpdate({target:[leagueWhaleTags.guild,leagueWhaleTags.player],set:change});
    res.json({guild:player.guild,player:player.player,marked:body.data.marked});
  }));
  app.get(base+'/workbooks/:id/file',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);if(!id.success){invalid(res);return;}
    const [record]=await db.select({workbook:imports.workbook,originalName:imports.originalName}).from(imports).where(eq(imports.id,id.data)).limit(1);
    if(!record){notFound(res);return;}
    const csv=isCsvName(record.originalName);
    res.setHeader('Content-Type',csv?'text/csv; charset=utf-8':mime);
    res.setHeader('Content-Disposition','attachment; filename="guild-league-'+id.data+(csv?'.csv':'.xlsx')+'"');
    res.send(record.workbook);
  }));
  const notesInput=z.string().trim().max(2000).transform(s=>s||null).nullable().default(null);
  const decisions=z.record(z.enum(['exclude','recover'])).refine(v=>Object.keys(v).length<=MAX_ANOMALIES).default({});
  const contextInput=z.discriminatedUnion('mode',[
    z.object({mode:z.literal('existing'),matchId:uuid,notes:notesInput,decisions}).strict(),
    z.object({mode:z.literal('new'),opponentGuild:z.string().trim().min(1).max(128),
      occurredAt:z.string().datetime({offset:true}),stage:z.enum(['PRELIMINARY','SEMIFINAL','FINAL','OTHER']).nullable(),
      result:z.enum(['WIN','LOSS','DRAW']).nullable(),notes:notesInput,decisions}).strict()
  ]);
  async function saveWorkbook(req:Request,res:Response,existingId?:string){
    const file=req.file;
    if(!file||req.body?.reviewed!=='true'||!supportedExportName(file.originalname)||!file.size){invalid(res);return;}
    let raw:unknown;
    try{raw=existingId?{mode:'existing',matchId:existingId,notes:req.body.notes??null}:JSON.parse(req.body.context??'');}
    catch{invalid(res);return;}
    const parsed=contextInput.safeParse(raw);
    if(!parsed.success){invalid(res);return;}
    const context=parsed.data;
    if(parsing){res.status(429).json({error:'Another workbook is being validated; retry shortly'});return;}
    parsing=true;
    try{
      const sha256=createHash('sha256').update(file.buffer).digest('hex');
      const exists=await db.select({id:imports.id}).from(imports).where(context.mode==='existing'
        ?or(eq(imports.sha256,sha256),eq(imports.matchId,context.matchId)):eq(imports.sha256,sha256)).limit(1);
      if(exists.length){res.status(409).json({error:'Workbook already imported or this match already has a saved workbook'});return;}
      const disk=await statfs('/');
      if(Number(disk.bavail)*Number(disk.bsize)<512*1024*1024){res.status(507).json({error:'Insufficient server storage'});return;}
      let rows:Awaited<ReturnType<typeof parseWorkbook>>;
      try{rows=await parseWorkbook(file.buffer,file.originalname);}catch{res.status(422).json({error:'Invalid League export: verify Main/Sub sheets or CSV Battlefield column, exact headers, identities, numeric values and file limits'});return;}
      try{rows=resolveAnomalies(rows,context.decisions);}
      catch{res.status(422).json({error:'Review every unusual value before saving. Only the suggested correction or exclusion is allowed.'});return;}
      const opponent=rows.find(r=>r.guild!=='Aeternum')?.guild;
      const [existing]=context.mode==='existing'?await db.select().from(leagueMatches).where(eq(leagueMatches.id,context.matchId)).limit(1):[];
      if(context.mode==='existing'&&!existing){notFound(res);return;}
      const expected=context.mode==='new'?context.opponentGuild:existing?.opponentGuild;
      if(opponent!==expected?.normalize('NFC')){res.status(422).json({error:'Workbook opponent does not match confirmed guild'});return;}
      const originalName=basename(file.originalname.replaceAll('\\\\','/')).replace(/[\x00-\x1f\x7f]/g,'').replace(/\.(csv|xlsx)$/i,'').slice(0,155)+(isCsvName(file.originalname)?'.csv':'.xlsx');
      try{
        const result=await db.transaction(async tx=>{
          await lockOpponentRegistry(tx);
          const match=existing??(context.mode==='new'?(await tx.insert(leagueMatches).values({
            opponentGuild:context.opponentGuild.normalize('NFC'),occurredAt:new Date(context.occurredAt),
            stage:context.stage,result:context.result,createdBy:actor(res).id
          }).returning())[0]:null);
          if(!match)throw new Error('Missing confirmed match');
          const [record]=await tx.insert(imports).values({matchId:match.id,originalName,sha256,bytes:file.size,
            workbook:file.buffer,rows,rowCount:rows.length,notes:context.notes,uploadedBy:actor(res).id}).returning(meta);
          const candidate=classifyReviewedWorkbook(match.opponentGuild,rows);
          const status=candidate.kind==='candidate'?await linkOpponentWorkbook(tx,record.id,candidate.label):'REVIEW_REQUIRED';
          return {workbook:record,match,opponentIntelligence:{status}};
        });
        res.status(201).json(result);
      }catch(error){if(!handleConstraint(error,res))throw error;}
    }finally{parsing=false;}
  }
  app.post(base+'/workbooks',guards.csrf,rate,multipart,wrap((req,res)=>saveWorkbook(req,res)));
  app.post(base+'/matches/:id/workbook',guards.csrf,rate,multipart,wrap((req,res)=>saveWorkbook(req,res,req.params.id)));
}
