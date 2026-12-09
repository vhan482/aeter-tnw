import 'dotenv/config';
import pg from 'pg';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadConfig} from '../config.js';
import {scanOpponentSources} from './preview-opponent-registry.js';
import {linkOpponentWorkbook,lockOpponentRegistry} from '../league/opponent-registry-write.js';

export async function backfillOpponentRegistry(pool:pg.Pool,approvedDigest?:string){
 if(approvedDigest!==undefined&&!/^[a-f0-9]{64}$/.test(approvedDigest))throw new Error('Invalid approval digest');
 const client=await pool.connect();
 try{
  await client.query(approvedDigest?'BEGIN':'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await client.query("SET LOCAL statement_timeout = '15s'");
  await client.query("SET LOCAL lock_timeout = '5s'");
  const tx=drizzle(client);
  if(approvedDigest)await lockOpponentRegistry(tx);
  const {report,links,digest}=await scanOpponentSources(client);
  const eligible=report.complete&&report.caseVariantGroups===0&&Object.values(report.review).every(n=>n===0);
  let linked=0,alreadyLinked=0;
  if(approvedDigest){
   if(!eligible)throw new Error('Reconciliation requires review');
   if(approvedDigest!==digest)throw new Error('Source snapshot changed; repeat preview');
   for(const source of links){
    const outcome=await linkOpponentWorkbook(tx,source.workbookId,source.label);
    if(outcome==='REVIEW_REQUIRED')throw new Error('Registry identity conflict; review required');
    if(outcome==='LINKED')linked++;else alreadyLinked++;
   }
  }
  await client.query('COMMIT');
  return {...report,digest,eligible,linked,alreadyLinked,mode:approvedDigest?'APPLIED' as const:'READ_ONLY' as const};
 }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error;}
 finally{client.release();}
}
async function main(){
 const args=process.argv.slice(2);
 if(args.length>1||(args.length===1&&!/^--apply=[a-f0-9]{64}$/.test(args[0])))throw new Error('Expected no arguments for preview or --apply=<reviewed digest>');
 const config=loadConfig(process.env);
 const pool=new pg.Pool({connectionString:config.DATABASE_URL,max:1});
 try{
  const report=await backfillOpponentRegistry(pool,args[0]?.slice('--apply='.length));
  console.log(JSON.stringify(report,null,2));
  if(!report.eligible)process.exitCode=2;
 }finally{await pool.end();}
}
if(process.argv[1]&&/backfill-opponent-registry\.(ts|js)$/.test(process.argv[1])){
 main().catch(error=>{console.error('Opponent registry backfill failed; no transaction committed:',error instanceof Error?error.name:'unknown');process.exitCode=1;});
}
