import type {Express} from 'express';
import type pg from 'pg';
import {z} from 'zod';
import {invalid,notFound,wrap} from '../ops/common.js';

const base='/api/management/league/opponent-registry';
const pageSize=25;
const paging=z.object({offset:z.coerce.number().int().min(0).max(100000).default(0),search:z.string().trim().max(128).default('')}).strict();
const pageOnly=paging.omit({search:true});
const uuid=z.string().uuid();
const playerQuery=paging;
const historyQuery=pageOnly;
function page<T>(rows:T[]){return {items:rows.slice(0,pageSize),hasMore:rows.length>pageSize};}
const linkedSources=`
 FROM opponent_encounter_links l
 JOIN opponent_guilds g ON g.id=l.guild_id
 JOIN league_workbook_imports w ON w.id=l.workbook_id
 JOIN league_matches m ON m.id=w.match_id
 WHERE g.id=$1 AND l.observed_label=g.source_label AND m.opponent_guild=l.observed_label`;
// Deliberately restrict JSON expansion to linked sources and bounded native exports.
// Original normalized labels are compared exactly; no case-fold identity reconciliation.
const rowsCte=`
 WITH observed AS (
 SELECT w.id AS workbook_id,m.occurred_at,r->>'player' AS player,r->>'job' AS job,r->>'field' AS field
 FROM opponent_encounter_links l JOIN opponent_guilds g ON g.id=l.guild_id
 JOIN league_workbook_imports w ON w.id=l.workbook_id JOIN league_matches m ON m.id=w.match_id
 CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(w.rows)='array' THEN
   CASE WHEN jsonb_array_length(w.rows)<=2000 THEN w.rows ELSE '[]'::jsonb END ELSE '[]'::jsonb END) r
 WHERE g.id=$1 AND l.observed_label=g.source_label AND m.opponent_guild=l.observed_label
 AND r->>'guild'=l.observed_label AND r->>'field' IN ('MAIN','SUB')
 AND jsonb_typeof(r->'player')='string' AND length(r->>'player') BETWEEN 1 AND 128
 AND jsonb_typeof(r->'job')='string' AND length(r->>'job') BETWEEN 1 AND 128
 )`;
/** Parent League routes install authentication, readiness and no-store.
 * No mutation, raw workbook bytes, internal member joins or personal records.
 * A read-only transaction provides consistent coverage and bounded query runtime.
 */
