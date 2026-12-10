import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import {drizzle} from 'drizzle-orm/node-postgres';
import {eq,inArray} from 'drizzle-orm';
import {createApp} from './app.js';
import {loadConfig} from './config.js';
import {hashPassword} from './auth/password.js';
import {officerAccounts,officerSessions,officerAudit,rosterPlans,rosterParties,rosterAssignments,rosterPlanHistory,tacticalStrategyRevisions} from './db/schema.js';
import {strategyInput,partyIssues} from './tactical/validation.js';

const main=randomUUID(),sub=randomUUID(),reserve=randomUUID();
const token=(partyId:string)=>({id:randomUUID(),kind:'party' as const,partyId,at:{x:.25,y:.75},color:'#f4d27e' as const,width:.006 as const});
const line=()=>({id:randomUUID(),kind:'arrow' as const,start:{x:.1,y:.2},end:{x:.4,y:.5},color:'#ffffff' as const,width:.003 as const});
const body={name:'Fixture strategy',context:'Opening',source:{id:randomUUID(),version:1},boards:{MAIN:{grid:true,objects:[token(main),line()]},SUB:{grid:false,objects:[token(sub)]}}};
test('strategy input rejects unbounded geometry, unknown keys, duplicate ids and duplicate party references',()=>{
 const good=strategyInput.parse(body);
 assert.deepEqual(partyIssues(good.boards,[{id:main,field:'MAIN'},{id:sub,field:'SUB'}]),[]);
 assert.ok(partyIssues(good.boards,[{id:main,field:'RESERVE'},{id:sub,field:'SUB'}]).length);
 assert.ok(partyIssues(good.boards,[]).length);
 const invalid=(next:unknown)=>assert.equal(strategyInput.safeParse(next).success,false);
 invalid({...body,boards:{...body.boards,MAIN:{grid:true,objects:[{...token(main),at:{x:1.1,y:.1}}]}}});
 invalid({...body,boards:{...body.boards,MAIN:{grid:true,objects:[token(main),token(main)]}}});
 invalid({...body,boards:{MAIN:{grid:true,objects:[line()]},SUB:{grid:true,objects:[body.boards.MAIN.objects[0],body.boards.MAIN.objects[0]]}}});
 invalid({...body,boards:{...body.boards,MAIN:{grid:true,objects:[{...token(main),memberIds:[randomUUID()]}]}}});
 invalid({...body,boards:{...body.boards,MAIN:{grid:true,objects:[{id:randomUUID(),kind:'pen',color:'#ffffff',width:.003,points:Array.from({length:513},()=>({x:.5,y:.5}))}]}}});
 invalid({...body,boards:{...body.boards,MAIN:{grid:true,objects:Array.from({length:151},line)}}});
 invalid({...body,boards:{...body.boards,MAIN:{grid:true,objects:Array.from({length:21},()=>({id:randomUUID(),kind:'pen',color:'#ffffff',width:.003,points:Array.from({length:500},()=>({x:.5,y:.5}))}))}}});
 invalid({...body,boards:{...body.boards,MAIN:{grid:true,objects:[],image:'data:image/webp;base64,fixture'}}});
 invalid({...body,name:'x'.repeat(81)});
});
const url=process.env.AUTH_TEST_DATABASE_URL;
test('tactical strategy API: private reads, append-only concurrency, field validation and historical roster versions',{skip:!url},async()=>{
 const pool=new pg.Pool({connectionString:url!,max:4}),db=drizzle(pool);
 const userId=randomUUID(),clerkId=randomUUID(),password='fixture-tactical-password-2026';
 const ids:string[]=[],plans:string[]=[];
 const config=loadConfig({DATABASE_URL:url!,NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:5173'});
 const app=createApp(pool,config),officer=request.agent(app),clerk=request.agent(app);
 const root='/api/management/tactical-strategies',roster='/api/management/roster-plans';
 const plan={name:'Fixture formation',eventOn:'2026-12-10',mainCapacity:60,subCapacity:90,parties:[
  {id:main,name:'A1',field:'MAIN',raid:'Alpha',capacity:5,memberIds:[],leaderId:null},
  {id:sub,name:'S1',field:'SUB',raid:null,capacity:5,memberIds:[],leaderId:null},
  {id:reserve,name:'R1',field:'RESERVE',raid:null,capacity:5,memberIds:[],leaderId:null}
 ]};
 try{
  const hash=await hashPassword(password);
  await db.insert(officerAccounts).values([{id:userId,username:'tactical-officer-fixture',displayName:'Fixture',passwordHash:hash,role:'OFFICER',mustChangePassword:false},{id:clerkId,username:'tactical-clerk-fixture',displayName:'Fixture',passwordHash:hash,role:'CLERK',mustChangePassword:false}]);
  await officer.post('/api/auth/login').set('Origin',config.APP_ORIGIN).send({username:'tactical-officer-fixture',password}).expect(200);
  await clerk.post('/api/auth/login').set('Origin',config.APP_ORIGIN).send({username:'tactical-clerk-fixture',password}).expect(200);
  await request(app).get(root).expect(401);
  await request(app).post(root).send(body).expect(401);
  await clerk.post(root).set('Origin',config.APP_ORIGIN).send(body).expect(403);
  await officer.post(root).set('Origin','https://wrong.example').send(body).expect(403);
  const savedPlan=(await officer.post(roster).set('Origin',config.APP_ORIGIN).send(plan).expect(201)).body.plan;
  plans.push(savedPlan.id);
  const draft={...body,source:{id:savedPlan.id,version:1}};
  await officer.post(root).set('Origin',config.APP_ORIGIN).send({...draft,source:null}).expect(422);
  await officer.post(root).set('Origin',config.APP_ORIGIN).send({...draft,boards:{...draft.boards,MAIN:{grid:true,objects:[token(reserve)]}}}).expect(422);
  await officer.post(root).set('Origin',config.APP_ORIGIN).send({...draft,boards:{...draft.boards,MAIN:{grid:true,objects:[token(sub)]},SUB:{grid:true,objects:[]}}}).expect(422);
  const created=(await officer.post(root).set('Origin',config.APP_ORIGIN).send(draft).expect(201)).body.strategy;
  ids.push(created.id);assert.equal(created.version,1);
  const opened=await clerk.get(root+'/'+created.id).expect(200);
  assert.equal(opened.headers['cache-control'],'no-store');assert.equal(opened.body.formation.version,1);
  assert.deepEqual(opened.body.strategy.boards,draft.boards);assert.equal(opened.body.sourceCurrent,true);
  await clerk.put(root+'/'+created.id).set('Origin',config.APP_ORIGIN).send({...draft,version:1}).expect(403);
  const writes=await Promise.all(['Revision A','Revision B'].map(name=>officer.put(root+'/'+created.id).set('Origin',config.APP_ORIGIN).send({...draft,name,version:1})));
  assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
  const revisions=(await officer.get(root+'/'+created.id+'/revisions').expect(200)).body.items;
  assert.deepEqual(revisions.map((r:{version:number})=>r.version),[2,1]);
  const first=(await officer.get(root+'/'+created.id+'?version=1').expect(200)).body;
  assert.equal(first.strategy.name,draft.name);assert.equal(first.strategy.latestVersion,2);
  const list=(await officer.get(root).expect(200)).body.items;
  assert.equal(list.filter((s:{id:string})=>s.id===created.id).length,1);
  assert.equal(list.find((s:{id:string})=>s.id===created.id).version,2);
  assert.equal(list.find((s:{id:string})=>s.id===created.id).boards,undefined);
  await officer.put(roster+'/'+savedPlan.id).set('Origin',config.APP_ORIGIN).send({...plan,name:'Updated formation',version:1}).expect(200);
  const historical=(await officer.get(root+'/'+created.id+'?version=1').expect(200)).body;
  assert.equal(historical.sourceCurrent,false);assert.equal(historical.formation.name,plan.name);assert.equal(historical.formation.version,1);
  await officer.put(root+'/'+created.id).set('Origin',config.APP_ORIGIN).send({...draft,version:2}).expect(409);
  await officer.put(root+'/'+created.id).set('Origin',config.APP_ORIGIN).send({...draft,source:{id:savedPlan.id,version:2},version:2}).expect(200);
  const blank=(await officer.post(root).set('Origin',config.APP_ORIGIN).send({name:'Drawing only',context:'',source:null,boards:{MAIN:{grid:true,objects:[line()]},SUB:{grid:true,objects:[]}}}).expect(201)).body.strategy;
  ids.push(blank.id);
  assert.equal((await officer.get(root+'/'+blank.id).expect(200)).body.formation,null);
  await officer.get(root+'/'+created.id+'?version=99').expect(404);
  await officer.get(root+'?offset=-1').expect(400);
  await officer.post(root).set('Origin',config.APP_ORIGIN).send({name:'x'.repeat(800000)}).expect(413);
  assert.equal((await db.select().from(tacticalStrategyRevisions).where(eq(tacticalStrategyRevisions.strategyId,created.id))).length,3);
 }finally{
  try{
   if(ids.length)await db.delete(tacticalStrategyRevisions).where(inArray(tacticalStrategyRevisions.strategyId,ids));
   if(plans.length){await db.delete(rosterAssignments).where(inArray(rosterAssignments.planId,plans));await db.delete(rosterParties).where(inArray(rosterParties.planId,plans));await db.delete(rosterPlanHistory).where(inArray(rosterPlanHistory.planId,plans));await db.delete(rosterPlans).where(inArray(rosterPlans.id,plans));}
   await db.delete(officerSessions).where(inArray(officerSessions.officerId,[userId,clerkId]));
   await db.delete(officerAudit).where(inArray(officerAudit.actorId,[userId,clerkId]));
   await db.delete(officerAccounts).where(inArray(officerAccounts.id,[userId,clerkId]));
  }finally{await pool.end();}
 }
});
