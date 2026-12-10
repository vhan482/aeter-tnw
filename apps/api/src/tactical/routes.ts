import express,{type Express,type Request,type Response} from 'express';
import type pg from 'pg';
import {rateLimit} from 'express-rate-limit';
import {z} from 'zod';
import {actor,invalid,notFound,pgErrorCode,noStore,reviewerOnly,wrap,type Guards} from '../ops/common.js';
import {planInput,planIssues} from '../planner/validation.js';
import {strategyInput,partyIssues,type StrategyInput} from './validation.js';

const base='/api/management/tactical-strategies';
const uuid=z.string().uuid().transform(s=>s.toLowerCase()),version=z.number().int().positive().max(2147483647);
const page=z.object({offset:z.coerce.number().int().min(0).max(100000).default(0)}).strict();
const detail=z.object({version:z.coerce.number().int().positive().max(2147483647).optional()}).strict();
const updateInput=strategyInput.extend({version});
const metadata='r.strategy_id AS id,r.version,r.name,r.context,r.created_at AS "createdAt",r.actor_id AS "actorId"';
const sourceFields=', h.plan_id AS "formationId",h.version AS "formationVersion"';
const sourceJoin=' LEFT JOIN roster_plan_history h ON h.id=r.formation_revision_id ';
type Result={status:number;body:Record<string,unknown>};
export function registerTacticalRoutes(app:Express,pool:pg.Pool,guards:Guards){
 app.use(base,noStore,guards.authenticate,guards.ready);
 const parser=express.json({limit:'768kb'});
 const limiter=rateLimit({windowMs:15*60*1000,limit:60,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many strategy saves; try again later'}});
 const parse=(req:Request,res:Response,next:express.NextFunction)=>parser(req,res,error=>{if(error){res.status((error as {status?:number}).status===413?413:400).json({error:'Invalid or oversized strategy'});return;}next();});
 app.get(base,wrap(async(req,res)=>{
  const q=page.safeParse(req.query);if(!q.success){invalid(res);return;}
  const r=await pool.query(`SELECT * FROM (
   SELECT DISTINCT ON (r.strategy_id) ${metadata}${sourceFields} FROM tactical_strategy_revisions r ${sourceJoin}
   ORDER BY r.strategy_id,r.version DESC
  ) latest ORDER BY "createdAt" DESC,id LIMIT 26 OFFSET $1`,[q.data.offset]);
  res.json({items:r.rows.slice(0,25),hasMore:r.rows.length>25});
 }));
 app.get(base+'/:id/revisions',wrap(async(req,res)=>{
  const id=uuid.safeParse(req.params.id),q=page.safeParse(req.query);if(!id.success||!q.success){invalid(res);return;}
  const r=await pool.query(`SELECT ${metadata}${sourceFields} FROM tactical_strategy_revisions r ${sourceJoin}
   WHERE r.strategy_id=$1 ORDER BY r.version DESC LIMIT 26 OFFSET $2`,[id.data,q.data.offset]);
  res.json({items:r.rows.slice(0,25),hasMore:r.rows.length>25});
 }));
 app.get(base+'/:id',wrap(async(req,res)=>{
  const id=uuid.safeParse(req.params.id),q=detail.safeParse(req.query);if(!id.success||!q.success){invalid(res);return;}
  const r=await pool.query(`SELECT ${metadata}${sourceFields},r.boards,
   h.snapshot,h.created_at AS "sourceUpdatedAt",h.action AS "sourceAction",p.version AS "currentVersion",p.archived_at AS "archivedAt",
   (SELECT max(v.version) FROM tactical_strategy_revisions v WHERE v.strategy_id=r.strategy_id) AS "latestVersion"
   FROM tactical_strategy_revisions r ${sourceJoin} LEFT JOIN roster_plans p ON p.id=h.plan_id
   WHERE r.strategy_id=$1 AND ($2::int IS NULL OR r.version=$2) ORDER BY r.version DESC LIMIT 1`,[id.data,q.data.version??null]);
  const row=r.rows[0];if(!row){notFound(res);return;}
  let formation=null;
  if(row.formationId){
   const snapshot=planInput.safeParse(row.snapshot);
   if(!snapshot.success||!['CREATED','UPDATED'].includes(row.sourceAction)||planIssues(snapshot.data).length)throw Error('Invalid stored formation revision');
   formation={...snapshot.data,id:row.formationId,version:row.formationVersion,updatedAt:row.sourceUpdatedAt};
  }
  const {snapshot:_,sourceUpdatedAt:__,sourceAction:___,currentVersion,archivedAt,...strategy}=row;
  res.json({strategy,formation,sourceCurrent:!formation||(!archivedAt&&currentVersion===formation.version)});
 }));
 async function save(id:string|null,expected:number|null,input:StrategyInput,userId:string):Promise<Result>{
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   await c.query("SET LOCAL lock_timeout = '5s'");
   let next=1;
   if(id){
    // Serialize cooperating append-only writers; unique index also protects revisions.
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1::text, 1702))",[id]);
    const latest=(await c.query('SELECT version FROM tactical_strategy_revisions WHERE strategy_id=$1 ORDER BY version DESC LIMIT 1',[id])).rows[0];
    if(!latest){await c.query('ROLLBACK');return {status:404,body:{error:'Strategy not found'}};}
    if(latest.version!==expected||latest.version>=2147483647){await c.query('ROLLBACK');return {status:409,body:{error:'Strategy changed; reopen the latest revision before saving'}};}
    next=latest.version+1;
   }
   let sourceId:string|null=null;
   if(input.source){
    const p=(await c.query('SELECT version,archived_at FROM roster_plans WHERE id=$1 FOR SHARE',[input.source.id])).rows[0];
    if(!p||p.archived_at||p.version!==input.source.version){await c.query('ROLLBACK');return {status:409,body:{error:'Formation changed or was archived; explicitly reload an active version before saving'}};}
    const h=(await c.query("SELECT id,snapshot FROM roster_plan_history WHERE plan_id=$1 AND version=$2 AND action IN ('CREATED','UPDATED')",[input.source.id,input.source.version])).rows[0];
    const snapshot=planInput.safeParse(h?.snapshot);
    if(!h||!snapshot.success||planIssues(snapshot.data).length){await c.query('ROLLBACK');return {status:409,body:{error:'Formation revision is unavailable or invalid'}};}
    const problems=partyIssues(input.boards,snapshot.data.parties);
    if(problems.length){await c.query('ROLLBACK');return {status:422,body:{error:problems[0]}};}
    sourceId=h.id;
   }else if(partyIssues(input.boards,[]).length){await c.query('ROLLBACK');return {status:422,body:{error:'Party tokens require a saved formation'}};}
   const r=await c.query(`INSERT INTO tactical_strategy_revisions(strategy_id,version,name,context,formation_revision_id,boards,actor_id)
    VALUES(coalesce($1::uuid,gen_random_uuid()),$2,$3,$4,$5,$6::jsonb,$7)
    RETURNING strategy_id AS id,version,name,context,created_at AS "createdAt",actor_id AS "actorId"`,[id,next,input.name,input.context,sourceId,JSON.stringify(input.boards),userId]);
   await c.query('COMMIT');return {status:id?200:201,body:{strategy:{...r.rows[0],formationId:input.source?.id??null,formationVersion:input.source?.version??null}}};
  }catch(e){await c.query('ROLLBACK').catch(()=>undefined);if(pgErrorCode(e,'55P03')||pgErrorCode(e,'23505'))return {status:409,body:{error:'Strategy or formation is being changed; reopen and retry'}};throw e;}
  finally{c.release();}
 }
 app.post(base,guards.csrf,reviewerOnly,limiter,parse,wrap(async(req,res)=>{
  const b=strategyInput.safeParse(req.body);if(!b.success){invalid(res);return;}
  const r=await save(null,null,b.data,actor(res).id);res.status(r.status).json(r.body);
 }));
 app.put(base+'/:id',guards.csrf,reviewerOnly,limiter,parse,wrap(async(req,res)=>{
  const id=uuid.safeParse(req.params.id),b=updateInput.safeParse(req.body);if(!id.success||!b.success){invalid(res);return;}
  const {version:expected,...input}=b.data;const r=await save(id.data,expected,input,actor(res).id);res.status(r.status).json(r.body);
 }));
}
