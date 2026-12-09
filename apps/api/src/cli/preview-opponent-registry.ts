import 'dotenv/config';
import pg from 'pg';
import {createHash} from 'node:crypto';
import {loadConfig} from '../config.js';
import {classifyOpponentSource,countCaseVariantGroups,type SourceSummary} from '../league/opponent-registry-preview.js';

const PAGE=50,MAX_SOURCES=5000;
type SourceRow=SourceSummary&{id:string;sha256:string};
export type LinkCandidate={workbookId:string;label:string};
/** Run against a consistent read-only snapshot. No file bytes, player rows or names in output.
 * A capped preview is explicitly incomplete and cannot authorize a backfill.
 */
export async function scanOpponentSources(client:pg.PoolClient){
  const links:LinkCandidate[]=[];
  const digest=createHash('sha256');
  const labels=new Set<string>();
  const review={'invalid-metadata':0,'invalid-rows':0,'guild-mismatch':0};
  let scanned=0,candidates=0,cursor:string|null=null,truncated=false;
  for(;;){
   const limit=Math.min(PAGE,MAX_SOURCES-scanned+1);
   const result:pg.QueryResult<SourceRow>=await client.query(
    `SELECT w.id, w.sha256, m.opponent_guild AS "opponentGuild", w.row_count AS "rowCount",
      CASE WHEN jsonb_typeof(w.rows)='array' THEN jsonb_array_length(w.rows) ELSE NULL END AS "actualCount",
      (SELECT jsonb_agg(DISTINCT jsonb_build_array(r->>'guild',r->>'field'))
       FROM jsonb_array_elements(CASE WHEN jsonb_typeof(w.rows)='array' AND w.row_count BETWEEN 4 AND 2000 THEN
         CASE WHEN jsonb_array_length(w.rows) BETWEEN 4 AND 2000 THEN w.rows ELSE '[]'::jsonb END
         ELSE '[]'::jsonb END) AS r) AS pairs
      FROM league_workbook_imports w JOIN league_matches m ON m.id=w.match_id
      WHERE ($1::uuid IS NULL OR w.id>$1::uuid) ORDER BY w.id LIMIT $2`,[cursor,limit]);
   if(!result.rows.length)break;
   for(const source of result.rows){
    if(scanned===MAX_SOURCES){truncated=true;break;}
    scanned++;cursor=source.id;
    const classified=classifyOpponentSource(source);
    digest.update(JSON.stringify([source.id,source.sha256,source.opponentGuild,source.rowCount,source.actualCount,classified])+'\n');
    if(classified.kind==='candidate'){candidates++;labels.add(classified.label);links.push({workbookId:source.id,label:classified.label});}
    else review[classified.reason]++;
   }
   if(truncated||result.rows.length<limit)break;
  }
  const report={scanned,candidates,distinctCandidateLabels:labels.size,caseVariantGroups:countCaseVariantGroups(labels),review,truncated,complete:!truncated,mode:'READ_ONLY' as const};
  return {report,links,digest:digest.digest('hex')};
}
export async function previewOpponentRegistry(pool:pg.Pool){
 const client=await pool.connect();
 try{
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await client.query("SET LOCAL statement_timeout = '15s'");
  const {report}=await scanOpponentSources(client);
  await client.query('COMMIT');
  return report;
 }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error;}
 finally{client.release();}
}
async function main(){
 const config=loadConfig(process.env);
 const pool=new pg.Pool({connectionString:config.DATABASE_URL,max:1});
 try{
  const report=await previewOpponentRegistry(pool);
  console.log(JSON.stringify(report,null,2));
  if(report.truncated||report.caseVariantGroups||Object.values(report.review).some(n=>n>0))process.exitCode=2;
 }finally{await pool.end();}
}
if(process.argv[1]&&/preview-opponent-registry\.(ts|js)$/.test(process.argv[1])){
 main().catch(error=>{console.error('Opponent registry preview failed:',error instanceof Error?error.name:'unknown');process.exitCode=1;});
}
