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
import type {ExportRow} from './league/workbook.js';
const url=process.env.AUTH_TEST_DATABASE_URL;
test('registry reads: all linked history, pagination, exact-name separation, unlinked coverage and private access',{skip:!url},async()=>{
 const pool=new pg.Pool({connectionString:url!,max:3}),db=drizzle(pool);
 const guildId=randomUUID(),otherId=randomUUID(),label='Fixture '+randomUUID(),other='Other '+randomUUID();
 const matchIds:string[]=[],workbookIds:string[]=[];
 const userId=randomUUID(),username='registry-read-fixture',password='fixture-only-registry-read-password';
 const row=(guild:string,player:string,field:'MAIN'|'SUB',job='Fixture'):ExportRow=>({guild,player,field,job,row:2,metrics:{Kill:1}});
 async function seed(name:string,day:number,rows:ExportRow[],link?:string,observed=name,result:string|null='WIN'){
  const matchId=randomUUID(),workbookId=randomUUID();matchIds.push(matchId);workbookIds.push(workbookId);
  await db.insert(leagueMatches).values({id:matchId,opponentGuild:name,occurredAt:new Date(Date.UTC(2026,0,day)),result});
  await db.insert(leagueWorkbookImports).values({id:workbookId,matchId,originalName:'fixture.csv',sha256:createHash('sha256').update(workbookId).digest('hex'),bytes:1,workbook:Buffer.from('x'),rowCount:rows.length,rows});
  if(link)await db.insert(opponentEncounterLinks).values({workbookId,guildId:link,observedLabel:observed});
  return workbookId;
 }
 try{
  await db.insert(opponentGuilds).values([{id:guildId,sourceLabel:label},{id:otherId,sourceLabel:other}]);
  for(let day=1;day<=26;day++){
   const rows=[row('Aeternum','Home only','MAIN'),row('Aeternum','Repeat','SUB'),row(label,'Repeat','MAIN',day===26?'Latest':'Old'),row(label,'Repeat','SUB','Support')];
   if(day===1)rows.push(row(label,'Earliest only','MAIN'));
   if(day===26)rows.push(...Array.from({length:210},(_,i)=>row(label,'Name '+String(i).padStart(3,'0'),'MAIN')));
   await seed(label,day,rows,guildId,label,day===26?null:'WIN');
  }
  const unlinked=await seed(label,27,[row(label,'Not linked','MAIN')]);
  await seed(other,28,[row(other,'Other only','MAIN')],otherId);
  // Inconsistent link must not be counted as a source for either profile.
  await seed(other,29,[row(other,'Wrong source','MAIN')],guildId,other);
  const config=loadConfig({DATABASE_URL:url!,NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:5173'});
  const app=createApp(pool,config),agent=request.agent(app),base='/api/management/league/opponent-registry';
  await db.insert(officerAccounts).values({id:userId,username,displayName:username,passwordHash:await hashPassword(password),role:'CLERK',mustChangePassword:false});
  await agent.post('/api/auth/login').set('Origin',config.APP_ORIGIN).send({username,password}).expect(200);
  for(const path of ['', '/unlinked','/'+guildId,'/'+guildId+'/encounters','/'+guildId+'/players'])await request(app).get(base+path).expect(401);
  const list=await agent.get(base).query({search:label}).expect(200);
  assert.equal(list.headers['cache-control'],'no-store');
  assert.equal(list.body.items.length,1);
  assert.equal(list.body.items[0].id,guildId);
  assert.equal(list.body.items[0].encounters,26);
  assert.equal(list.body.items[0].serverName,null);
  assert.ok(list.body.coverage.unlinked>=1);
  assert.ok(list.body.coverage.inconsistent>=1);
  const review=await agent.get(base+'/unlinked').query({search:label}).expect(200);
  assert.deepEqual(review.body.items.map((r:{workbookId:string})=>r.workbookId),[unlinked]);
  assert.equal(review.body.items[0].rows,undefined);
  const p=(await agent.get(base+'/'+guildId).expect(200)).body;
  assert.equal(p.encounters,26);assert.equal(p.wins,25);assert.equal(p.unknown,1);
  assert.equal(p.observedPlayers,212);assert.equal(p.returningPlayers,1);
  assert.equal(p.latestComposition.reduce((n:number,c:{main:number;sub:number})=>n+c.main+c.sub,0),212);
  assert.equal(p.rows,undefined);assert.equal(p.workbook,undefined);
  const h1=(await agent.get(base+'/'+guildId+'/encounters').expect(200)).body;
  const h2=(await agent.get(base+'/'+guildId+'/encounters?offset=25').expect(200)).body;
  assert.equal(h1.items.length,25);assert.equal(h1.hasMore,true);
  assert.equal(h1.items[0].main,211);assert.equal(h1.items[0].sub,1);assert.equal(h1.items[0].players,211);
  assert.equal(h2.items.length,1);assert.equal(h2.hasMore,false);
  const all=(await agent.get(base+'/'+guildId+'/players').expect(200)).body;
  assert.equal(all.items.length,25);assert.equal(all.hasMore,true);
  assert.deepEqual(all.items[0].lastClasses,['Latest','Support']);
  assert.deepEqual(all.items[0].lastFields,['MAIN','SUB']);
  assert.equal(all.items[0].name,'Repeat');assert.equal(all.items[0].encounters,26);
  assert.equal(all.items[0].main,26);assert.equal(all.items[0].sub,26);
  for(const name of ['Earliest only','Name 209']){
   const found=(await agent.get(base+'/'+guildId+'/players').query({search:name}).expect(200)).body;
   assert.equal(found.items.length,1);assert.equal(found.items[0].name,name);
  }
  for(const name of ['Home only','Other only','Wrong source','Not linked','%']){
   const found=(await agent.get(base+'/'+guildId+'/players').query({search:name}).expect(200)).body;
   assert.equal(found.items.length,0);
  }
  await agent.get(base+'?offset=-1').expect(400);
  await agent.get(base+'?unexpected=1').expect(400);
  await agent.get(base+'/invalid').expect(400);
  await agent.get(base+'/'+randomUUID()).expect(404);
  await agent.get(base+'/'+guildId+'/players?offset=100001').expect(400);
  await agent.get(base+'/'+guildId+'/encounters?search=bad').expect(400);
  await agent.get('/api/management/league/opponent-dossier').query({guild:label}).expect(200);
 }finally{
  try{
   if(workbookIds.length){await db.delete(opponentEncounterLinks).where(inArray(opponentEncounterLinks.workbookId,workbookIds));await db.delete(leagueWorkbookImports).where(inArray(leagueWorkbookImports.id,workbookIds));}
   if(matchIds.length)await db.delete(leagueMatches).where(inArray(leagueMatches.id,matchIds));
   await db.delete(opponentGuilds).where(inArray(opponentGuilds.id,[guildId,otherId]));
   await db.delete(officerSessions).where(eq(officerSessions.officerId,userId));
   await db.delete(officerAudit).where(eq(officerAudit.actorId,userId));
   await db.delete(officerAccounts).where(eq(officerAccounts.id,userId));
  }finally{await pool.end();}
 }
});
