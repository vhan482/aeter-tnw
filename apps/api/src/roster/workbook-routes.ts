import {supportedExportName,isCsvName} from '../ops/native-csv.js';
import type {Express,Request,Response,NextFunction} from 'express';
import type pg from 'pg';
import {createHash} from 'node:crypto';
import {statfs} from 'node:fs/promises';
import {basename} from 'node:path';
import {and,eq,desc,inArray} from 'drizzle-orm';
import {drizzle} from 'drizzle-orm/node-postgres';
import multer from 'multer';
import {rateLimit} from 'express-rate-limit';
import {z} from 'zod';
import {memberWorkbookImports as imports,memberSnapshotReviews as reviews,officerAccounts} from '../db/schema.js';
import {actor,invalid,notFound,noStore,wrap,handleConstraint,type Guards} from '../ops/common.js';
import {parseMemberWorkbook,applyResolution} from './workbook.js';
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
