import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import {drizzle} from 'drizzle-orm/node-postgres';
import {eq,inArray,or} from 'drizzle-orm';
import {createApp} from './app.js';
import {loadConfig} from './config.js';
import {hashPassword} from './auth/password.js';
import {members,officerAccounts,officerAudit,mirrorWorldBosses,mirrorWorldSessions,mirrorWorldResults,mirrorWorldResultHistory,memberWorkbookImports} from './db/schema.js';
const url=process.env.AUTH_TEST_DATABASE_URL;
test('Mirror profile uses UUID and complete peer ranks; reviewed missing context attachment is authorized, atomic and audited',{skip:!url},async()=>{
 const pool=new pg.Pool({connectionString:url!,max:3}),db=drizzle(pool),config=loadConfig({DATABASE_URL:url!,NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:5173'}),app=createApp(pool,config);
 const agent=request.agent(app),clerk=request.agent(app),origin=config.APP_ORIGIN,suffix=randomUUID().slice(0,8),pw='synthetic-profile-password-2026';
 let officers:string[]=[],people:string[]=[],bossId:string|undefined,sessionId:string|undefined,snapshotId:string|undefined,resultIds:string[]=[];
 try{
 const accounts=await db.insert(officerAccounts).values([{username:'mwprofile'+suffix,displayName:'Synthetic reviewer',role:'GUILD_LEADER',passwordHash:await hashPassword(pw),mustChangePassword:false},{username:'mwclerk'+suffix,displayName:'Synthetic clerk',role:'CLERK',passwordHash:await hashPassword(pw),mustChangePassword:false}]).returning();
 officers=accounts.map(a=>a.id);
 await agent.post('/api/auth/login').set('Origin',origin).send({username:accounts[0].username,password:pw}).expect(200);
 await clerk.post('/api/auth/login').set('Origin',origin).send({username:accounts[1].username,password:pw}).expect(200);
 const roster=await db.insert(members).values(Array.from({length:4},(_,i)=>({characterName:'Synthetic profile '+suffix+' '+i}))).returning();people=roster.map(r=>r.id);
 const [boss]=await db.insert(mirrorWorldBosses).values({name:'Synthetic profile boss '+suffix,createdBy:officers[0]}).returning();bossId=boss.id;
 const [session]=await db.insert(mirrorWorldSessions).values({bossId,startsAt:new Date('2030-01-01T12:00:00Z'),durationSeconds:600,createdBy:officers[0]}).returning();sessionId=session.id;
 const results=await db.insert(mirrorWorldResults).values(roster.map((r,i)=>({sessionId:session.id,memberId:r.id,rank:i+1,damageRaw:i===0?'12b':'8b',damageEstimate:i===0?'12000000000':'8000000000',approximate:true,sourceReference:'synthetic-profile.png',reviewedBy:officers[0]}))).returning();resultIds=results.map(r=>r.id);
 const source=Buffer.from('synthetic only '+suffix),[snapshot]=await db.insert(memberWorkbookImports).values({originalName:'synthetic-profile.csv',sha256:createHash('sha256').update(source).digest('hex'),bytes:source.length,workbook:source,rowCount:4,capturedAt:new Date('2030-01-01T11:59:00Z'),uploadedBy:officers[0],rows:roster.map((r,i)=>({row:i+2,sourceId:i+1,player:r.characterName,level:null,job:'Sniper',title:null,gender:null,position:null,gearScore:80000,weekly:null,weeklyContribution:null,totalContribution:null}))}).returning();snapshotId=snapshot.id;
 const root='/api/management/mirror-world',path=root+'/sessions/'+session.id+'/gear-review',profile=root+'/member-performance/'+roster[0].id+'?limit=1';
 await request(app).get(profile).expect(401);await clerk.get(path).expect(403);
 const before=await clerk.get(profile).expect(200);assert.equal(before.body.entries.length,1);assert.equal(before.body.entries[0].result.characterPower,null);assert.equal(before.body.entries[0].result.allRanks.damage.guild.rank,1);assert.equal(before.body.entries[0].result.memberId,roster[0].id);
 const preview=await agent.get(path).expect(200);assert.equal(preview.body.candidates.length,4);
 const rows=preview.body.candidates.map((r:{id:string;version:number;context:{snapshotId:string;sourceRow:number}})=>({id:r.id,version:r.version,snapshotId:r.context.snapshotId,sourceRow:r.context.sourceRow}));
 const body={reviewed:true,reason:'Synthetic reviewed historical source',rows};
 await clerk.post(path).set('Origin',origin).send(body).expect(403);await agent.post(path).send(body).expect(403);
 await agent.post(path).set('Origin',origin).send({...body,rows:[...rows.slice(0,3),{...rows[3],sourceRow:999}]}).expect(409);
 assert.equal((await agent.get(path).expect(200)).body.candidates.length,4);
 await agent.post(path).set('Origin',origin).send(body).expect(200);await agent.post(path).set('Origin',origin).send(body).expect(409);
 const after=await clerk.get(profile).expect(200),r=after.body.entries[0].result;
 assert.equal(r.characterPower,'150000.00');assert.equal(r.averageDpsEstimate,'20000000.00');assert.equal(r.allRanks.cp.guild.rank,1);assert.equal(r.nonWhaleEvaluation.peerCount,3);assert.equal(r.gearContext.snapshotId,snapshot.id);
 assert.equal((await db.select().from(mirrorWorldResultHistory).where(inArray(mirrorWorldResultHistory.resultId,resultIds))).length,4);
 }finally{
 if(resultIds.length)await db.delete(mirrorWorldResultHistory).where(inArray(mirrorWorldResultHistory.resultId,resultIds));
 if(sessionId){await db.delete(mirrorWorldResults).where(eq(mirrorWorldResults.sessionId,sessionId));await db.delete(mirrorWorldSessions).where(eq(mirrorWorldSessions.id,sessionId));}
 if(snapshotId)await db.delete(memberWorkbookImports).where(eq(memberWorkbookImports.id,snapshotId));
 if(bossId)await db.delete(mirrorWorldBosses).where(eq(mirrorWorldBosses.id,bossId));
 if(people.length)await db.delete(members).where(inArray(members.id,people));
 if(officers.length){await db.delete(officerAudit).where(or(inArray(officerAudit.actorId,officers),inArray(officerAudit.targetId,officers)));await db.delete(officerAccounts).where(inArray(officerAccounts.id,officers));}
 await pool.end();
 }
});