async function read<T>(pool:pg.Pool,fn:(client:pg.PoolClient)=>Promise<T>):Promise<T>{
 const client=await pool.connect();
 try{
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await client.query("SET LOCAL statement_timeout = '8s'");
  const result=await fn(client);await client.query('COMMIT');return result;
 }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error;}
 finally{client.release();}
}
export function registerOpponentRegistryRoutes(app:Express,pool:pg.Pool){
 app.get(base,wrap(async(req,res)=>{
  const input=paging.safeParse(req.query);if(!input.success){invalid(res);return;}
  const {offset,search}=input.data;
  const result=await read(pool,async c=>{
   const guilds=await c.query(`
    SELECT g.id,g.source_label AS guild,g.server_name AS "serverName",
      count(m.id)::int AS encounters,min(m.occurred_at) AS "firstSeen",max(m.occurred_at) AS "lastSeen"
    FROM opponent_guilds g LEFT JOIN opponent_encounter_links l ON l.guild_id=g.id AND l.observed_label=g.source_label
    LEFT JOIN league_workbook_imports w ON w.id=l.workbook_id
    LEFT JOIN league_matches m ON m.id=w.match_id AND m.opponent_guild=l.observed_label
    WHERE strpos(lower(g.source_label),lower($1))>0
    GROUP BY g.id ORDER BY max(m.occurred_at) DESC NULLS LAST,g.source_label,g.id LIMIT $2 OFFSET $3`,[search,pageSize+1,offset]);
   const coverage=await c.query(`
    SELECT count(*)::int AS saved,count(l.workbook_id)::int AS linked,
      count(*) FILTER(WHERE l.workbook_id IS NULL)::int AS unlinked,
      count(*) FILTER(WHERE l.workbook_id IS NOT NULL AND (l.observed_label<>g.source_label OR l.observed_label<>m.opponent_guild))::int AS inconsistent
    FROM league_workbook_imports w JOIN league_matches m ON m.id=w.match_id
    LEFT JOIN opponent_encounter_links l ON l.workbook_id=w.id LEFT JOIN opponent_guilds g ON g.id=l.guild_id`);
   return {...page(guilds.rows),coverage:coverage.rows[0]};
  });
  res.json(result);
 }));
 app.get(base+'/unlinked',wrap(async(req,res)=>{
  const input=paging.safeParse(req.query);if(!input.success){invalid(res);return;}
  const {offset,search}=input.data;
  const result=await read(pool,c=>c.query(`
   SELECT w.id AS "workbookId",m.id AS "matchId",m.opponent_guild AS guild,m.occurred_at AS "occurredAt",m.stage,m.result
   FROM league_workbook_imports w JOIN league_matches m ON m.id=w.match_id
   LEFT JOIN opponent_encounter_links l ON l.workbook_id=w.id
   WHERE l.workbook_id IS NULL AND strpos(lower(m.opponent_guild),lower($1))>0
   ORDER BY m.occurred_at DESC,w.id DESC LIMIT $2 OFFSET $3`,[search,pageSize+1,offset]));
  res.json(page(result.rows));
 }));
 app.get(base+'/:id',wrap(async(req,res)=>{
  const id=uuid.safeParse(req.params.id);if(!id.success||Object.keys(req.query).length){invalid(res);return;}
  const result=await read(pool,async c=>{
   const guild=await c.query('SELECT id,source_label AS guild,server_name AS "serverName" FROM opponent_guilds WHERE id=$1',[id.data]);
   if(!guild.rows.length)return null;
   const summary=await c.query(`SELECT count(*)::int AS encounters,
    count(*) FILTER(WHERE m.result='WIN')::int AS wins,count(*) FILTER(WHERE m.result='LOSS')::int AS losses,
    count(*) FILTER(WHERE m.result='DRAW')::int AS draws,count(*) FILTER(WHERE m.result IS NULL OR m.result NOT IN ('WIN','LOSS','DRAW'))::int AS unknown,
    min(m.occurred_at) AS "firstSeen",max(m.occurred_at) AS "lastSeen" ${linkedSources}`,[id.data]);
   const names=await c.query(`${rowsCte}, counts AS (SELECT player,count(DISTINCT workbook_id) AS encounters FROM observed GROUP BY player)
    SELECT count(*)::int AS "observedPlayers",count(*) FILTER(WHERE encounters>1)::int AS "returningPlayers" FROM counts`,[id.data]);
   const latest=await c.query(`SELECT w.id,m.occurred_at AS "occurredAt" ${linkedSources} ORDER BY m.occurred_at DESC,w.id DESC LIMIT 1`,[id.data]);
   const composition=latest.rows.length?await c.query(`${rowsCte}
    SELECT job,count(*) FILTER(WHERE field='MAIN')::int AS main,count(*) FILTER(WHERE field='SUB')::int AS sub
    FROM observed WHERE workbook_id=$2 GROUP BY job ORDER BY count(*) DESC,job`,[id.data,latest.rows[0].id]):{rows:[]};
   return {...guild.rows[0],...summary.rows[0],...names.rows[0],latest:latest.rows[0]??null,latestComposition:composition.rows};
  });
  if(!result){notFound(res);return;}res.json(result);
 }));
 app.get(base+'/:id/encounters',wrap(async(req,res)=>{
  const id=uuid.safeParse(req.params.id),input=historyQuery.safeParse(req.query);
  if(!id.success||!input.success){invalid(res);return;}
  const result=await read(pool,async c=>{
   if(!(await c.query('SELECT 1 FROM opponent_guilds WHERE id=$1',[id.data])).rowCount)return null;
   const records=await c.query(`WITH selected AS (
    SELECT w.id AS "workbookId",m.id AS "matchId",m.occurred_at AS "occurredAt",m.stage,m.result,l.observed_label,w.rows
    ${linkedSources} ORDER BY m.occurred_at DESC,w.id DESC LIMIT $2 OFFSET $3)
    SELECT s."workbookId",s."matchId",s."occurredAt",s.stage,s.result,
     count(*) FILTER(WHERE r->>'field'='MAIN' AND r->>'guild'=s.observed_label)::int AS main,
     count(*) FILTER(WHERE r->>'field'='SUB' AND r->>'guild'=s.observed_label)::int AS sub,
     count(DISTINCT r->>'player') FILTER(WHERE r->>'guild'=s.observed_label AND r->>'field' IN ('MAIN','SUB'))::int AS players
    FROM selected s LEFT JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(s.rows)='array' THEN
      CASE WHEN jsonb_array_length(s.rows)<=2000 THEN s.rows ELSE '[]'::jsonb END ELSE '[]'::jsonb END) r ON true
    GROUP BY s."workbookId",s."matchId",s."occurredAt",s.stage,s.result ORDER BY s."occurredAt" DESC,s."workbookId" DESC`,[id.data,pageSize+1,input.data.offset]);
   return page(records.rows);
  });
  if(!result){notFound(res);return;}res.json(result);
 }));
 app.get(base+'/:id/players',wrap(async(req,res)=>{
  const id=uuid.safeParse(req.params.id),input=playerQuery.safeParse(req.query);
  if(!id.success||!input.success){invalid(res);return;}
  const result=await read(pool,async c=>{
   if(!(await c.query('SELECT 1 FROM opponent_guilds WHERE id=$1',[id.data])).rowCount)return null;
   const records=await c.query(`${rowsCte}, filtered AS (
    SELECT * FROM observed WHERE strpos(lower(player),lower($2))>0
    ), ranked AS (
    SELECT *,dense_rank() OVER(PARTITION BY player ORDER BY occurred_at DESC,workbook_id DESC) AS latest_rank FROM filtered
    )
    SELECT player AS name,count(DISTINCT workbook_id)::int AS encounters,
     min(occurred_at) AS "firstSeen",max(occurred_at) AS "lastSeen",
     count(DISTINCT workbook_id) FILTER(WHERE field='MAIN')::int AS main,
     count(DISTINCT workbook_id) FILTER(WHERE field='SUB')::int AS sub,
     array_agg(DISTINCT job ORDER BY job) FILTER(WHERE latest_rank=1) AS "lastClasses",
     array_agg(DISTINCT field ORDER BY field) FILTER(WHERE latest_rank=1) AS "lastFields"
    FROM ranked GROUP BY player ORDER BY count(DISTINCT workbook_id) DESC,max(occurred_at) DESC,player LIMIT $3 OFFSET $4`,[id.data,input.data.search,pageSize+1,input.data.offset]);
   return page(records.rows);
  });
  if(!result){notFound(res);return;}res.json(result);
 }));
}
