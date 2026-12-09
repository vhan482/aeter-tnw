import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID,createHash} from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import {drizzle} from 'drizzle-orm/node-postgres';
import {eq,inArray} from 'drizzle-orm';
import {createApp} from './app.js';
import {loadConfig} from './config.js';
import {hashPassword} from './auth/password.js';
import {leagueMatches,leagueWorkbookImports,opponentGuilds,opponentEncounterLinks,officerAccounts,officerSessions,officerAudit} from './db/schema.js';
import {backfillOpponentRegistry} from './cli/backfill-opponent-registry.js';
import {exportHeaders,type ExportRow} from './league/workbook.js';
const url=process.env.AUTH_TEST_DATABASE_URL;
test('registry: reviewed backfill, repeat-safe linkage, conflict and authenticated save', {skip:!url},async()=>{
 const pool=new pg.Pool({connectionString:url!,max:3}),db=drizzle(pool);
 const label='Fixture '+randomUUID(),variant=label.toUpperCase();
 const matchIds:string[]=[],workbookIds:string[]=[];
 const userId=randomUUID(),username='registry-fixture',password='fixture-only-opponent-password-2026';
 const rows=(guild:string):ExportRow[]=>(['MAIN','SUB'] as const).flatMap(field=>['Aeternum',guild].map((g,i)=>({guild:g,field,player:'Fixture '+i,job:'Fixture',row:i+2,metrics:{}})));
 async function seed(guild:string){
  const id=randomUUID(),workbookId=randomUUID();matchIds.push(id);workbookIds.push(workbookId);
  await db.insert(leagueMatches).values({id,opponentGuild:guild,occurredAt:new Date('2026-12-09T00:00:00Z')});
  await db.insert(leagueWorkbookImports).values({id:workbookId,matchId:id,originalName:'fixture.csv',sha256:createHash('sha256').update(workbookId).digest('hex'),bytes:1,workbook:Buffer.from('x'),rowCount:4,rows:rows(guild)});
  return workbookId;
 }
 async function links(){return db.select().from(opponentEncounterLinks).where(inArray(opponentEncounterLinks.workbookId,workbookIds));}
 try{
  await seed(label);
  const plan=await backfillOpponentRegistry(pool);
  assert.equal(plan.eligible,true);assert.equal(plan.mode,'READ_ONLY');assert.equal((await links()).length,0);
  await seed(label);
  await assert.rejects(backfillOpponentRegistry(pool,plan.digest),/snapshot changed/);
  assert.equal((await links()).length,0);
  const latest=await backfillOpponentRegistry(pool);
  const applied=await backfillOpponentRegistry(pool,latest.digest);
  assert.equal(applied.mode,'APPLIED');assert.equal((await links()).length,2);
  assert.equal(new Set((await links()).map(l=>l.guildId)).size,1);
  const repeat=await backfillOpponentRegistry(pool,latest.digest);
  assert.equal(repeat.linked,0);assert.equal((await links()).length,2);
  const config=loadConfig({DATABASE_URL:url!,NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:5173'});
  const app=createApp(pool,config),officer=request.agent(app),base='/api/management/league/workbooks';
  await db.insert(officerAccounts).values({id:userId,username,displayName:username,passwordHash:await hashPassword(password),role:'OFFICER',mustChangePassword:false});
  await officer.post('/api/auth/login').set('Origin',config.APP_ORIGIN).send({username,password}).expect(200);
  const csv=(guild:string,suffix:string)=>Buffer.from([['Battlefield',...exportHeaders].join(','),...rows(guild).map(r=>[r.field,r.guild,r.player+suffix,r.job,...Array(12).fill('0')].join(','))].join('\n'));
  async function save(guild:string,suffix:string){
   const response=await officer.post(base).set('Origin',config.APP_ORIGIN).field('reviewed','true').field('context',JSON.stringify({mode:'new',opponentGuild:guild,occurredAt:'2026-12-09T01:00:00Z',stage:null,result:null,notes:null})).attach('workbook',csv(guild,suffix),'fixture.csv').expect(201);
   matchIds.push(response.body.match.id);workbookIds.push(response.body.workbook.id);
   return response.body.opponentIntelligence.status;
  }
  await request(app).post(base).expect(401);
  assert.equal(await save(label,'A'),'LINKED');
  assert.equal((await links()).length,3);
  assert.equal(await save(variant,'B'),'REVIEW_REQUIRED');
  assert.equal((await links()).length,3);
  assert.equal((await db.select().from(leagueWorkbookImports).where(eq(leagueWorkbookImports.id,workbookIds.at(-1)!))).length,1);
  const conflict=await backfillOpponentRegistry(pool);
  assert.equal(conflict.eligible,false);assert.ok(conflict.caseVariantGroups>=1);
  await assert.rejects(backfillOpponentRegistry(pool,conflict.digest),/requires review/);
  assert.equal((await links()).length,3);
 }finally{
  try{
   if(workbookIds.length){await db.delete(opponentEncounterLinks).where(inArray(opponentEncounterLinks.workbookId,workbookIds));await db.delete(leagueWorkbookImports).where(inArray(leagueWorkbookImports.id,workbookIds));}
   if(matchIds.length)await db.delete(leagueMatches).where(inArray(leagueMatches.id,matchIds));
   await db.delete(opponentGuilds).where(inArray(opponentGuilds.sourceLabel,[label,variant]));
   await db.delete(officerAudit).where(eq(officerAudit.actorId,userId));
   await db.delete(officerSessions).where(eq(officerSessions.officerId,userId));
   await db.delete(officerAccounts).where(eq(officerAccounts.id,userId));
  }finally{await pool.end();}
 }
});
