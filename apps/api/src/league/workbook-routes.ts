import type {Express,Request,Response,NextFunction} from 'express';
import type pg from 'pg';
import {createHash} from 'node:crypto';
import {basename} from 'node:path';
import {statfs} from 'node:fs/promises';
import multer from 'multer';
import {rateLimit} from 'express-rate-limit';
import {eq,desc,sql} from 'drizzle-orm';
import {drizzle} from 'drizzle-orm/node-postgres';
import {z} from 'zod';
import {leagueWorkbookImports as imports,leagueMatches,officerAccounts} from '../db/schema.js';
import {actor,invalid,notFound,wrap,handleConstraint,type Guards} from '../ops/common.js';
import {parseWorkbook,MAX_WORKBOOK_BYTES} from './workbook.js';

const base='/api/management/league';
const uuid=z.string().uuid();
const meta={id:imports.id,matchId:imports.matchId,originalName:imports.originalName,sha256:imports.sha256,bytes:imports.bytes,rowCount:imports.rowCount,createdAt:imports.createdAt,uploadedBy:imports.uploadedBy};
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export function registerWorkbookRoutes(app:Express,pool:pg.Pool,guards:Guards){
  // Parent League router already installs authenticate, ready and no-store.
  const db=drizzle(pool);
  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX_WORKBOOK_BYTES,files:1,fields:1,fieldSize:16,parts:3}}).single('workbook') as unknown as (req:Request,res:Response,cb:(err?:unknown)=>void)=>void;
  const multipart=(req:Request,res:Response,next:NextFunction)=>upload(req,res,err=>{
    if(!err){next();return;}
    res.status(err instanceof multer.MulterError&&err.code==='LIMIT_FILE_SIZE'?413:400).json({error:'Invalid XLSX upload or file exceeds 2 MB'});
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
  app.get(base+'/workbooks/:id',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);if(!id.success){invalid(res);return;}
    const [record]=await db.select({...meta,rows:imports.rows,opponentGuild:leagueMatches.opponentGuild,occurredAt:leagueMatches.occurredAt,stage:leagueMatches.stage,result:leagueMatches.result,uploader:officerAccounts.displayName})
      .from(imports).innerJoin(leagueMatches,eq(imports.matchId,leagueMatches.id))
      .leftJoin(officerAccounts,eq(imports.uploadedBy,officerAccounts.id)).where(eq(imports.id,id.data)).limit(1);
    if(!record){notFound(res);return;}
    res.json({workbook:record});
  }));
  app.get(base+'/workbooks/:id/file',wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id);if(!id.success){invalid(res);return;}
    const [record]=await db.select({workbook:imports.workbook}).from(imports).where(eq(imports.id,id.data)).limit(1);
    if(!record){notFound(res);return;}
    res.setHeader('Content-Type',mime);
    res.setHeader('Content-Disposition','attachment; filename="guild-league-'+id.data+'.xlsx"');
    res.send(record.workbook);
  }));
  app.post(base+'/matches/:id/workbook',guards.csrf,rate,multipart,wrap(async(req,res)=>{
    const id=uuid.safeParse(req.params.id),file=req.file;
    if(!id.success||!file||req.body?.reviewed!=='true'||!file.originalname.toLowerCase().endsWith('.xlsx')||!file.size){invalid(res);return;}
    const [match]=await db.select().from(leagueMatches).where(eq(leagueMatches.id,id.data)).limit(1);
    if(!match){notFound(res);return;}
    if(parsing){res.status(429).json({error:'Another workbook is being validated; retry shortly'});return;}
    parsing=true;
    try{
      const sha256=createHash('sha256').update(file.buffer).digest('hex');
      const exists=await db.select({id:imports.id}).from(imports).where(sql`${imports.sha256}=${sha256} OR ${imports.matchId}=${id.data}`).limit(1);
      if(exists.length){res.status(409).json({error:'Workbook already imported or this match already has a saved workbook'});return;}
      const disk=await statfs('/');
      if(Number(disk.bavail)*Number(disk.bsize)<512*1024*1024){res.status(507).json({error:'Insufficient server storage'});return;}
      let rows:Awaited<ReturnType<typeof parseWorkbook>>;
      try{rows=await parseWorkbook(file.buffer);}catch{res.status(422).json({error:'Invalid XLSX: verify Main/Sub sheets, exact headers, player identities and numeric values; archive must be within limits'});return;}
      const opponent=rows.find(r=>r.guild!=='Aeternum')?.guild;
      if(opponent!==match.opponentGuild.normalize('NFC')){res.status(422).json({error:'Workbook opponent does not match selected match'});return;}
      const originalName=basename(file.originalname.replaceAll('\\','/')).replace(/[\x00-\x1f\x7f]/g,'').slice(0,160)||'league.xlsx';
      try{
        const [record]=await db.insert(imports).values({matchId:id.data,originalName,sha256,bytes:file.size,workbook:file.buffer,rows,rowCount:rows.length,uploadedBy:actor(res).id}).returning(meta);
        res.status(201).json({workbook:record});
      }catch(error){if(!handleConstraint(error,res))throw error;}
    }finally{parsing=false;}
  }));
}
