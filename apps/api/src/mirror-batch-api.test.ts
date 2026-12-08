import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import {drizzle} from 'drizzle-orm/node-postgres';
import {eq,inArray,or} from 'drizzle-orm';
import {createApp} from './app.js';
import {loadConfig} from './config.js';
import {hashPassword} from './auth/password.js';
import {members,officerAccounts,officerAudit,mirrorWorldBosses,mirrorWorldSessions,mirrorWorldResults} from './db/schema.js';

const url=process.env.AUTH_TEST_DATABASE_URL;
test('Mirror batch API authenticates before enlarged parser and saves 150 reviewed rows atomically',{skip:!url},async()=>{
 const pool=new pg.Pool({connectionString:url!,max:3}),db=drizzle(pool);
 const config=loadConfig({DATABASE_URL:url!,NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:5173'});
 const app=createApp(pool,config),origin=config.APP_ORIGIN,agent=request.agent(app);
 const suffix=randomUUID().slice(0,8),username='mwbatch'+suffix,password='synthetic-mirror-batch-password-2026';
 let officerId:string|undefined,bossId:string|undefined,sessionId:string|undefined;
 let memberIds:string[]=[];
 try{
   const [officer]=await db.insert(officerAccounts).values({username,displayName:'Synthetic batch tester',role:'GUILD_LEADER',passwordHash:await hashPassword(password),mustChangePassword:false}).returning();
   officerId=officer.id;
   await agent.post('/api/auth/login').set('Origin',origin).send({username,password}).expect(200);
   const [boss]=await db.insert(mirrorWorldBosses).values({name:'Synthetic batch boss '+suffix,createdBy:officerId}).returning();
   bossId=boss.id;
   const [session]=await db.insert(mirrorWorldSessions).values({bossId,startsAt:new Date('2026-12-01T12:00:00Z'),durationSeconds:600,createdBy:officerId}).returning();
   sessionId=session.id;
   const people=await db.insert(members).values(Array.from({length:151},(_,i)=>({characterName:'Synthetic MW '+suffix+' '+i}))).returning();
   memberIds=people.map(p=>p.id);
   const root='/api/management/mirror-world/sessions/'+sessionId;
   const path=root+'/results/batch';
   const row=(i:number)=>({memberId:memberIds[i],rank:i+1,damageRaw:'18.8B',sourceReference:'synthetic-source-'+String(i%25)+'-'+'x'.repeat(140)+'.png',evidenceUploadId:null,reviewed:true});
   const body={reviewed:true,rows:Array.from({length:150},(_,i)=>row(i+1))};
   assert.ok(Buffer.byteLength(JSON.stringify(body))>32*1024);
   await request(app).post(path).send(body).expect(401);
   await agent.post(path).send(body).expect(403);
   await agent.post(root+'/results').set('Origin',origin).send(row(0)).expect(201);
   const conflict={reviewed:true,rows:[row(1),{...row(2),rank:1}]};
   await agent.post(path).set('Origin',origin).send(conflict).expect(409);
   await agent.post(path).set('Origin',origin).send({reviewed:true,rows:[row(1),{...row(2),evidenceUploadId:randomUUID()}]}).expect(422);
   assert.equal((await agent.get(root).expect(200)).body.results.length,1);
   await agent.post(path).set('Origin',origin).send({reviewed:true,rows:Array.from({length:201},()=>row(1))}).expect(400);
   const saved=await agent.post(path).set('Origin',origin).send(body).expect(201);
   assert.equal(saved.body.created,150);
   const detail=await agent.get(root).expect(200);
   assert.equal(detail.body.results.length,151);
   assert.equal(detail.body.results[1].damageEstimate,'18800000000');
   assert.equal(detail.body.results[1].sourceReference,row(1).sourceReference);
   await agent.post(path).set('Origin',origin).send(body).expect(409);
 }finally{
   if(sessionId){await db.delete(mirrorWorldResults).where(eq(mirrorWorldResults.sessionId,sessionId));await db.delete(mirrorWorldSessions).where(eq(mirrorWorldSessions.id,sessionId));}
   if(bossId)await db.delete(mirrorWorldBosses).where(eq(mirrorWorldBosses.id,bossId));
   if(memberIds.length)await db.delete(members).where(inArray(members.id,memberIds));
   if(officerId){await db.delete(officerAudit).where(or(eq(officerAudit.actorId,officerId),eq(officerAudit.targetId,officerId)));await db.delete(officerAccounts).where(eq(officerAccounts.id,officerId));}
   await pool.end();
 }
});
